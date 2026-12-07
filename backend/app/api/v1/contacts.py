"""Contacts + refer routes."""
from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.schemas.contact import ContactOut, ReferOut, ReferRequest
from app.services import contact_service, sms_service
from app.services.auth_service import get_current_user

router = APIRouter(prefix="/contacts", tags=["contacts"])


@router.get("/search", response_model=list[ContactOut])
async def search(
    q: str = Query(default=""),
    user=Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    return await contact_service.search_contacts(db, q, user.id)


@router.get("", response_model=list[ContactOut])
async def list_contacts(
    user=Depends(get_current_user), db: AsyncSession = Depends(get_db)
):
    return await contact_service.list_app_users(db, user.id)


@router.post("/refer", response_model=ReferOut)
async def refer(data: ReferRequest, user=Depends(get_current_user)):
    # 503 sms_unavailable when Twilio is not configured — never a fake invite.
    body = (
        f"{user.full_name} invited you to SafePay — fast, secure payments with "
        "suspicious-transaction protection. Join with their referral."
    )
    sms_service.send_sms(data.phone, body)
    return ReferOut(phone=data.phone, sms_sent=True, message="Invite SMS sent.")
