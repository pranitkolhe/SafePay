"""Fraud tables — Phase 2 stub.

Phase 1 records the signals on every transaction. risk_score stays NULL and
risk_status is "not_assessed" until the ML model exists — never a fake score.
"""
from datetime import datetime

from sqlalchemy import JSON, Boolean, DateTime, Float, ForeignKey, Integer, String, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base


class FraudSignal(Base):
    __tablename__ = "fraud_signals"

    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    transaction_id: Mapped[int] = mapped_column(
        ForeignKey("transactions.id", ondelete="CASCADE"), unique=True, nullable=False
    )
    amount_zscore: Mapped[float | None] = mapped_column(Float, nullable=True)
    is_new_payee: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    is_unusual_location: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    is_unusual_hour: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    velocity_1h: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    risk_score: Mapped[float | None] = mapped_column(Float, nullable=True)
    risk_status: Mapped[str] = mapped_column(String(20), default="not_assessed", nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )

    transaction = relationship("Transaction", back_populates="fraud_signal")


class RiskAssessment(Base):
    """Phase 2: one row per model assessment of a transaction.

    Phase C: `features` keeps the exact feature dict computed at send
    time, so a later confirm/deny verdict can be stored as a training
    label with the features that produced it."""

    __tablename__ = "risk_assessments"

    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    transaction_id: Mapped[int] = mapped_column(ForeignKey("transactions.id"), nullable=False)
    model_version: Mapped[str] = mapped_column(String(40), nullable=False)
    risk_score: Mapped[float] = mapped_column(Float, nullable=False)
    decision: Mapped[str] = mapped_column(String(20), nullable=False)  # allow | verify | block
    reasons: Mapped[str | None] = mapped_column(String(1024), nullable=True)
    features: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )


class FraudLabel(Base):
    """Phase C: one row per user verdict on a payment — the training
    data for the next model version.

    label 0 = legit, 1 = fraud. source tells how strong the label is:
    'confirm' (user said a held payment was theirs) and 'deny' (user
    said it was not theirs) are strong labels; 'allowed' (a payment
    that went straight through, undisputed) is a weak legit label —
    a fraudster's successful payment would be mislabelled here.
    Expired holds get no label: the verdict is unknown."""

    __tablename__ = "fraud_labels"

    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    transaction_id: Mapped[int] = mapped_column(ForeignKey("transactions.id"), nullable=False)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), nullable=False)
    label: Mapped[int] = mapped_column(Integer, nullable=False)  # 0 legit | 1 fraud
    source: Mapped[str] = mapped_column(String(20), nullable=False)  # confirm | deny | allowed
    features: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )
