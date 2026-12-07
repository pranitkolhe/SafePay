# SafePay

A PhonePe / GPay-style payment app with suspicious-transaction detection.
Phase 1 (this build): full working frontend + backend — real auth, wallet,
payments, QR, contacts/referrals, bills, notifications, all backed by
PostgreSQL. Phase 2 (later): ML pattern recognition on the transaction
signals Phase 1 already records.

## Structure

```
SafePay/
├── backend/   FastAPI + SQLAlchemy async + Alembic + PostgreSQL (port 8001)
│   ├── app/
│   │   ├── main.py            FastAPI app, /api/v1, /health
│   │   ├── core/              config, JWT+bcrypt security, async DB
│   │   ├── models/            User, Wallet, Transaction, Notification, FraudSignal
│   │   ├── schemas/           Pydantic v2 request/response models
│   │   ├── services/          auth, user, wallet, transaction, contact, qr,
│   │   │                      sms (Twilio), notification, fraud (Phase 2 stub)
│   │   ├── api/v1/            routers: auth, users, wallet, transactions,
│   │   │                      contacts, qr, notifications, bills
│   │   └── db/seed.py         demo payees + demo user + sample history
│   └── scripts/               setup-db.sh, run.sh
└── mobile/    Expo SDK 58 + React Native + TypeScript + expo-router
    ├── app/                   (auth) login/signup/otp, (tabs) Home/Pay/Scan/
    │                          History/Profile, send/request/add-money,
    │                          transaction-detail, my-qr, contacts, bills,
    │                          notifications
    └── src/                   theme, components, services/api, utils
```

## Run on the Mac

**Backend**
```bash
cd backend
bash scripts/setup-db.sh        # Postgres 18 via Homebrew, creates DB safepay
cp .env.example .env            # fill SECRET_KEY + Twilio keys (below)
python3 -m venv .venv && .venv/bin/pip install -r requirements.txt
.venv/bin/alembic upgrade head
.venv/bin/python -m app.db.seed
.venv/bin/uvicorn app.main:app --host 0.0.0.0 --port 8001 --reload
# or: bash scripts/run.sh
```

**Mobile**
```bash
cd mobile
cp .env.example .env            # EXPO_PUBLIC_API_URL=http://<Mac LAN IP>:8001
npm install
npx tsc --noEmit
npx expo start                  # open in Expo Go, same Wi-Fi as the Mac
```

## Twilio (SMS / OTP)

Copy the values from the FarmAssist project env into `backend/.env` —
never commit them:

```
TWILIO_ACCOUNT_SID=
TWILIO_AUTH_TOKEN=
TWILIO_PHONE_NUMBER=
TWILIO_VERIFY_SERVICE_SID=
```

If Twilio is not configured, OTP and invite endpoints return
**503 `sms_unavailable`**. An OTP is never faked.

## Demo login (after seed)

Phone `+919999999999` · Password `Demo@1234` · Balance ₹25,000.
Set a UPI PIN from Profile first (or pass `upi_pin` at signup) — payments
require it. Demo payees: Aarav Sharma, Priya Patel, Rohan Deshmukh,
Sneha Kulkarni, Vikram Singh.

## Honesty rules

- No static data in the app: every screen loads from the API; on API error
  it shows an error state, never fake balances or transactions.
- Fraud: `risk_score` is NULL and `risk_status` is `not_assessed` until the
  Phase 2 model exists. Every transaction already records amount, time,
  location, device, IP, payee history and velocity for that model.
- Bills/recharge and wallet top-up have no payment gateway yet; the wallet
  debit/credit and transaction record are real.
