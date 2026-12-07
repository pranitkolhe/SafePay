"""Auth service — register / login / current-user dependency."""
import re

from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.security import create_access_token, decode_access_token, hash_secret, verify_secret
from app.models.user import User, is_invited_user
from app.models.wallet import Wallet
from app.schemas.auth import LoginRequest, RegisterRequest

bearer_scheme = HTTPBearer(auto_error=False)


def _slug(name: str) -> str:
    slug = re.sub(r"[^a-z0-9]+", "", name.lower().replace(" ", ""))
    return slug or "user"


async def _unique_upi_id(db: AsyncSession, base: str) -> str:
    candidate = f"{base}@safepay"
    suffix = 1
    while await db.scalar(select(User.id).where(User.upi_id == candidate)):
        suffix += 1
        candidate = f"{base}{suffix}@safepay"
    return candidate


async def register(db: AsyncSession, data: RegisterRequest) -> tuple[User, str]:
    phone_user = await db.scalar(select(User).where(User.phone == data.phone))
    email_user = await db.scalar(select(User).where(User.email == data.email))
    if phone_user and is_invited_user(phone_user):
        # Claiming money sent to this number before they joined: fill in
        # the real details on the placeholder row, keeping its wallet
        # (with the money already sent to it) and its history.
        if email_user and email_user.id != phone_user.id:
            raise HTTPException(status_code=400, detail="phone_or_email_already_registered")
        phone_user.full_name = data.full_name
        phone_user.email = data.email
        phone_user.password_hash = hash_secret(data.password)
        phone_user.upi_pin_hash = hash_secret(data.upi_pin) if data.upi_pin else None
        phone_user.upi_id = await _unique_upi_id(db, _slug(data.full_name))
        await db.commit()
        await db.refresh(phone_user)
        return phone_user, create_access_token(str(phone_user.id))
    if phone_user or email_user:
        raise HTTPException(status_code=400, detail="phone_or_email_already_registered")
    user = User(
        full_name=data.full_name,
        phone=data.phone,
        email=data.email,
        password_hash=hash_secret(data.password),
        upi_pin_hash=hash_secret(data.upi_pin) if data.upi_pin else None,
        upi_id=await _unique_upi_id(db, _slug(data.full_name)),
    )
    db.add(user)
    await db.flush()
    db.add(Wallet(user_id=user.id))
    await db.commit()
    await db.refresh(user)
    return user, create_access_token(str(user.id))


async def login(db: AsyncSession, data: LoginRequest) -> tuple[User, str]:
    user = await db.scalar(select(User).where(User.phone == data.phone))
    if not user or not verify_secret(data.password, user.password_hash):
        raise HTTPException(status_code=401, detail="invalid_credentials")
    return user, create_access_token(str(user.id))


async def get_current_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
    db: AsyncSession = Depends(get_db),
) -> User:
    if credentials is None:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="not_authenticated")
    user_id = decode_access_token(credentials.credentials)
    if user_id is None:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="invalid_token")
    user = await db.get(User, int(user_id))
    if user is None:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="user_not_found")
    return user
