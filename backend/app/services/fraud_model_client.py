"""Client for the standalone fraud-model service (port 8101).

The backend sends the features it computed from the user's history and
gets back a score + decision + reasons. If the service is down or slow,
assess() returns None and the caller falls back to local rules — the
backend never invents a score."""
import httpx

from app.core.config import settings


async def assess(features: dict) -> dict | None:
    try:
        async with httpx.AsyncClient(timeout=2.0) as client:
            resp = await client.post(f"{settings.fraud_model_url}/assess", json=features)
            resp.raise_for_status()
            return resp.json()
    except Exception:
        return None


async def health() -> dict | None:
    try:
        async with httpx.AsyncClient(timeout=2.0) as client:
            resp = await client.get(f"{settings.fraud_model_url}/health")
            resp.raise_for_status()
            return resp.json()
    except Exception:
        return None
