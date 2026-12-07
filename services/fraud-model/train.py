"""Train the Phase C ML model for the fraud-model service.

Reads the PaySim CSV from SafePay/data/paysim/ (the largest *.csv there),
adds SafePay's own labels (users' confirm/deny verdicts, fetched from
GET /api/v1/fraud/labels), trains a RandomForest, and writes versioned
artifacts: model-paysim-rf-v2.joblib + metrics.json, copied to the
active model.joblib. The v1 file is preserved as
model-paysim-rf-v1.joblib the first time this runs. The service loads
model.joblib at startup and scores it in SHADOW mode: the ML score is
returned beside the rules score but never changes the decision yet.

Phase C changes vs v1 (paysim-rf-v1):
- The hard is_drain flag is GONE. It taught v1 PaySim's artificial
  exact-drain signature (a 98% drain scored 5.0, an exact drain 99.5).
  In its place: balance_after_ratio (continuous) plus personalised
  features — amount_vs_avg, hour_deviation, is_new_payee — derived
  per sender, so the model learns what is unusual for *this* user.
- SafePay labels are mixed in with sample weights (PaySim 1.0,
  confirm/deny 5.0, allowed 0.5). With zero real labels — the expected
  state until the app sees real use — it trains on PaySim only.

Why sender-side features only: at live /assess time the backend knows
the amount and the sender's balance, but not the receiver's balance.
PaySim fraud is most visible on the receiver side, so this model is
deliberately a second opinion on balance-drain behaviour, not a full
fraud detector — the metrics below say how good it actually is.

Run:  cd services/fraud-model && .venv/bin/python train.py
Needs pandas + scikit-learn + joblib (see requirements.txt).
Env (labels fetch): SAFEPAY_API_URL (default http://127.0.0.1:8001),
SAFEPAY_LABELS_PHONE, SAFEPAY_LABELS_PASSWORD (defaults: the demo
login +919999999999 / Demo@1234).
"""
import json
import math
import os
import shutil
import time
import urllib.request
from pathlib import Path

import joblib
import numpy as np
import pandas as pd
from sklearn.ensemble import RandomForestClassifier
from sklearn.metrics import (confusion_matrix, f1_score, precision_score,
                             recall_score, roc_auc_score)
from sklearn.model_selection import train_test_split

HERE = Path(__file__).resolve().parent
DATA_DIR = HERE.parent.parent / "data" / "paysim"
MODEL_PATH = HERE / "model.joblib"
METRICS_PATH = HERE / "metrics.json"

MODEL_NAME = "paysim-rf-v2"
VERSIONED_PATH = HERE / f"model-{MODEL_NAME}.joblib"
V1_PATH = HERE / "model-paysim-rf-v1.joblib"

# Feature order must match scorer.py's ML_FEATURE_NAMES exactly.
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

FRAUD_TYPES = ("TRANSFER", "CASH_OUT")
LEGIT_SAMPLE = 250_000
# Sample weights: a real user verdict counts more than a PaySim row;
# a weak 'allowed' label counts less.
WEIGHTS = {"paysim": 1.0, "confirm": 5.0, "deny": 5.0, "allowed": 0.5}


def find_dataset() -> Path:
    csvs = sorted(DATA_DIR.glob("*.csv"), key=lambda p: p.stat().st_size, reverse=True)
    if not csvs:
        raise SystemExit(f"No .csv found in {DATA_DIR} — drop the PaySim CSV there first.")
    return csvs[0]


def build_features(df: pd.DataFrame) -> pd.DataFrame:
    """v2 features for PaySim rows. The frame must already be sorted by
    step (PaySim's hour counter) so 'first seen' payee pairs are real.
    Personalised features are derived per sender from this frame."""
    bal = df["oldbalanceOrg"].astype("float64")
    amt = df["amount"].astype("float64")
    df = df.copy()
    df["hour"] = (df["step"] % 24).astype("int64")
    grp = df.groupby("nameOrig", observed=True)
    sender_mean = grp["amount"].transform("mean")
    h_min = grp["hour"].transform("min")
    h_max = grp["hour"].transform("max")
    lo = h_min - 1
    hi = h_max + 1
    hour = df["hour"]
    hour_dev = np.where(hour < lo, lo - hour, np.where(hour > hi, hour - hi, 0))
    is_new = (~df.duplicated(subset=["nameOrig", "nameDest"], keep="first")).astype("float64")
    return pd.DataFrame({
        "amount": amt,
        "oldbalance_org": bal,
        "amount_ratio": amt / bal.clip(lower=1.0),
        "balance_after": bal - amt,
        "balance_after_ratio": (bal - amt) / bal.clip(lower=1.0),
        "amount_log": np.log1p(amt),
        "balance_log": np.log1p(bal),
        "is_transfer": (df["type"] == "TRANSFER").astype("float64"),
        "amount_vs_avg": amt / sender_mean.clip(lower=1.0),
        "hour_deviation": hour_dev.astype("float64"),
        "is_new_payee": is_new,
    })


def fetch_safepay_labels() -> list[dict]:
    """Labels from the backend: users' confirm/deny verdicts + weak
    'allowed' labels. Any failure (backend down, bad login) means zero
    labels — training continues on PaySim only."""
    api = os.environ.get("SAFEPAY_API_URL", "http://127.0.0.1:8001")
    phone = os.environ.get("SAFEPAY_LABELS_PHONE", "+919999999999")
    password = os.environ.get("SAFEPAY_LABELS_PASSWORD", "Demo@1234")
    try:
        login = urllib.request.Request(
            f"{api}/api/v1/auth/login",
            data=json.dumps({"phone": phone, "password": password}).encode(),
            headers={"Content-Type": "application/json"},
        )
        with urllib.request.urlopen(login, timeout=5) as resp:
            token = json.load(resp)["access_token"]
        req = urllib.request.Request(
            f"{api}/api/v1/fraud/labels",
            headers={"Authorization": f"Bearer {token}"},
        )
        with urllib.request.urlopen(req, timeout=10) as resp:
            labels = json.load(resp)
        print(f"SafePay labels fetched: {len(labels)}", flush=True)
        return labels
    except Exception as exc:  # backend down, bad creds, no labels yet
        print(f"Could not fetch SafePay labels ({exc}) — training on PaySim only.", flush=True)
        return []


def label_features(row: dict) -> list[float] | None:
    """v2 vector from a label row's stored send-time features. Returns
    None when the stored features are missing (nothing to learn from)."""
    f = row.get("features") or {}
    amount = f.get("amount")
    balance = f.get("sender_balance")
    if amount is None or balance is None:
        return None
    amount = float(amount)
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
        float(f.get("amount_vs_avg") or 1.0),
        float(f.get("hour_deviation") or 0),
        1.0 if f.get("is_new_payee") else 0.0,
    ]


def main() -> None:
    t0 = time.time()
    csv = find_dataset()
    print(f"Dataset: {csv} ({csv.stat().st_size / 1e6:.0f} MB)", flush=True)
    cols = ["type", "amount", "oldbalanceOrg", "isFraud", "nameOrig", "nameDest", "step"]
    df = pd.read_csv(
        csv, usecols=cols,
        dtype={"type": "category", "amount": "float32",
               "oldbalanceOrg": "float32", "isFraud": "int8",
               "nameOrig": "category", "nameDest": "category",
               "step": "int32"},
    )
    print(f"Rows read: {len(df):,}", flush=True)
    df = df[df["type"].isin(FRAUD_TYPES)].sort_values("step", kind="stable")
    print(f"TRANSFER + CASH_OUT rows: {len(df):,}", flush=True)
    fraud = df[df["isFraud"] == 1]
    legit = df[df["isFraud"] == 0]
    print(f"Fraud rows: {len(fraud):,} | legit rows: {len(legit):,}", flush=True)
    X_all = build_features(df)
    y_all = df["isFraud"].astype(int)
    legit_sample = legit.sample(n=min(LEGIT_SAMPLE, len(legit)), random_state=42)
    keep = pd.concat([fraud, legit_sample]).index
    X = X_all.loc[keep].to_numpy(dtype="float64")
    y = y_all.loc[keep].to_numpy(dtype=int)
    weights = np.full(len(y), WEIGHTS["paysim"])
    print(f"PaySim training rows: {len(y):,} ({int(y.sum()):,} fraud)", flush=True)

    labels = fetch_safepay_labels()
    label_counts: dict[str, int] = {}
    if labels:
        X_lab, y_lab, w_lab = [], [], []
        for row in labels:
            feats = label_features(row)
            if feats is None:
                continue
            X_lab.append(feats)
            y_lab.append(int(row["label"]))
            w_lab.append(WEIGHTS.get(row.get("source"), 1.0))
            label_counts[row.get("source", "?")] = label_counts.get(row.get("source", "?"), 0) + 1
        if X_lab:
            X = np.vstack([X, np.array(X_lab, dtype="float64")])
            y = np.concatenate([y, np.array(y_lab, dtype=int)])
            weights = np.concatenate([weights, np.array(w_lab, dtype="float64")])
            print(f"SafePay labels mixed in: {len(X_lab)} {label_counts}", flush=True)
    print(f"Total training rows: {len(y):,} ({int(y.sum()):,} fraud)", flush=True)

    X_train, X_test, y_train, y_test, w_train, _w_test = train_test_split(
        X, y, weights, test_size=0.2, random_state=42, stratify=y)
    clf = RandomForestClassifier(
        n_estimators=200, min_samples_leaf=2,
        class_weight="balanced_subsample", n_jobs=-1, random_state=42)
    print("Training RandomForest (200 trees) ...", flush=True)
    clf.fit(X_train, y_train, sample_weight=w_train)
    proba = clf.predict_proba(X_test)[:, 1]
    pred = (proba >= 0.5).astype(int)
    tn, fp, fn, tp = confusion_matrix(y_test, pred).ravel()
    metrics = {
        "model": MODEL_NAME,
        "dataset": csv.name,
        "trained_at": time.strftime("%Y-%m-%d %H:%M IST", time.localtime()),
        "features": ML_FEATURE_NAMES,
        "paysim_rows": int(len(keep)),
        "labels": {"total": int(sum(label_counts.values())), "by_source": label_counts},
        "label_weights": WEIGHTS,
        "train_rows": int(len(X_train)),
        "test_rows": int(len(X_test)),
        "test_fraud": int(y_test.sum()),
        "precision": round(float(precision_score(y_test, pred, zero_division=0)), 4),
        "recall": round(float(recall_score(y_test, pred, zero_division=0)), 4),
        "f1": round(float(f1_score(y_test, pred, zero_division=0)), 4),
        "roc_auc": round(float(roc_auc_score(y_test, proba)), 4),
        "confusion": {"tn": int(tn), "fp": int(fp), "fn": int(fn), "tp": int(tp)},
        "feature_importance": {
            name: round(float(v), 4)
            for name, v in zip(ML_FEATURE_NAMES, clf.feature_importances_)
        },
        "train_seconds": round(time.time() - t0, 1),
        "note": ("v2 drops the hard is_drain flag for a continuous "
                 "balance_after_ratio and adds personalised features "
                 "(amount_vs_avg, hour_deviation, is_new_payee); SafePay "
                 "labels are mixed in with weights. Shadow mode only — "
                 "the decision in /assess still comes from the rules."),
    }
    if MODEL_PATH.exists() and not V1_PATH.exists():
        shutil.copy(MODEL_PATH, V1_PATH)
        print(f"Preserved v1 model as {V1_PATH}", flush=True)
    joblib.dump(clf, VERSIONED_PATH)
    shutil.copy(VERSIONED_PATH, MODEL_PATH)
    METRICS_PATH.write_text(json.dumps(metrics, indent=2))
    print(json.dumps(metrics, indent=2))
    print(f"Saved {VERSIONED_PATH}, {MODEL_PATH} and {METRICS_PATH} in {time.time() - t0:.0f}s")


if __name__ == "__main__":
    main()
