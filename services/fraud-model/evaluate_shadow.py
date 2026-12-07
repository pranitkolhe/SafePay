"""Evaluate the shadow-mode ML model against the rules.

Reads shadow_log.jsonl (written by main.py on every ML-scored
assessment) and judges whether the model has seen enough real usage
to be considered for promotion. Entries from before 2026-12-06
12:40 UTC are my test sends and calibration probes, not real usage,
and are ignored.

Promotion rule (see README.md): >= 50 real entries, rules/ML
agreement >= 95%, and the model caught >= 1 thing the rules missed
(flagged a payment the rules allowed). This script only reports —
it never changes any decision or model file.

Usage: .venv/bin/python evaluate_shadow.py
"""
import json
from datetime import datetime, timezone
from pathlib import Path

HERE = Path(__file__).resolve().parent
SHADOW_LOG = HERE / "shadow_log.jsonl"
# Test sends + calibration probes from the Phase B verification.
CUTOFF = datetime(2026, 12, 6, 12, 40, tzinfo=timezone.utc)
# Phase C verification probes (my own direct /assess calibration calls
# + E2E test sends, 13:34-13:36 UTC) — also not real usage. The 4
# entries 12:41-12:53 UTC are the user's own app testing and DO count.
PROBE_WINDOWS = [
    (datetime(2026, 12, 6, 13, 34, tzinfo=timezone.utc),
     datetime(2026, 12, 6, 13, 36, tzinfo=timezone.utc)),
]

MIN_REAL_ENTRIES = 50
MIN_AGREEMENT_PCT = 95.0
ML_FLAG_THRESHOLD = 50.0


def main() -> None:
    if not SHADOW_LOG.exists():
        print("No shadow log yet — the model has scored nothing.")
        print("Verdict: needs more data")
        return
    real = []
    for line in SHADOW_LOG.read_text().splitlines():
        line = line.strip()
        if not line:
            continue
        try:
            entry = json.loads(line)
        except json.JSONDecodeError:
            continue
        try:
            ts = datetime.fromisoformat(entry["ts"].replace("Z", "+00:00"))
        except (KeyError, ValueError):
            continue
        if ts <= CUTOFF:
            continue
        if any(start <= ts <= end for start, end in PROBE_WINDOWS):
            continue
        real.append(entry)

    print(f"Real shadow entries (after 2026-12-06 12:40 UTC): {len(real)}")
    if len(real) < 3:
        print("Too few real payments to judge anything yet.")
        print("Verdict: needs more data")
        return

    agree = 0
    model_caught = 0  # ML flagged, rules allowed
    rules_only = 0  # rules held, ML scored low (the known near-drain gap)
    disagreements = []
    for e in real:
        ml_flag = (e.get("ml_score") or 0) >= ML_FLAG_THRESHOLD
        rules_flag = e.get("rules_decision") == "verify"
        if ml_flag == rules_flag:
            agree += 1
        else:
            disagreements.append(e)
            if ml_flag and not rules_flag:
                model_caught += 1
            elif rules_flag and not ml_flag:
                rules_only += 1

    agreement = agree / len(real) * 100
    print(f"Rules/ML agreement: {agree}/{len(real)} ({agreement:.1f}%)")
    print(f"Model flagged something the rules allowed: {model_caught}")
    print(f"Rules held something the model scored low: {rules_only}")
    for e in disagreements:
        print("DISAGREEMENT:", json.dumps(e))

    if len(real) >= MIN_REAL_ENTRIES and agreement >= MIN_AGREEMENT_PCT and model_caught >= 1:
        print("Verdict: READY FOR PROMOTION — see README.md for the promotion rule")
    elif len(real) >= MIN_REAL_ENTRIES and agreement >= MIN_AGREEMENT_PCT:
        print("Verdict: needs more data — agreement is high, but the model has "
              "not yet caught anything the rules missed")
    elif agreement < 80:
        print("Verdict: needs retraining — the model disagrees with the rules too often")
    else:
        print("Verdict: needs more data")


if __name__ == "__main__":
    main()
