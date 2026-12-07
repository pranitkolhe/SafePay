"""User profile + QR routes."""
from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.schemas.user import SetUpiPinRequest, UserOut, UserUpdate
from app.services import qr_service, user_service
from app.services.auth_service import get_current_user

router = APIRouter(prefix="/users", tags=["users"])


@router.get("/me", response_model=UserOut)
async def get_me(user=Depends(get_current_user)):
    return user


@router.put("/me", response_model=UserOut)
async def update_me(
    data: UserUpdate,
    user=Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    return await user_service.update_profile(db, user, data)


@router.post("/me/upi-pin")
async def set_upi_pin(
    data: SetUpiPinRequest,
    user=Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    await user_service.set_upi_pin(db, user, data.upi_pin, data.current_upi_pin)
    return {"ok": True, "message": "UPI PIN set"}


@router.get("/me/qr")
async def my_qr(user=Depends(get_current_user)):
    payload = qr_service.build_upi_payload(user.upi_id, user.full_name)
    return {"upi_id": user.upi_id, "name": user.full_name, "payload": payload}
