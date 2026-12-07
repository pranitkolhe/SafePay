"""Request/response contract for the fraud-model service.

The backend sends one AssessRequest per payment attempt; the service
answers with a score, a decision and the reasons. The contract is fixed
so Phase B (a trained ML model) can sit behind the same endpoint.

Phase C: the request may carry the personalised features the backend
computes from the sender's history (amount_vs_avg, hour_deviation,
is_new_payee) — they default to neutral so old requests still score.
The ML model is v2 (paysim-rf-v2) with softer, continuous drain
features; it still only shadows the rules, never decides."""
from pydantic import BaseModel, Field


class AssessRequest(BaseModel):
    amount: float = Field(gt=0)
    amount_avg: float | None = None
    amount_std: float | None = None
    amount_zscore: float | None = None
    is_new_payee: bool = False
    is_unusual_hour: bool = False
    is_unusual_location: bool = False
    velocity_1h: int = 0
    device_changed: bool = False
    hour_ist: int | None = None
    past_txn_count: int = 0
    sender_balance: float | None = None
    amount_vs_avg: float = 1.0
    hour_deviation: float = 0.0


class AssessResponse(BaseModel):
    risk_score: float
    decision: str  # allow | verify | block
    reasons: list[str] = []
    model_version: str
    ml_model: str | None = None
    ml_probability: float | None = None  # shadow-mode ML fraud probability
    ml_score: float | None = None  # same probability scaled 0-100


class HealthResponse(BaseModel):
    status: str = "ok"
    model_version: str
    ml_model_loaded: bool = False
    ml_model: str | None = None
