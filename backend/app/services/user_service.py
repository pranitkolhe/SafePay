"""User profile service."""
from fastapi import HTTPException
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.security import hash_secret, verify_secret
from app.models.user import User
from app.schemas.user import UserUpdate


async def update_profile(db: AsyncSession, user: User, data: UserUpdate) -> User:
    for field, value in data.model_dump(exclude_unset=True).items():
        setattr(user, field, value)
    await db.commit()
    await db.refresh(user)
    return user


async def set_upi_pin(
    db: AsyncSession, user: User, upi_pin: str, current_upi_pin: str | None = None
) -> User:
    # Changing a PIN must prove the old one; setting a first PIN needs none.
    if user.upi_pin_hash:
        if not current_upi_pin or not verify_secret(current_upi_pin, user.upi_pin_hash):
            raise HTTPException(status_code=401, detail="invalid_current_upi_pin")
    if not (4 <= len(upi_pin) <= 6 and upi_pin.isdigit()):
        raise HTTPException(status_code=400, detail="upi_pin_must_be_4_to_6_digits")
    user.upi_pin_hash = hash_secret(upi_pin)
    await db.commit()
    await db.refresh(user)
    return user
