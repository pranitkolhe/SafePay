"""Transaction service — send / request / history / bills.

Money moves atomically: debit + credit + transaction row + fraud signals +
notifications all commit together. On Postgres the wallet rows are locked
with SELECT ... FOR UPDATE; SQLite (local test) has no row locks, so the
lock is only applied on Postgres.
"""
import re
import secrets
from datetime import datetime, timedelta, timezone
from decimal import Decimal

from fastapi import HTTPException
from sqlalchemy import or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.core.security import hash_secret, verify_secret
from app.models.fraud import FraudLabel, RiskAssessment
from app.models.transaction import Transaction
from app.models.user import (
    INVITED_EMAIL_DOMAIN,
    INVITED_EMAIL_PREFIX,
    User,
    is_invited_user,
)
from app.models.wallet import Wallet
from app.schemas.transaction import RequestMoneyRequest, SendMoneyRequest
from app.services import fraud_model_client, fraud_service, notification_service

VERIFY_EXPIRY_MINUTES = 15

_IS_POSTGRES = settings.database_url.startswith("postgresql")


def _lock(stmt):
    return stmt.with_for_update() if _IS_POSTGRES else stmt


async def _find_payee(db: AsyncSession, phone: str | None, upi_id: str | None) -> User | None:
    if phone:
        user = await db.scalar(select(User).where(User.phone == phone))
        if user:
            return user
    if upi_id:
        return await db.scalar(select(User).where(User.upi_id == upi_id))
    return None


def _normalize_phone(phone: str) -> str:
    """One canonical form per number, so '+91 99999 99999' and
    '+919999999999' are the same payee and never create two rows."""
    return re.sub(r"[\s\-()]", "", phone.strip())


async def _create_invited_user(db: AsyncSession, phone: str) -> User:
    """Placeholder user for a phone number that is not on SafePay yet.
    The money lands in their wallet straight away; they claim the account
    by signing up with this number (see auth_service.register). Their
    password is a random secret nobody knows, so the row can never log in
    until it is claimed."""
    digits = re.sub(r"\D", "", phone)
    email = f"{INVITED_EMAIL_PREFIX}{digits}{INVITED_EMAIL_DOMAIN}"
    base_upi = f"invited{digits}"
    upi_id = f"{base_upi}@safepay"
    suffix = 1
    while await db.scalar(select(User.id).where(User.upi_id == upi_id)):
        suffix += 1
        upi_id = f"{base_upi}{suffix}@safepay"
    user = User(
        full_name=phone,
        phone=phone,
        email=email,
        password_hash=hash_secret(secrets.token_urlsafe(32)),
        upi_pin_hash=None,
        upi_id=upi_id,
        is_verified=False,
    )
    db.add(user)
    await db.flush()
    db.add(Wallet(user_id=user.id, balance=Decimal("0")))
    return user


async def _wallet_locked(db: AsyncSession, user_id: int) -> Wallet:
    wallet = await db.scalar(_lock(select(Wallet).where(Wallet.user_id == user_id)))
    if wallet is None:
        raise HTTPException(status_code=404, detail="wallet_not_found")
    return wallet


async def send_money(db: AsyncSession, sender: User, data: SendMoneyRequest, ip: str | None):
    if not sender.upi_pin_hash or not verify_secret(data.upi_pin, sender.upi_pin_hash):
        raise HTTPException(status_code=401, detail="invalid_upi_pin")
    phone = _normalize_phone(data.receiver_phone) if data.receiver_phone else None
    if phone and not re.fullmatch(r"\+?\d{10,15}", phone):
        raise HTTPException(status_code=400, detail="invalid_receiver_phone")
    if phone and phone == _normalize_phone(sender.phone):
        raise HTTPException(status_code=400, detail="cannot_pay_self")
    receiver = await _find_payee(db, phone, data.receiver_upi_id)
    invited = False
    if receiver is None:
        if phone:
            # Not on SafePay yet: the money still goes through — an invited
            # wallet is created for the number and they claim it on signup.
            receiver = await _create_invited_user(db, phone)
            invited = True
        else:
            # A UPI ID with no matching user cannot be delivered anywhere.
            raise HTTPException(status_code=404, detail="receiver_not_found")
    if receiver.id == sender.id:
        raise HTTPException(status_code=400, detail="cannot_pay_self")
    if data.amount <= 0:
        raise HTTPException(status_code=400, detail="invalid_amount")

    sender_wallet = await _wallet_locked(db, sender.id)
    if Decimal(sender_wallet.balance) < data.amount:
        raise HTTPException(status_code=402, detail="insufficient_balance")

    # Risk check BEFORE any money moves. The model service scores the
    # attempt; if it is down, local rules score it instead (labelled as
    # such in the saved assessment).
    features = await fraud_service.compute_features(
        db, sender.id, data.amount, receiver.id, data.city, data.device_info,
        sender_balance=float(sender_wallet.balance),
    )
    assessment = await fraud_model_client.assess(features)
    if assessment is None:
        assessment = fraud_service.local_assess(features)

    if assessment["decision"] == "verify":
        # Hold the payment: no debit, no credit. The sender confirms it
        # from the app (confirm_payment) or it expires after 15 minutes.
        txn = Transaction(
            sender_id=sender.id,
            receiver_id=receiver.id,
            amount=data.amount,
            type="send",
            status="pending",
            category=data.category or "transfer",
            note=data.note,
            latitude=data.latitude,
            longitude=data.longitude,
            city=data.city,
            device_info=data.device_info,
            ip_address=ip,
            balance_after=None,
        )
        db.add(txn)
        await db.flush()  # assigns txn.id for the assessment + notification
        await _record_assessment(db, txn.id, assessment, features)
        await fraud_service.record_signals(db, txn, sender.id, features, assessment)
        await notification_service.create_notification(
            db, sender.id, "Verify this payment",
            f"₹{data.amount} to {receiver.full_name} looks unusual: "
            + "; ".join(assessment.get("reasons") or ["unusual pattern"])
            + ". Confirm it was you.",
            "verification", txn.id,
        )
        await db.commit()
        await db.refresh(txn)
        txn.receiver_name = receiver.full_name  # type: ignore[attr-defined]
        txn.receiver_is_invited = invited  # type: ignore[attr-defined]
        return txn

    receiver_wallet = await _wallet_locked(db, receiver.id)

    sender_wallet.balance = Decimal(sender_wallet.balance) - data.amount
    receiver_wallet.balance = Decimal(receiver_wallet.balance) + data.amount
    txn = Transaction(
        sender_id=sender.id,
        receiver_id=receiver.id,
        amount=data.amount,
        type="send",
        status="success",
        category=data.category or "transfer",
        note=data.note,
        latitude=data.latitude,
        longitude=data.longitude,
        city=data.city,
        device_info=data.device_info,
        ip_address=ip,
        balance_after=sender_wallet.balance,
    )
    db.add(txn)
    await db.flush()  # assigns txn.id for the fraud signal + notifications
    await _record_assessment(db, txn.id, assessment, features)
    await fraud_service.record_signals(db, txn, sender.id, features, assessment)
    # Phase C: a payment that went straight through is a weak legit
    # label — undisputed, but a fraudster's successful payment would be
    # mislabelled here, so train.py weights it at 0.5.
    await _record_label(db, txn, sender.id, 0, "allowed", features)
    await notification_service.create_notification(
        db, sender.id, "Payment sent",
        f"You paid ₹{data.amount} to {receiver.full_name}.", "payment", txn.id,
    )
    await notification_service.create_notification(
        db, receiver.id, "Payment received",
        f"You received ₹{data.amount} from {sender.full_name}."
        + (" Sign up with this number to use it." if invited else ""),
        "payment", txn.id,
    )
    await db.commit()
    await db.refresh(txn)
    txn.receiver_name = receiver.full_name  # type: ignore[attr-defined]
    txn.receiver_is_invited = invited  # type: ignore[attr-defined]
    return txn


async def _record_assessment(
    db: AsyncSession, txn_id: int, assessment: dict, features: dict | None = None
) -> None:
    db.add(RiskAssessment(
        transaction_id=txn_id,
        model_version=assessment.get("model_version") or "unknown",
        risk_score=float(assessment["risk_score"]),
        decision=assessment["decision"],
        reasons="; ".join(assessment.get("reasons") or []) or None,
        features=features,  # Phase C: send-time features, for labelling
    ))


async def _record_label(
    db: AsyncSession,
    txn: Transaction,
    user_id: int,
    label: int,
    source: str,
    features: dict | None = None,
) -> None:
    """Phase C: a user verdict becomes a training label. 'confirm' and
    'deny' are strong labels from a held payment; 'allowed' is weak."""
    db.add(FraudLabel(
        transaction_id=txn.id,
        user_id=user_id,
        label=label,
        source=source,
        features=features,
    ))


async def _assessment_features(db: AsyncSession, txn_id: int) -> dict | None:
    """The send-time features stored on the latest assessment for a
    transaction — the features a confirm/deny label is attached to."""
    row = (
        await db.execute(
            select(RiskAssessment)
            .where(RiskAssessment.transaction_id == txn_id)
            .order_by(RiskAssessment.created_at.desc())
            .limit(1)
        )
    ).scalars().first()
    return row.features if row else None


def _is_expired(txn: Transaction) -> bool:
    created = txn.created_at
    if created.tzinfo is None:
        created = created.replace(tzinfo=timezone.utc)
    return datetime.now(timezone.utc) - created > timedelta(minutes=VERIFY_EXPIRY_MINUTES)


async def confirm_payment(
    db: AsyncSession, user: User, txn_id: int, upi_pin: str
) -> Transaction:
    """The sender confirms a held payment. The UPI PIN is checked again —
    that re-check is the reverification. Only then does the money move."""
    txn = await db.get(Transaction, txn_id)
    if txn is None or txn.sender_id != user.id:
        raise HTTPException(status_code=404, detail="transaction_not_found")
    if txn.status != "pending":
        raise HTTPException(status_code=400, detail="transaction_not_pending")
    if not user.upi_pin_hash or not verify_secret(upi_pin, user.upi_pin_hash):
        raise HTTPException(status_code=401, detail="invalid_upi_pin")
    if _is_expired(txn):
        txn.status = "failed"
        await db.commit()
        raise HTTPException(status_code=410, detail="verification_expired")
    sender_wallet = await _wallet_locked(db, user.id)
    if Decimal(sender_wallet.balance) < txn.amount:
        txn.status = "failed"
        await db.commit()
        raise HTTPException(status_code=402, detail="insufficient_balance")
    receiver_wallet = await _wallet_locked(db, txn.receiver_id)
    sender_wallet.balance = Decimal(sender_wallet.balance) - txn.amount
    receiver_wallet.balance = Decimal(receiver_wallet.balance) + txn.amount
    txn.status = "success"
    txn.balance_after = sender_wallet.balance
    receiver = await db.get(User, txn.receiver_id)
    await notification_service.create_notification(
        db, user.id, "Payment confirmed",
        f"Your payment of ₹{txn.amount} to {receiver.full_name if receiver else 'payee'} was confirmed and sent.",
        "payment", txn.id,
    )
    if receiver:
        await notification_service.create_notification(
            db, receiver.id, "Payment received",
            f"You received ₹{txn.amount} from {user.full_name}.", "payment", txn.id,
        )
    # Phase C: the user said a held payment was theirs — strong legit label.
    await _record_label(db, txn, user.id, 0, "confirm", await _assessment_features(db, txn.id))
    await db.commit()
    await db.refresh(txn)
    txn.sender_name = user.full_name  # type: ignore[attr-defined]
    txn.receiver_name = receiver.full_name if receiver else None  # type: ignore[attr-defined]
    txn.receiver_is_invited = bool(receiver and is_invited_user(receiver))  # type: ignore[attr-defined]
    return txn


async def deny_payment(db: AsyncSession, user: User, txn_id: int) -> Transaction:
    """The sender says a held payment was not theirs. No money ever moved;
    the payment is marked failed so it can never be confirmed later."""
    txn = await db.get(Transaction, txn_id)
    if txn is None or txn.sender_id != user.id:
        raise HTTPException(status_code=404, detail="transaction_not_found")
    if txn.status != "pending":
        raise HTTPException(status_code=400, detail="transaction_not_pending")
    txn.status = "failed"
    txn.note = (txn.note + " — denied by user" if txn.note else "Denied by user — not me")
    receiver = await db.get(User, txn.receiver_id) if txn.receiver_id else None
    await notification_service.create_notification(
        db, user.id, "Payment blocked",
        f"Your payment of ₹{txn.amount} was blocked — you said it was not you.",
        "payment", txn.id,
    )
    # Phase C: the user said a held payment was not theirs — strong fraud label.
    await _record_label(db, txn, user.id, 1, "deny", await _assessment_features(db, txn.id))
    await db.commit()
    await db.refresh(txn)
    txn.sender_name = user.full_name  # type: ignore[attr-defined]
    txn.receiver_name = receiver.full_name if receiver else None  # type: ignore[attr-defined]
    txn.receiver_is_invited = bool(receiver and is_invited_user(receiver))  # type: ignore[attr-defined]
    return txn


async def get_risk(db: AsyncSession, user: User, txn_id: int) -> RiskAssessment:
    txn = await db.get(Transaction, txn_id)
    if txn is None or (txn.sender_id != user.id and txn.receiver_id != user.id):
        raise HTTPException(status_code=404, detail="transaction_not_found")
    assessment = (
        await db.execute(
            select(RiskAssessment)
            .where(RiskAssessment.transaction_id == txn_id)
            .order_by(RiskAssessment.created_at.desc())
            .limit(1)
        )
    ).scalars().first()
    if assessment is None:
        raise HTTPException(status_code=404, detail="risk_not_found")
    return assessment


async def list_labels(db: AsyncSession, limit: int = 5000) -> list[FraudLabel]:
    """Phase C: all user-verdict labels, newest first, for train.py."""
    rows = (
        await db.execute(
            select(FraudLabel).order_by(FraudLabel.created_at.desc()).limit(limit)
        )
    ).scalars().all()
    return rows


async def request_money(db: AsyncSession, requester: User, data: RequestMoneyRequest):
    payer = await _find_payee(db, data.payer_phone, data.payer_upi_id)
    if payer is None:
        raise HTTPException(status_code=404, detail="payer_not_found")
    if payer.id == requester.id:
        raise HTTPException(status_code=400, detail="cannot_request_from_self")
    txn = Transaction(
        sender_id=requester.id,
        receiver_id=payer.id,
        amount=data.amount,
        type="request",
        status="pending",
        category="request",
        note=data.note,
    )
    db.add(txn)
    await db.flush()
    await notification_service.create_notification(
        db, payer.id, "Payment request",
        f"{requester.full_name} requested ₹{data.amount} from you.", "request", txn.id,
    )
    await db.commit()
    await db.refresh(txn)
    return txn


async def pay_bill(
    db: AsyncSession, user: User, biller: str, amount: Decimal, kind: str, note: str | None = None
):
    """Bill / recharge: no payment gateway — wallet is debited for real and a
    transaction row is recorded. The biller itself is a named fake biller."""
    if amount <= 0:
        raise HTTPException(status_code=400, detail="invalid_amount")
    wallet = await _wallet_locked(db, user.id)
    if Decimal(wallet.balance) < amount:
        raise HTTPException(status_code=402, detail="insufficient_balance")
    wallet.balance = Decimal(wallet.balance) - amount
    txn = Transaction(
        sender_id=user.id,
        receiver_id=None,
        amount=amount,
        type=kind,  # bill | recharge
        status="success",
        category=kind,
        note=note or f"{kind.title()} — {biller}",
        balance_after=wallet.balance,
    )
    db.add(txn)
    await db.flush()
    await fraud_service.record_signals(db, txn, user.id)
    await notification_service.create_notification(
        db, user.id, f"{kind.title()} paid",
        f"₹{amount} paid to {biller}.", "payment", txn.id,
    )
    await db.commit()
    await db.refresh(txn)
    return txn


async def list_transactions(
    db: AsyncSession,
    user: User,
    type_: str | None = None,
    status: str | None = None,
    search: str | None = None,
    limit: int = 50,
    offset: int = 0,
):
    stmt = select(Transaction).where(
        or_(Transaction.sender_id == user.id, Transaction.receiver_id == user.id)
    )
    if type_:
        stmt = stmt.where(Transaction.type == type_)
    if status:
        stmt = stmt.where(Transaction.status == status)
    if search:
        stmt = stmt.where(
            or_(
                Transaction.note.ilike(f"%{search}%"),
                Transaction.category.ilike(f"%{search}%"),
                Transaction.upi_ref.ilike(f"%{search}%"),
            )
        )
    stmt = stmt.order_by(Transaction.created_at.desc()).limit(limit).offset(offset)
    rows = (await db.execute(stmt)).scalars().all()
    # Attach display names without extra endpoints.
    ids = {r.sender_id for r in rows} | {r.receiver_id for r in rows if r.receiver_id}
    names: dict[int, str] = {}
    invited_ids: set[int] = set()
    if ids:
        users = (await db.execute(select(User).where(User.id.in_(ids)))).scalars().all()
        names = {u.id: u.full_name for u in users}
        invited_ids = {u.id for u in users if is_invited_user(u)}
    out = []
    for r in rows:
        r.sender_name = names.get(r.sender_id)  # type: ignore[attr-defined]
        r.receiver_name = names.get(r.receiver_id) if r.receiver_id else None  # type: ignore[attr-defined]
        r.receiver_is_invited = bool(r.receiver_id in invited_ids)  # type: ignore[attr-defined]
        out.append(r)
    return out


async def get_transaction(db: AsyncSession, user: User, txn_id: int):
    txn = await db.get(Transaction, txn_id)
    if txn is None or (txn.sender_id != user.id and txn.receiver_id != user.id):
        raise HTTPException(status_code=404, detail="transaction_not_found")
    for uid, attr in ((txn.sender_id, "sender_name"), (txn.receiver_id, "receiver_name")):
        if uid:
            other = await db.get(User, uid)
            setattr(txn, attr, other.full_name if other else None)
    txn.receiver_is_invited = False  # type: ignore[attr-defined]
    if txn.receiver_id:
        other = await db.get(User, txn.receiver_id)
        if other:
            txn.receiver_is_invited = is_invited_user(other)  # type: ignore[attr-defined]
    return txn
