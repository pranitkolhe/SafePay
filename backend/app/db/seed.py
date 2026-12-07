"""Seed script — DEMO DATA ONLY, clearly labelled.

Creates 5 demo payee users (Indian names, +91 phones, UPI IDs, wallets with
balances) and a demo main user (demo@safepay.app / +919999999999 / Demo@1234,
balance 25000) with ~12 sample past transactions so the app can be tried
immediately. Idempotent: re-running skips users that already exist.

Usage (from backend/):  python -m app.db.seed
"""
import asyncio
import random
from datetime import datetime, timedelta, timezone
from decimal import Decimal

from app.core.database import AsyncSessionLocal, engine
from app.core.database import Base
from app.core.security import hash_secret
from app.models import FraudSignal, Notification, Transaction, User, Wallet
from app.services import fraud_service

DEMO_PAYEES = [
    ("Aarav Sharma", "+919876543210", "aaravsharma@safepay", Decimal("12500")),
    ("Priya Patel", "+919876543211", "priyapatel@safepay", Decimal("8200")),
    ("Rohan Deshmukh", "+919876543212", "rohandeshmukh@safepay", Decimal("5400")),
    ("Sneha Kulkarni", "+919876543213", "snehakulkarni@safepay", Decimal("21000")),
    ("Vikram Singh", "+919876543214", "vikramsingh@safepay", Decimal("3750")),
]

SAMPLE_TXNS = [
    # (receiver index in DEMO_PAYEES, amount, type, category, note, days_ago)
    (0, Decimal("500"), "send", "food", "Dinner split", 1),
    (1, Decimal("1200"), "send", "shopping", "Shared groceries", 2),
    (2, Decimal("250"), "send", "transport", "Cab fare", 2),
    (3, Decimal("2000"), "send", "transfer", "Rent share", 3),
    (0, Decimal("1500"), "send", "transfer", "Loan repayment", 5),
    (4, Decimal("350"), "send", "food", "Lunch", 6),
    (1, Decimal("999"), "recharge", "Mobile", "Jio recharge", 4),
    (None, Decimal("850"), "bill", "Electricity", "MSEDCL bill", 7),
    (3, Decimal("750"), "send", "shopping", "Movie tickets", 8),
    (2, Decimal("180"), "send", "food", "Coffee", 9),
    (0, Decimal("3000"), "send", "transfer", "Festival gift", 11),
    (4, Decimal("420"), "send", "transport", "Metro card top-up", 12),
]


async def _get_or_create_user(db, name, phone, email, upi_id, balance):
    existing = await db.scalar(__import__("sqlalchemy").select(User).where(User.phone == phone))
    if existing:
        return existing
    user = User(
        full_name=name, phone=phone, email=email,
        password_hash=hash_secret("Demo@1234"), upi_id=upi_id, is_verified=True,
    )
    db.add(user)
    await db.flush()
    db.add(Wallet(user_id=user.id, balance=balance))
    return user


async def main():
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    async with AsyncSessionLocal() as db:
        payees = []
        for name, phone, upi, balance in DEMO_PAYEES:
            payees.append(await _get_or_create_user(
                db, name, phone, f"{upi.split('@')[0]}@example.com", upi, balance))
        demo = await _get_or_create_user(
            db, "Demo User", "+919999999999", "demo@safepay.app", "demouser@safepay",
            Decimal("25000"),
        )
        await db.commit()
        # Sample history for the demo user (only if they have none yet).
        from sqlalchemy import func, select
        count = await db.scalar(
            select(func.count()).select_from(Transaction).where(Transaction.sender_id == demo.id)
        )
        if count == 0:
            wallet = await db.scalar(select(Wallet).where(Wallet.user_id == demo.id))
            balance = Decimal(wallet.balance)
            for i, (recv_idx, amount, kind, category, note, days_ago) in enumerate(SAMPLE_TXNS):
                receiver = payees[recv_idx] if recv_idx is not None else None
                if kind == "send":
                    balance -= amount
                elif kind in ("bill", "recharge"):
                    balance -= amount
                txn = Transaction(
                    sender_id=demo.id,
                    receiver_id=receiver.id if receiver else None,
                    amount=amount, type=kind, status="success",
                    category=category, note=note, city="Pune",
                    device_info="Seeded demo data", balance_after=balance,
                    created_at=datetime.now(timezone.utc) - timedelta(days=days_ago),
                )
                db.add(txn)
                await db.flush()
                await fraud_service.record_signals(db, txn, demo.id)
            wallet.balance = balance
            db.add(Notification(
                user_id=demo.id, title="Welcome to SafePay",
                body="Your demo account is ready. This is seeded demo data.",
                type="info",
            ))
            await db.commit()
        print("Seed complete: 5 demo payees + demo user +919999999999 / Demo@1234")


if __name__ == "__main__":
    asyncio.run(main())
