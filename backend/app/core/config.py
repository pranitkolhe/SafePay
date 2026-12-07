"""SafePay backend — FastAPI + SQLAlchemy async + PostgreSQL."""
import os
from functools import lru_cache

from pydantic import field_validator
from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    app_name: str = "SafePay"
    database_url: str = "postgresql+asyncpg://pranitkolhe@localhost:5432/safepay"
    secret_key: str = "CHANGE_ME_generate_a_random_secret"
    algorithm: str = "HS256"
    access_token_expire_minutes: int = 120
    # Twilio — empty means SMS is unavailable (endpoints return 503, never fake OTPs).
    twilio_account_sid: str = ""
    twilio_auth_token: str = ""
    twilio_phone_number: str = ""
    twilio_verify_service_sid: str = ""
    # Standalone fraud-model service (risk scoring, port 8101). If it is
    # down, the backend falls back to local rules — never a fake score.
    fraud_model_url: str = "http://127.0.0.1:8101"

    model_config = {"env_file": ".env", "env_file_encoding": "utf-8", "extra": "ignore"}

    @field_validator("database_url", mode="after")
    @classmethod
    def _normalize_database_url(cls, v: str) -> str:
        # Neon hands out plain postgresql:// URLs with libpq-only params
        # (sslmode, channel_binding). The async engine is asyncpg, which
        # needs the +asyncpg scheme and a real ssl flag (set in database.py)
        # instead of those params. The .env value itself is left untouched.
        if v.startswith("postgresql://"):
            v = "postgresql+asyncpg://" + v[len("postgresql://"):]
        if "?" in v:
            base, _, query = v.partition("?")
            keep = [
                p for p in query.split("&")
                if p and not p.startswith(("sslmode=", "channel_binding="))
            ]
            v = base + ("?" + "&".join(keep) if keep else "")
        return v

    @property
    def twilio_configured(self) -> bool:
        return bool(self.twilio_account_sid and self.twilio_auth_token)


@lru_cache
def get_settings() -> Settings:
    return Settings()


settings = get_settings()
