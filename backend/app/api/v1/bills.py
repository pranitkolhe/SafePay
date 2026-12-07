"""Bills + recharges — named billers, real wallet debit, real transaction row.
No payment gateway is integrated yet; the biller list is a fixed catalogue of
real Indian billers, the money movement is real inside SafePay.
"""
from decimal import Decimal

from fastapi import APIRouter, Depends
from pydantic import BaseModel, Field
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.schemas.transaction import TransactionOut
from app.services import transaction_service
from app.services.auth_service import get_current_user

router = APIRouter(prefix="/bills", tags=["bills"])

BILLERS = [
    {"id": "electricity_mseb", "name": "MSEDCL Electricity", "category": "Electricity"},
    {"id": "electricity_tata", "name": "Tata Power", "category": "Electricity"},
    {"id": "mobile_jio", "name": "Jio Prepaid Recharge", "category": "Mobile"},
    {"id": "mobile_airtel", "name": "Airtel Prepaid Recharge", "category": "Mobile"},
    {"id": "dth_tata_play", "name": "Tata Play DTH", "category": "DTH"},
    {"id": "broadband_jiofiber", "name": "JioFiber Broadband", "category": "Broadband"},
    {"id": "gas_mahanagar", "name": "Mahanagar Gas", "category": "Gas"},
    {"id": "water_pmc", "name": "Pune Municipal Water", "category": "Water"},
]


class BillPayRequest(BaseModel):
    biller_id: str
    amount: Decimal = Field(gt=0, le=Decimal("100000"))
    account_number: str | None = None
    note: str | None = None


@router.get("/billers")
async def list_billers():
    return BILLERS


@router.post("/pay", response_model=TransactionOut)
async def pay_bill(
    data: BillPayRequest,
    user=Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    biller = next((b for b in BILLERS if b["id"] == data.biller_id), None)
    if biller is None:
        from fastapi import HTTPException

        raise HTTPException(status_code=404, detail="biller_not_found")
    txn = await transaction_service.pay_bill(
        db, user, biller["name"], data.amount, "bill",
        data.note or f"Bill — {biller['name']}",
    )
    txn.sender_name = user.full_name
    return txn


@router.post("/recharge", response_model=TransactionOut)
async def recharge(
    data: BillPayRequest,
    user=Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    biller = next((b for b in BILLERS if b["id"] == data.biller_id), None)
    if biller is None:
        from fastapi import HTTPException

        raise HTTPException(status_code=404, detail="biller_not_found")
    txn = await transaction_service.pay_bill(
        db, user, biller["name"], data.amount, "recharge",
        data.note or f"Recharge — {biller['name']}",
    )
    txn.sender_name = user.full_name
    return txn
