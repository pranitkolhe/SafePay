# SafePay Backend

FastAPI + SQLAlchemy 2 async ORM + PostgreSQL. JWT auth (HS256), bcrypt
passwords, UPI PIN per payment, Twilio Verify / SMS for OTP and invites.

## Run on the Mac

```bash
cd backend
bash scripts/setup-db.sh          # starts Postgres 18, creates DB `safepay`
cp .env.example .env              # fill in SECRET_KEY + Twilio keys (see below)
python3 -m venv .venv && .venv/bin/pip install -r requirements.txt
.venv/bin/alembic upgrade head
.venv/bin/python -m app.db.seed   # 5 demo payees + demo user
.venv/bin/uvicorn app.main:app --host 0.0.0.0 --port 8001 --reload
```

Or simply: `bash scripts/run.sh` (does venv + migrate + seed + run).

API docs: http://localhost:8001/docs — Health: http://localhost:8001/health

## Twilio

Set in `.env` (values come from your FarmAssist project env — copy the
**names**, fill the values yourself; never commit real keys):

```
TWILIO_ACCOUNT_SID=
TWILIO_AUTH_TOKEN=
TWILIO_PHONE_NUMBER=
TWILIO_VERIFY_SERVICE_SID=
```

If Twilio is not configured, `/auth/send-otp`, `/auth/verify-otp` and
`/contacts/refer` return **503 `sms_unavailable`** — an OTP is never faked.

## Demo login (seeded)

- Phone: `+919999999999` · Password: `Demo@1234` · Balance: ₹25,000
- Demo payees: Aarav Sharma, Priya Patel, Rohan Deshmukh, Sneha Kulkarni,
  Vikram Singh (₹3,750–₹21,000 wallets).

## Endpoints (`/api/v1`)

| Area | Endpoints |
| --- | --- |
| Auth | POST /auth/register, /auth/login, /auth/send-otp, /auth/verify-otp, GET /auth/me |
| Users | GET/PUT /users/me, POST /users/me/upi-pin, GET /users/me/qr |
| Wallet | GET /wallet/balance, POST /wallet/add-money |
| Transactions | POST /transactions/send, /transactions/request, GET /transactions, GET /transactions/{id} |
| Contacts | GET /contacts/search?q=, GET /contacts, POST /contacts/refer |
| QR | POST /qr/parse |
| Notifications | GET /notifications, POST /notifications/{id}/read |
| Bills | GET /bills/billers, POST /bills/pay, /bills/recharge |

## Fraud (Phase 2)

Every transaction records amount, time, location, device, IP, payee history
and velocity into `fraud_signals`. `risk_score` is NULL and `risk_status` is
`not_assessed` until the ML model exists — no fake safe scores.
