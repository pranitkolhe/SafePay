"""Wallet schemas."""
from decimal import Decimal

from pydantic import BaseModel, Field


class WalletOut(BaseModel):
    balance: Decimal
    currency: str = "INR"

    model_config = {"from_attributes": True}


class AddMoneyRequest(BaseModel):
    amount: Decimal = Field(gt=0, le=Decimal("100000"))
    note: str | None = None
