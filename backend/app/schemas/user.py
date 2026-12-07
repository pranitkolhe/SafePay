"""User schemas."""
from datetime import date, datetime

from pydantic import BaseModel, EmailStr


class UserOut(BaseModel):
    id: int
    full_name: str
    phone: str
    email: EmailStr
    upi_id: str
    avatar_url: str | None = None
    date_of_birth: date | None = None
    gender: str | None = None
    address: str | None = None
    city: str | None = None
    state: str | None = None
    pincode: str | None = None
    is_verified: bool
    has_upi_pin: bool = False
    created_at: datetime

    model_config = {"from_attributes": True}


class UserUpdate(BaseModel):
    full_name: str | None = None
    email: EmailStr | None = None
    avatar_url: str | None = None
    date_of_birth: date | None = None
    gender: str | None = None
    address: str | None = None
    city: str | None = None
    state: str | None = None
    pincode: str | None = None


class SetUpiPinRequest(BaseModel):
    upi_pin: str
    # Required when the user already has a PIN (i.e. when changing it);
    # not needed when setting a PIN for the first time.
    current_upi_pin: str | None = None
