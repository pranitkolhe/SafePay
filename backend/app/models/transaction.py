"""Transaction — every payment, with the signals Phase 2 ML will need.

Location, device, time, payee history and amount are recorded on every row so
the pattern-recognition model can train later without a schema migration.
"""
import uuid
from datetime import datetime
from decimal import Decimal

from sqlalchemy import DateTime, Float, ForeignKey, Numeric, String, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base


class Transaction(Base):
    __tablename__ = "transactions"

    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    sender_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True, nullable=False)
    receiver_id: Mapped[int | None] = mapped_column(
        ForeignKey("users.id"), index=True, nullable=True
    )
    amount: Mapped[Decimal] = mapped_column(Numeric(12, 2), nullable=False)
    type: Mapped[str] = mapped_column(
        String(20), nullable=False
    )  # send | receive | request | add_money | bill | recharge
    status: Mapped[str] = mapped_column(
        String(20), default="success", nullable=False
    )  # success | pending | failed | flagged
    category: Mapped[str | None] = mapped_column(String(60), nullable=True)
    note: Mapped[str | None] = mapped_column(String(255), nullable=True)
    upi_ref: Mapped[str] = mapped_column(
        String(40), unique=True, index=True, default=lambda: uuid.uuid4().hex[:16].upper()
    )
    latitude: Mapped[float | None] = mapped_column(Float, nullable=True)
    longitude: Mapped[float | None] = mapped_column(Float, nullable=True)
    city: Mapped[str | None] = mapped_column(String(80), nullable=True)
    device_info: Mapped[str | None] = mapped_column(String(255), nullable=True)
    ip_address: Mapped[str | None] = mapped_column(String(45), nullable=True)
    balance_after: Mapped[Decimal | None] = mapped_column(Numeric(12, 2), nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )

    sender = relationship("User", back_populates="sent_transactions", foreign_keys=[sender_id])
    receiver = relationship(
        "User", back_populates="received_transactions", foreign_keys=[receiver_id]
    )
    fraud_signal = relationship("FraudSignal", back_populates="transaction", uselist=False)
