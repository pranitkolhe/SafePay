"""Transaction routes."""
from fastapi import APIRouter, Depends, Query, Request
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.schemas.transaction import (
    ConfirmPaymentRequest,
    RequestMoneyRequest,
    RiskAssessmentOut,
    SendMoneyRequest,
    TransactionOut,
)
from app.services import transaction_service
from app.services.auth_service import get_current_user

router = APIRouter(prefix="/transactions", tags=["transactions"])


@router.post("/send", response_model=TransactionOut)
async def send_money(
    data: SendMoneyRequest,
    request: Request,
    user=Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    txn = await transaction_service.send_money(
        db, user, data, request.client.host if request.client else None
    )
    txn.sender_name = user.full_name
    return txn


@router.post("/request", response_model=TransactionOut)
async def request_money(
    data: RequestMoneyRequest,
    user=Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    txn = await transaction_service.request_money(db, user, data)
    txn.sender_name = user.full_name
    return txn


@router.get("", response_model=list[TransactionOut])
async def list_transactions(
    type: str | None = Query(default=None),
    status: str | None = Query(default=None),
    search: str | None = Query(default=None),
    limit: int = Query(default=50, le=200),
    offset: int = Query(default=0, ge=0),
    user=Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    return await transaction_service.list_transactions(
        db, user, type_=type, status=status, search=search, limit=limit, offset=offset
    )


@router.get("/{txn_id}", response_model=TransactionOut)
async def get_transaction(
    txn_id: int,
    user=Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    return await transaction_service.get_transaction(db, user, txn_id)


@router.post("/{txn_id}/confirm", response_model=TransactionOut)
async def confirm_transaction(
    txn_id: int,
    data: ConfirmPaymentRequest,
    user=Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Reverification: the sender confirms a held payment with their PIN."""
    return await transaction_service.confirm_payment(db, user, txn_id, data.upi_pin)


@router.post("/{txn_id}/deny", response_model=TransactionOut)
async def deny_transaction(
    txn_id: int,
    user=Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """The sender says a held payment was not theirs — it is blocked."""
    return await transaction_service.deny_payment(db, user, txn_id)


@router.get("/{txn_id}/risk", response_model=RiskAssessmentOut)
async def transaction_risk(
    txn_id: int,
    user=Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    return await transaction_service.get_risk(db, user, txn_id)
