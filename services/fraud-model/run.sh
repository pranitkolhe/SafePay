#!/usr/bin/env bash
# SafePay fraud-model service — serves risk scoring on :8101.
# Uses Python 3.12: pydantic-core has no wheel for Python 3.14.
set -e
cd "$(dirname "$0")"
if ! ls .venv/bin/uvicorn >/dev/null 2>&1; then
  PY=$(command -v python3.12 || command -v python3.11 || command -v python3)
  echo "Creating venv with $PY ..."
  rm -rf .venv
  "$PY" -m venv .venv
  .venv/bin/pip install -q --upgrade pip
  .venv/bin/pip install -q -r requirements.txt
fi
# Requirements may have grown (pandas/scikit-learn for Phase B) while the
# venv already exists — install anything missing before serving.
if ! .venv/bin/python -c "import sklearn, pandas, joblib" 2>/dev/null; then
  echo "Installing model dependencies ..."
  .venv/bin/pip install -q -r requirements.txt
fi
echo "Fraud model service on http://0.0.0.0:8101"
exec .venv/bin/uvicorn main:app --host 0.0.0.0 --port 8101
