# SafePay Fraud Model Service

Standalone risk-scoring service for SafePay payments. The main backend calls
it **before** moving any money; if it is down, the backend falls back to its
local rules and says so honestly.

## Run

```bash
bash run.sh        # creates a Python 3.12 venv, installs deps, serves on :8101
```

Or manually:

```bash
python3.12 -m venv .venv && .venv/bin/pip install -r requirements.txt
.venv/bin/uvicorn main:app --host 0.0.0.0 --port 8101
```

## Endpoints

- `GET /health` → `{"status": "ok", "model_version": "rules-v1", "ml_model_loaded": false}`
- `POST /assess` → body is the feature set the backend computed from the
  user's history (amount, rolling average/std, z-score, new payee, unusual
  hour/location, velocity, device change, past transaction count).
  Returns `{"risk_score": 0-100, "decision": "allow" | "verify" | "block",
  "reasons": [...], "model_version": "rules-v1", "ml_model": null}`.

## How scoring works (Phase A)

Pure rules in `scorer.py`, fully explainable — every point added names its
reason, so the app can tell the user *why* a payment looks unusual.
Score >= 40 holds the payment for user verification; below that it is
allowed. There is no auto-block in v1.

## Phase B (done — shadow mode)

`train.py` trains a RandomForest (`paysim-rf-v1`) on the PaySim CSV in
`SafePay/data/paysim/` and writes `model.joblib` + `metrics.json` here.
The model uses sender-side features only (amount + sender balance:
balance-drain behaviour), because those are the only PaySim signals the
backend can compute at `/assess` time. PaySim fraud is most visible on
the receiver side, so the model is a second opinion, not a detector —
see `metrics.json` for its real precision/recall.

The service loads `model.joblib` at startup (`ml_model_loaded` in
`/health`). `/assess` returns `ml_probability` / `ml_score` beside the
rules score and appends the pair to `shadow_log.jsonl` — but the
decision still comes from the rules. Nothing is blocked by the ML
model until it is promoted after shadow evaluation.

Retrain: `cd services/fraud-model && .venv/bin/python train.py`, then
restart the service so it picks up the new `model.joblib`.

## Phase C (done — labels, v2 model, still shadow mode)

**Labels.** Every user verdict is now a training label, stored in the
backend's `fraud_labels` table: confirm → legit (0), deny → fraud (1),
and a payment that went straight through → weak legit (0, source
`allowed`). Expired holds get no label. The send-time features are
stored on the `risk_assessments` row and copied onto the label, and
`train.py` reads them from `GET /api/v1/fraud/labels`.

**v2 model (`paysim-rf-v2`).** The hard `is_drain` flag is gone — it
taught v1 PaySim's artificial exact-drain signature. The 11 v2
features are amount, sender balance, amount ratio, balance after,
balance-after ratio, log amount, log balance, is_transfer,
amount_vs_avg, hour_deviation, is_new_payee. Labels are mixed into
training with weights (PaySim 1.0, confirm/deny 5.0, allowed 0.5).
Artifacts are versioned (`model-paysim-rf-v2.joblib`, v1 preserved as
`model-paysim-rf-v1.joblib`); the service reads the served version
from `metrics.json` and reports it in `/health` as `ml_model`.

**Shadow evaluation.** `evaluate_shadow.py` reads `shadow_log.jsonl`,
ignores entries from before 2026-12-06 12:40 UTC (test sends and
calibration probes), and reports rules/ML agreement and a verdict.

### Promotion gate — documented, NOT active

The ML model is promoted out of shadow mode only when all three hold:

1. At least **50 real shadow entries** (after the 2026-12-06 12:40 UTC cutoff).
2. Rules/ML agreement **>= 95%** (ML flag = `ml_score >= 50`).
3. The model caught **>= 1 thing the rules missed** (flagged a payment the rules allowed).

When promoted, the decision becomes: hold if `rules_score >= 40` **or**
`ml_score >= 70`. Until then the decision comes from the rules alone.
There is no auto-block, ever — a held payment always waits for the
user's yes/no. Promotion is a human decision, made together with the
user after `evaluate_shadow.py` says the numbers support it; no code
promotes automatically.
