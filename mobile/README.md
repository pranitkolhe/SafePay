# SafePay Mobile

Expo SDK 58 + React Native + TypeScript + expo-router. All data comes from
the FastAPI backend — no hardcoded balances, transactions or contacts.

## Run on the Mac

```bash
cd mobile
cp .env.example .env   # set EXPO_PUBLIC_API_URL to your Mac LAN IP, port 8001
npm install
npx tsc --noEmit
npx expo start         # scan the QR with Expo Go on your phone
```

The phone and the Mac must be on the same Wi-Fi network. The backend must be
running first (`backend/scripts/run.sh`).

## Screens

- `(auth)`: login, signup, OTP verify (Twilio — 503 if not configured)
- `(tabs)`: Home (balance + quick actions + recent), Pay, Scan & Pay (camera QR),
  History, Profile
- send-money (contact/UPI picker, amount, note, location, UPI PIN sheet),
  request-money, add-money, transaction-detail, my-qr, contacts (in-app users
  vs Refer now), bills (recharge / bill pay), notifications

## Demo login (after `python -m app.db.seed` on the backend)

Phone `+919999999999` · Password `Demo@1234` · UPI PIN `1234` is NOT seeded —
set your own UPI PIN from Profile after first login (or pass `upi_pin` at signup).
