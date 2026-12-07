"""Auth routes."""
from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.schemas.auth import (
    LoginRequest,
    OtpRequest,
    OtpVerifyRequest,
    RegisterRequest,
    TokenResponse,
)
from app.schemas.user import UserOut
from app.services import auth_service, sms_service
from app.services.auth_service import get_current_user

router = APIRouter(prefix="/auth", tags=["auth"])


@router.post("/register", response_model=TokenResponse)
async def register(data: RegisterRequest, db: AsyncSession = Depends(get_db)):
    _, token = await auth_service.register(db, data)
    return TokenResponse(access_token=token)


@router.post("/login", response_model=TokenResponse)
async def login(data: LoginRequest, db: AsyncSession = Depends(get_db)):
    _, token = await auth_service.login(db, data)
    return TokenResponse(access_token=token)


@router.post("/send-otp")
async def send_otp(data: OtpRequest):
    # 503 sms_unavailable when Twilio is not configured — never a fake OTP.
    return sms_service.send_otp(data.phone)


@router.post("/verify-otp")
async def verify_otp(data: OtpVerifyRequest):
    ok = sms_service.verify_otp(data.phone, data.code)
    return {"verified": ok}


@router.get("/me", response_model=UserOut)
async def me(user=Depends(get_current_user)):
    return user
