"""Rules engine v1 for the SafePay fraud-model service.

Pure functions: features in, score + decision + reasons out. No database,
no network — the backend computes the features from the user's history and
sends them here. Phase B adds a trained ML model beside these rules behind
the same /assess contract; the backend does not change.

Scoring is deliberately explainable: every point added names its reason, so
the app can tell the user *why* a payment looks unusual instead of just
saying "suspicious".

Weights (the backend's local fallback in fraud_service.local_assess mirrors
these numbers — keep the two in sync):
    amount vs user's usual amount:  >=10x +45 | >=5x +30 | >=3x +18 | >=2x +8
    amount z-score:                 >=4 +20 | >=3 +12 | >=2 +5
    outside the user's usual hours: +20
    first payment to this payee:    +12
    different city than usual:      +10
    payments in the last hour:      >=5 +15 | >=3 +8
    different device than usual:    +8
    large amount on a thin history: +30 (fewer than 5 past payments)

Decision: score >= 40 -> "verify" (hold the payment, ask the user),
score < 40 -> "allow". There is no auto-"block" in v1: a wrong block is
worse than a 10-second check, so anything suspicious is held for the
user's yes/no instead."""
import math

VERIFY_THRESHOLD = 40.0
MODEL_VERSION = "rules-v1"

# --- Phase C: ML model v2 (paysim-rf-v2) ---------------------------------
# The trained model (train.py, model.joblib) scores sender-side features
# only, so the backend can compute them from amount + sender balance.
# Feature order must match train.py's ML_FEATURE_NAMES exactly.
#
# v2 drops the hard is_drain flag (amount >= 90% of balance) — that is
# what taught v1 PaySim's artificial exact-drain signature, so a 98%
# drain scored 5.0 while an exact drain scored 99.5. In its place:
# balance_after_ratio (continuous drain) plus personalised features the
# backend computes from the sender's own history (amount_vs_avg,
# hour_deviation, is_new_payee), so the model learns what is unusual
# for *this* user, not just what is large in absolute terms.
ML_MODEL_NAME = "paysim-rf-v2"
ML_FEATURE_NAMES = [
    "amount",
    "oldbalance_org",
    "amount_ratio",
    "balance_after",
    "balance_after_ratio",
    "amount_log",
    "balance_log",
    "is_transfer",
    "amount_vs_avg",
    "hour_deviation",
    "is_new_payee",
]


def ml_features(payload: dict) -> list[float] | None:
    """Sender-side feature vector for the ML model, or None when the
    sender's balance wasn't supplied (older backend requests).
    Personalised fields default to neutral (1.0 / 0 / 0) so old
    requests still score."""
    amount = float(payload.get("amount") or 0)
    balance = payload.get("sender_balance")
    if balance is None:
        return None
    balance = float(balance)
    return [
        amount,
        balance,
        amount / max(balance, 1.0),
        balance - amount,
        (balance - amount) / max(balance, 1.0),
        math.log1p(amount),
        math.log1p(balance),
        1.0,  # every SafePay send is a transfer to another person
        float(payload.get("amount_vs_avg") or 1.0),
        float(payload.get("hour_deviation") or 0),
        1.0 if payload.get("is_new_payee") else 0.0,
    ]


def ml_probability(model, features: list[float]) -> float:
    return float(model.predict_proba([features])[0][1])


def score_rules(features: dict) -> dict:
    amount = float(features.get("amount") or 0)
    avg = features.get("amount_avg")
    zscore = features.get("amount_zscore")
    past_count = int(features.get("past_txn_count") or 0)
    velocity = int(features.get("velocity_1h") or 0)

    score = 0.0
    reasons: list[str] = []

    ratio = None
    if avg and float(avg) > 0:
        ratio = amount / float(avg)
        if ratio >= 10:
            score += 45
            reasons.append(f"Amount is {ratio:.0f}x your usual {float(avg):,.0f}")
        elif ratio >= 5:
            score += 30
            reasons.append(f"Amount is {ratio:.0f}x your usual {float(avg):,.0f}")
        elif ratio >= 3:
            score += 18
            reasons.append(f"Amount is {ratio:.0f}x your usual {float(avg):,.0f}")
        elif ratio >= 2:
            score += 8
            reasons.append(f"Amount is {ratio:.0f}x your usual {float(avg):,.0f}")

    if zscore is not None:
        z = float(zscore)
        if z >= 4:
            score += 20
            reasons.append("Amount is far above your normal range")
        elif z >= 3:
            score += 12
            reasons.append("Amount is above your normal range")
        elif z >= 2:
            score += 5
            reasons.append("Amount is a bit above your normal range")

    if features.get("is_unusual_hour"):
        score += 20
        reasons.append("Outside the hours you usually pay")

    if features.get("is_new_payee"):
        score += 12
        reasons.append("First payment to this person")

    if features.get("is_unusual_location"):
        score += 10
        reasons.append("Different city than your usual payments")

    if velocity >= 5:
        score += 15
        reasons.append(f"{velocity} payments in the last hour")
    elif velocity >= 3:
        score += 8
        reasons.append(f"{velocity} payments in the last hour")

    if features.get("device_changed"):
        score += 8
        reasons.append("Different device than your last payment")

    if past_count < 5 and amount >= 25000:
        score += 30
        reasons.append("Large amount for an account with little history")

    score = min(100.0, score)
    decision = "verify" if score >= VERIFY_THRESHOLD else "allow"
    return {
        "risk_score": round(score, 1),
        "decision": decision,
        "reasons": reasons,
        "model_version": MODEL_VERSION,
    }
