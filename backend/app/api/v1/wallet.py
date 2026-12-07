"""Wallet routes."""
from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.schemas.transaction import TransactionOut
from app.schemas.wallet import AddMoneyRequest, WalletOut
from app.services import wallet_service
from app.services.auth_service import get_current_user

router = APIRouter(prefix="/wallet", tags=["wallet"])


@router.get("/balance", response_model=WalletOut)
async def balance(user=Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    wallet = await wallet_service.get_wallet(db, user.id)
    return WalletOut(balance=wallet.balance, currency=wallet.currency)


@router.post("/add-money", response_model=TransactionOut)
async def add_money(
    data: AddMoneyRequest,
    user=Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    txn = await wallet_service.add_money(db, user, data.amount, data.note)
    return _with_names(txn, user.full_name, user.full_name)


def _with_names(txn, sender_name, receiver_name):
    txn.sender_name = sender_name
    txn.receiver_name = receiver_name
    return txn
