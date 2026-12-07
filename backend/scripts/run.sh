#!/bin/bash
# SafePay — run the backend on port 8001.
# Run on the Mac from the backend/ folder.
# Uses whichever venv already has the deps installed (venv or .venv);
# if neither does, creates backend/.venv and installs requirements.txt.
# NOTE: the pinned deps need Python 3.12 — pydantic-core has no Python 3.14
# wheel yet and its Rust build refuses 3.14 — so a fresh venv is always
# built with python3.12 when available, else python3.11, else python3.
set -e
cd "$(dirname "$0")/.."

if [ -x venv/bin/alembic ]; then
  VENV=venv
elif [ -x .venv/bin/alembic ]; then
  VENV=.venv
else
  if command -v python3.12 >/dev/null 2>&1; then
    PYBIN=python3.12
  elif command -v python3.11 >/dev/null 2>&1; then
    PYBIN=python3.11
  else
    PYBIN=python3
  fi
  echo "No venv with dependencies found — creating .venv with $PYBIN and installing requirements..."
  rm -rf .venv
  "$PYBIN" -m venv .venv
  VENV=.venv
  .venv/bin/pip install --upgrade pip
  .venv/bin/pip install -r requirements.txt
fi

echo "Using venv: $VENV"
$VENV/bin/alembic upgrade head
$VENV/bin/python -m app.db.seed
$VENV/bin/uvicorn app.main:app --host 0.0.0.0 --port 8001 --reload
