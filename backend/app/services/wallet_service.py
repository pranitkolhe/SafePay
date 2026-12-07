"""Wallet service — balance and fake top-up (real DB update)."""
from decimal import Decimal

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.transaction import Transaction
from app.models.user import User
from app.models.wallet import Wallet


async def get_wallet(db: AsyncSession, user_id: int) -> Wallet:
    wallet = await db.scalar(select(Wallet).where(Wallet.user_id == user_id))
    if wallet is None:  # defensive; register always creates one
        wallet = Wallet(user_id=user_id)
        db.add(wallet)
        await db.commit()
        await db.refresh(wallet)
    return wallet


async def add_money(db: AsyncSession, user: User, amount: Decimal, note: str | None = None) -> Transaction:
    wallet = await get_wallet(db, user.id)
    wallet.balance = Decimal(wallet.balance) + amount
    txn = Transaction(
        sender_id=user.id,
        receiver_id=user.id,
        amount=amount,
        type="add_money",
        status="success",
        category="wallet",
        note=note or "Added money to wallet",
        balance_after=wallet.balance,
    )
    db.add(txn)
    await db.commit()
    await db.refresh(txn)
    return txn
