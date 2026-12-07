"""Scorer checks — run with: .venv/bin/python test_scorer.py

Covers the exact scenario from the plan: a user who pays 3-4k in the
daytime, then a 50k payment at night must be held for verification,
while a normal 3.5k daytime payment sails through. Phase C adds the
v2 ML feature vector checks (11 features, no hard is_drain flag)."""
from scorer import ML_FEATURE_NAMES, ml_features, ml_probability, score_rules


def test_normal_payment_allows():
    r = score_rules({
        "amount": 3500, "amount_avg": 3500, "amount_std": 400,
        "amount_zscore": 0.0, "is_new_payee": False,
        "is_unusual_hour": False, "is_unusual_location": False,
        "velocity_1h": 1, "device_changed": False, "past_txn_count": 20,
    })
    assert r["decision"] == "allow", r
    assert r["risk_score"] < 40, r


def test_night_50k_is_held():
    r = score_rules({
        "amount": 50000, "amount_avg": 3500, "amount_std": 400,
        "amount_zscore": 8.0, "is_new_payee": True,
        "is_unusual_hour": True, "is_unusual_location": False,
        "velocity_1h": 1, "device_changed": False, "past_txn_count": 20,
    })
    assert r["decision"] == "verify", r
    assert r["risk_score"] >= 40, r
    assert any("14x" in reason for reason in r["reasons"]), r


def test_big_daytime_payment_is_held_on_amount_alone():
    r = score_rules({
        "amount": 50000, "amount_avg": 3500, "amount_std": 400,
        "amount_zscore": 8.0, "is_new_payee": False,
        "is_unusual_hour": False, "is_unusual_location": False,
        "velocity_1h": 1, "device_changed": False, "past_txn_count": 20,
    })
    assert r["decision"] == "verify", r


def test_new_user_large_first_payment_is_held():
    r = score_rules({
        "amount": 50000, "amount_avg": None, "amount_std": None,
        "amount_zscore": None, "is_new_payee": True,
        "is_unusual_hour": False, "is_unusual_location": False,
        "velocity_1h": 1, "device_changed": False, "past_txn_count": 0,
    })
    assert r["decision"] == "verify", r


def test_new_user_small_payment_allows():
    r = score_rules({
        "amount": 500, "amount_avg": None, "amount_std": None,
        "amount_zscore": None, "is_new_payee": True,
        "is_unusual_hour": False, "is_unusual_location": False,
        "velocity_1h": 1, "device_changed": False, "past_txn_count": 0,
    })
    assert r["decision"] == "allow", r


# --- Phase C: v2 ML feature vector ---------------------------------------

def test_ml_feature_names_v2():
    assert ML_FEATURE_NAMES == [
        "amount", "oldbalance_org", "amount_ratio", "balance_after",
        "balance_after_ratio", "amount_log", "balance_log", "is_transfer",
        "amount_vs_avg", "hour_deviation", "is_new_payee",
    ], ML_FEATURE_NAMES
    assert "is_drain" not in ML_FEATURE_NAMES  # hard flag dropped in v2


def test_ml_features_near_drain_vector():
    # The 98% drain that v1 scored 5.0: 50,000 of a 51,000 balance.
    feats = ml_features({
        "amount": 50000, "sender_balance": 51000,
        "amount_vs_avg": 14.3, "hour_deviation": 5, "is_new_payee": True,
    })
    assert feats is not None and len(feats) == 11, feats
    assert feats[0] == 50000 and feats[1] == 51000
    assert abs(feats[2] - 50000 / 51000) < 1e-9  # amount_ratio ~0.98
    assert feats[3] == 1000  # balance_after
    assert abs(feats[4] - 1000 / 51000) < 1e-9  # balance_after_ratio ~0.02
    assert feats[7] == 1.0  # is_transfer
    assert feats[8] == 14.3  # amount_vs_avg
    assert feats[9] == 5  # hour_deviation
    assert feats[10] == 1.0  # is_new_payee


def test_ml_features_defaults_and_missing_balance():
    assert ml_features({"amount": 3500}) is None  # no balance, no vector
    feats = ml_features({"amount": 3500, "sender_balance": 146300})
    assert feats is not None and len(feats) == 11, feats
    assert feats[8] == 1.0 and feats[9] == 0 and feats[10] == 0.0  # neutral defaults


def test_ml_probability_with_loaded_model():
    from pathlib import Path
    try:
        import joblib
    except ImportError:
        print("SKIP test_ml_probability_with_loaded_model (joblib not installed)")
        return
    model_path = Path(__file__).resolve().parent / "model.joblib"
    if not model_path.exists():
        print("SKIP test_ml_probability_with_loaded_model (no model.joblib)")
        return
    model = joblib.load(model_path)
    feats = ml_features({
        "amount": 50000, "sender_balance": 51000,
        "amount_vs_avg": 14.3, "hour_deviation": 5, "is_new_payee": True,
    })
    p = ml_probability(model, feats)
    assert 0.0 <= p <= 1.0, p
    print(f"  near-drain ml_probability with loaded model: {p:.4f}")


if __name__ == "__main__":
    for name, fn in list(globals().items()):
        if name.startswith("test_"):
            fn()
            print(f"PASS {name}")
    print("ALL SCORER TESTS PASSED")
