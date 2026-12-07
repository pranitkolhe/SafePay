"""User model — one row per person; profile stored in Postgres.

Invited users: when money is sent to a phone number that is not on SafePay
yet, an "invited" placeholder user is created for that number (see
transaction_service). They hold the money in a wallet until they sign up
with that number, at which point register() claims the row in place.
An invited user is recognised by its placeholder email, never by a flag,
so no schema change is needed."""
from datetime import date, datetime

from sqlalchemy import Boolean, Date, DateTime, String, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base

INVITED_EMAIL_PREFIX = "invited-"
INVITED_EMAIL_DOMAIN = "@safepay.app"


def is_invited_user(user: "User") -> bool:
    """True for placeholder rows created for a not-yet-registered phone."""
    return user.email.startswith(INVITED_EMAIL_PREFIX) and user.email.endswith(
        INVITED_EMAIL_DOMAIN
    )


class User(Base):
    __tablename__ = "users"

    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    full_name: Mapped[str] = mapped_column(String(120), nullable=False)
    phone: Mapped[str] = mapped_column(String(20), unique=True, index=True, nullable=False)
    email: Mapped[str] = mapped_column(String(160), unique=True, index=True, nullable=False)
    password_hash: Mapped[str] = mapped_column(String(255), nullable=False)
    upi_pin_hash: Mapped[str | None] = mapped_column(String(255), nullable=True)
    upi_id: Mapped[str] = mapped_column(String(80), unique=True, index=True, nullable=False)
    avatar_url: Mapped[str | None] = mapped_column(String(512), nullable=True)
    date_of_birth: Mapped[date | None] = mapped_column(Date, nullable=True)
    gender: Mapped[str | None] = mapped_column(String(20), nullable=True)
    address: Mapped[str | None] = mapped_column(String(512), nullable=True)
    city: Mapped[str | None] = mapped_column(String(80), nullable=True)
    state: Mapped[str | None] = mapped_column(String(80), nullable=True)
    pincode: Mapped[str | None] = mapped_column(String(10), nullable=True)
    is_verified: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )

    @property
    def has_upi_pin(self) -> bool:
        return self.upi_pin_hash is not None

    wallet = relationship("Wallet", back_populates="user", uselist=False)
    sent_transactions = relationship(
        "Transaction", back_populates="sender", foreign_keys="Transaction.sender_id"
    )
    received_transactions = relationship(
        "Transaction", back_populates="receiver", foreign_keys="Transaction.receiver_id"
    )
    notifications = relationship("Notification", back_populates="user")
