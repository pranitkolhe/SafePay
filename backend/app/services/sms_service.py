"""SMS via Twilio. Honest failure: if Twilio is not configured, every OTP/SMS
call raises SmsUnavailable (HTTP 503) — an OTP is never faked.

Two paths:
- Twilio Verify (preferred, when TWILIO_VERIFY_SERVICE_SID is set): Twilio
  sends and checks the code itself.
- Plain SMS fallback (when only a Twilio phone number is set): we generate a
  6-digit code, send it by SMS, and check it against an in-memory store with
  a 5-minute expiry.
"""
import random
import time
from datetime import datetime, timedelta

from fastapi import HTTPException

from app.core.config import settings

_otp_store: dict[str, tuple[str, float]] = {}


class SmsUnavailable(HTTPException):
    def __init__(self) -> None:
        super().__init__(status_code=503, detail="sms_unavailable")


def is_configured() -> bool:
    return settings.twilio_configured


def _client():
    if not settings.twilio_configured:
        raise SmsUnavailable()
    from twilio.rest import Client

    return Client(settings.twilio_account_sid, settings.twilio_auth_token)


def send_otp(phone: str) -> dict:
    """Send an OTP to `phone`. Returns how it was sent."""
    if not settings.twilio_configured:
        raise SmsUnavailable()
    if settings.twilio_verify_service_sid:
        client = _client()
        client.verify.v2.services(settings.twilio_verify_service_sid).verifications.create(
            to=phone, channel="sms"
        )
        return {"sent": True, "channel": "verify"}
    code = f"{random.randint(100000, 999999)}"
    _otp_store[phone] = (code, time.time() + 300)
    client = _client()
    client.messages.create(
        body=f"Your SafePay verification code is {code}. It expires in 5 minutes.",
        from_=settings.twilio_phone_number,
        to=phone,
    )
    return {"sent": True, "channel": "sms"}


def verify_otp(phone: str, code: str) -> bool:
    if not settings.twilio_configured:
        raise SmsUnavailable()
    if settings.twilio_verify_service_sid:
        client = _client()
        check = client.verify.v2.services(
            settings.twilio_verify_service_sid
        ).verification_checks.create(to=phone, code=code)
        return check.status == "approved"
    stored = _otp_store.get(phone)
    if not stored:
        return False
    expected, expires = stored
    if time.time() > expires:
        _otp_store.pop(phone, None)
        return False
    if expected == code:
        _otp_store.pop(phone, None)
        return True
    return False


def send_sms(phone: str, body: str) -> dict:
    """Plain SMS alert / invite. 503 when Twilio is not configured."""
    if not settings.twilio_configured or not settings.twilio_phone_number:
        raise SmsUnavailable()
    client = _client()
    msg = client.messages.create(body=body, from_=settings.twilio_phone_number, to=phone)
    return {"sent": True, "sid": msg.sid}
