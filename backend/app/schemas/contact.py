"""Contact / refer schemas."""
from pydantic import BaseModel


class ContactOut(BaseModel):
    full_name: str
    phone: str
    upi_id: str | None = None
    is_app_user: bool
    # True for a number that received money but has not joined yet.
    is_invited: bool = False
    refer: bool = False
    refer_text: str | None = None


class ReferRequest(BaseModel):
    phone: str
    name: str | None = None


class ReferOut(BaseModel):
    phone: str
    sms_sent: bool
    message: str
