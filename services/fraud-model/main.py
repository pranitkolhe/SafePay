"""SafePay fraud-model service — standalone risk scoring.

Runs on port 8101. The main backend calls POST /assess before moving any
money; if this service is down, the backend falls back to its local rules
(see fraud_service.local_assess) and says so honestly — it never invents
a score.

Phase A: rules engine only (scorer.score_rules, model_version rules-v1).
Phase B: a trained model (PaySim, paysim-rf-v1) loads here and scores
beside the rules in SHADOW mode — its probability is returned and
logged to shadow_log.jsonl, but the decision still comes from the rules."""
import json
from datetime import datetime, timezone
from pathlib import Path

from fastapi import FastAPI

from schemas import AssessRequest, AssessResponse, HealthResponse
from scorer import ML_MODEL_NAME, MODEL_VERSION, ml_features, ml_probability, score_rules

app = FastAPI(title="SafePay Fraud Model Service")

MODEL_PATH = Path(__file__).resolve().parent / "model.joblib"
METRICS_PATH = Path(__file__).resolve().parent / "metrics.json"
SHADOW_LOG = Path(__file__).resolve().parent / "shadow_log.jsonl"

_ml_model = None
try:
    import joblib

    if MODEL_PATH.exists():
        _ml_model = joblib.load(MODEL_PATH)
except Exception:
    _ml_model = None

# Phase C: the served model name comes from metrics.json (written by
# train.py), so /health always names the version that is actually
# loaded — falling back to the scorer constant if metrics are missing.
_ml_model_name = ML_MODEL_NAME
try:
    if METRICS_PATH.exists():
        _ml_model_name = json.loads(METRICS_PATH.read_text()).get("model") or ML_MODEL_NAME
except Exception:
    _ml_model_name = ML_MODEL_NAME


@app.get("/health", response_model=HealthResponse)
async def health():
    return HealthResponse(
        status="ok",
        model_version=MODEL_VERSION,
        ml_model_loaded=_ml_model is not None,
        ml_model=_ml_model_name if _ml_model is not None else None,
    )


@app.post("/assess", response_model=AssessResponse)
async def assess(data: AssessRequest):
    result = score_rules(data.model_dump())
    ml_prob = None
    ml_score = None
    feats = ml_features(data.model_dump())
    if _ml_model is not None and feats is not None:
        try:
            ml_prob = ml_probability(_ml_model, feats)
            ml_score = round(ml_prob * 100, 1)
        except Exception:
            ml_prob = None
            ml_score = None
    if ml_prob is not None:
        try:
            with SHADOW_LOG.open("a") as f:
                f.write(json.dumps({
                    "ts": datetime.now(timezone.utc).isoformat(),
                    "amount": data.amount,
                    "sender_balance": data.sender_balance,
                    "rules_score": result["risk_score"],
                    "rules_decision": result["decision"],
                    "ml_probability": round(ml_prob, 4),
                    "ml_score": ml_score,
                }) + "\n")
        except Exception:
            pass
    return AssessResponse(
        **result,
        ml_model=_ml_model_name if _ml_model is not None else None,
        ml_probability=ml_prob,
        ml_score=ml_score,
    )
