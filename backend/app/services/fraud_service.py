"""Fraud service — Phase 2, step A: features + local fallback scoring.

The real scoring lives in the standalone fraud-model service
(services/fraud-model, port 8101). This module does two things:

1. compute_features(): turns a payment attempt + the sender's history into
   the feature set the model service scores. The baseline only ever counts
   successful *sends* — add-money and bills are not spending behaviour.
2. local_assess(): the same rules, used only when the model service is
   unreachable. Its weights mirror scorer.score_rules exactly; keep the
   two in sync. It is labelled as a fallback in the saved assessment so
   nobody mistakes it for the model.

One thing the old stub got wrong: "unusual hour" was checked in UTC
(23:00-05:00 UTC is 04:30-10:30 IST), so it flagged ordinary mornings.
Hours are now learned per user in IST: the window their past payments
cover, plus an hour either side."""
from datetime import datetime, timedelta, timezone
from statistics import mean, pstdev

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.fraud import FraudSignal
from app.models.transaction import Transaction

IST = timezone(timedelta(hours=5, minutes=30))
VERIFY_THRESHOLD = 40.0


def _ist_hour(dt: datetime) -> int:
    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=timezone.utc)
    return dt.astimezone(IST).hour


async def compute_features(
    db: AsyncSession,
    sender_id: int,
    amount,
    receiver_id: int | None,
    city: str | None,
    device_info: str | None,
    sender_balance: float | None = None,
) -> dict:
    now = datetime.now(timezone.utc)
    hour_ago = now - timedelta(hours=1)

    past = (
        await db.execute(
            select(Transaction)
            .where(
                Transaction.sender_id == sender_id,
                Transaction.type == "send",
                Transaction.status == "success",
            )
            .order_by(Transaction.created_at.desc())
            .limit(200)
        )
    ).scalars().all()

    amounts = [float(t.amount) for t in past]
    avg = mean(amounts) if amounts else None
    std = pstdev(amounts) if len(amounts) >= 2 else None
    zscore = None
    if std and std > 0:
        zscore = (float(amount) - avg) / std

    velocity = (
        await db.scalar(
            select(func.count())
            .select_from(Transaction)
            .where(
                Transaction.sender_id == sender_id,
                Transaction.type == "send",
                Transaction.created_at >= hour_ago,
            )
        )
        or 0
    )

    prior_to_payee = 0
    if receiver_id is not None:
        prior_to_payee = (
            await db.scalar(
                select(func.count())
                .select_from(Transaction)
                .where(
                    Transaction.sender_id == sender_id,
                    Transaction.receiver_id == receiver_id,
                    Transaction.type == "send",
                    Transaction.status == "success",
                )
            )
            or 0
        )

    # Usual hours (IST): the window past payments cover, plus an hour
    # either side. Needs at least 5 past payments to mean anything.
    # Phase C: hour_deviation is the distance in hours from that window
    # (0 when inside it) — a continuous feature for the v2 model, where
    # the old boolean is_unusual_hour is too coarse.
    hours = [_ist_hour(t.created_at) for t in past]
    is_unusual_hour = False
    hour_deviation = 0
    if len(hours) >= 5:
        lo, hi = min(hours) - 1, max(hours) + 1
        now_hour = _ist_hour(now)
        is_unusual_hour = not (lo <= now_hour <= hi)
        if now_hour < lo:
            hour_deviation = lo - now_hour
        elif now_hour > hi:
            hour_deviation = now_hour - hi

    # Usual city: the city most past payments were made from.
    cities = [t.city.lower() for t in past if t.city]
    is_unusual_location = False
    if city and cities:
        usual = max(set(cities), key=cities.count)
        is_unusual_location = city.lower() != usual

    device_changed = False
    if device_info and past and past[0].device_info:
        device_changed = past[0].device_info != device_info

    return {
        "amount": float(amount),
        "amount_avg": avg,
        "amount_std": std,
        "amount_zscore": zscore,
        # Phase C: personalised ML features for the v2 model.
        "amount_vs_avg": (float(amount) / float(avg)) if avg and float(avg) > 0 else 1.0,
        "hour_deviation": hour_deviation,
        "is_new_payee": receiver_id is not None and prior_to_payee == 0,
        "is_unusual_hour": is_unusual_hour,
        "is_unusual_location": is_unusual_location,
        "velocity_1h": int(velocity),
        "device_changed": device_changed,
        "hour_ist": _ist_hour(now),
        "past_txn_count": len(past),
        "sender_balance": sender_balance,  # Phase B: ML balance-drain feature
    }


def local_assess(features: dict) -> dict:
    """Fallback scorer — same weights as services/fraud-model/scorer.py.
    Only used when the model service is unreachable; the saved assessment
    says so (model_version rules-v1-local)."""
    amount = float(features.get("amount") or 0)
    avg = features.get("amount_avg")
    zscore = features.get("amount_zscore")
    past_count = int(features.get("past_txn_count") or 0)
    velocity = int(features.get("velocity_1h") or 0)

    score = 0.0
    reasons: list[str] = []

    if avg and float(avg) > 0:
        ratio = amount / float(avg)
        if ratio >= 10:
            score += 45
            reasons.append(f"Amount is {ratio:.0f}x your usual {float(avg):,.0f}")
        elif ratio >= 5:
            score += 30
            reasons.append(f"Amount is {ratio:.0f}x your usual {float(avg):,.0f}")
        elif ratio >= 3:
            score += 18
            reasons.append(f"Amount is {ratio:.0f}x your usual {float(avg):,.0f}")
        elif ratio >= 2:
            score += 8
            reasons.append(f"Amount is {ratio:.0f}x your usual {float(avg):,.0f}")

    if zscore is not None:
        z = float(zscore)
        if z >= 4:
            score += 20
            reasons.append("Amount is far above your normal range")
        elif z >= 3:
            score += 12
            reasons.append("Amount is above your normal range")
        elif z >= 2:
            score += 5
            reasons.append("Amount is a bit above your normal range")

    if features.get("is_unusual_hour"):
        score += 20
        reasons.append("Outside the hours you usually pay")
    if features.get("is_new_payee"):
        score += 12
        reasons.append("First payment to this person")
    if features.get("is_unusual_location"):
        score += 10
        reasons.append("Different city than your usual payments")
    if velocity >= 5:
        score += 15
        reasons.append(f"{velocity} payments in the last hour")
    elif velocity >= 3:
        score += 8
        reasons.append(f"{velocity} payments in the last hour")
    if features.get("device_changed"):
        score += 8
        reasons.append("Different device than your last payment")
    if past_count < 5 and amount >= 25000:
        score += 30
        reasons.append("Large amount for an account with little history")

    score = min(100.0, score)
    return {
        "risk_score": round(score, 1),
        "decision": "verify" if score >= VERIFY_THRESHOLD else "allow",
        "reasons": reasons,
        "model_version": "rules-v1-local",
    }


async def record_signals(
    db: AsyncSession,
    transaction: Transaction,
    sender_id: int,
    features: dict | None = None,
    assessment: dict | None = None,
) -> FraudSignal:
    if features is None:
        features = await compute_features(
            db, sender_id, transaction.amount, transaction.receiver_id,
            transaction.city, transaction.device_info,
        )
    signal = FraudSignal(
        transaction_id=transaction.id,
        amount_zscore=features["amount_zscore"],
        is_new_payee=features["is_new_payee"],
        is_unusual_location=features["is_unusual_location"],
        is_unusual_hour=features["is_unusual_hour"],
        velocity_1h=features["velocity_1h"],
        risk_score=assessment["risk_score"] if assessment else None,
        risk_status=(
            "flagged" if assessment and assessment["decision"] == "verify"
            else "assessed" if assessment else "not_assessed"
        ),
    )
    db.add(signal)
    return signal
