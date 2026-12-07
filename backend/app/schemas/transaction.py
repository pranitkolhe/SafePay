"""Transaction schemas."""
from datetime import datetime
from decimal import Decimal

from pydantic import BaseModel, Field


class SendMoneyRequest(BaseModel):
    receiver_phone: str | None = None
    receiver_upi_id: str | None = None
    amount: Decimal = Field(gt=0, le=Decimal("100000"))
    upi_pin: str = Field(min_length=4, max_length=6)
    note: str | None = None
    category: str | None = None
    latitude: float | None = None
    longitude: float | None = None
    city: str | None = None
    device_info: str | None = None


class RequestMoneyRequest(BaseModel):
    payer_phone: str | None = None
    payer_upi_id: str | None = None
    amount: Decimal = Field(gt=0, le=Decimal("100000"))
    note: str | None = None


class ConfirmPaymentRequest(BaseModel):
    """Reverification: the sender confirms a held payment with their UPI PIN."""
    upi_pin: str = Field(min_length=4, max_length=6)


class RiskAssessmentOut(BaseModel):
    transaction_id: int
    model_version: str
    risk_score: float
    decision: str  # allow | verify | block
    reasons: str | None = None
    created_at: datetime

    model_config = {"from_attributes": True}


class FraudLabelOut(BaseModel):
    """Phase C: one user verdict on a payment, with the send-time features."""

    id: int
    transaction_id: int
    user_id: int
    label: int  # 0 legit | 1 fraud
    source: str  # confirm | deny | allowed
    features: dict | None = None
    created_at: datetime

    model_config = {"from_attributes": True}


class TransactionOut(BaseModel):
    id: int
    sender_id: int
    receiver_id: int | None = None
    amount: Decimal
    type: str
    status: str
    category: str | None = None
    note: str | None = None
    upi_ref: str
    latitude: float | None = None
    longitude: float | None = None
    city: str | None = None
    balance_after: Decimal | None = None
    created_at: datetime
    sender_name: str | None = None
    receiver_name: str | None = None
    receiver_is_invited: bool = False

    model_config = {"from_attributes": True}


class FraudSignalOut(BaseModel):
    is_new_payee: bool
    is_unusual_location: bool
    is_unusual_hour: bool
    velocity_1h: int
    risk_score: float | None = None
    risk_status: str = "not_assessed"
