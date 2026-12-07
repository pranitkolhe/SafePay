"""SafePay smoke test against a running server (default http://127.0.0.1:8001)."""
import sys

import httpx

BASE = "http://127.0.0.1:8001"
passed, failed = [], []


def check(name, cond, extra=""):
    (passed if cond else failed).append(name)
    print(f"{'PASS' if cond else 'FAIL'}  {name}  {extra}")


c = httpx.Client(base_url=BASE, timeout=15)

r = c.get("/health")
check("health", r.status_code == 200 and r.json()["dbConfigured"] is True, str(r.json()))

# Register a fresh user (with UPI PIN so send works)
r = c.post("/api/v1/auth/register", json={
    "full_name": "Test Kumar", "phone": "+919111111111",
    "email": "testkumar@example.com", "password": "Test@1234", "upi_pin": "1234",
})
check("register", r.status_code == 200 and "access_token" in r.json(), str(r.status_code))
token = r.json().get("access_token", "")
H = {"Authorization": f"Bearer {token}"}

r = c.post("/api/v1/auth/login", json={"phone": "+919111111111", "password": "Test@1234"})
check("login", r.status_code == 200 and "access_token" in r.json(), str(r.status_code))

r = c.get("/api/v1/auth/me", headers=H)
check("auth/me", r.status_code == 200 and r.json()["upi_id"] == "testkumar@safepay", r.text[:120])

r = c.get("/api/v1/wallet/balance", headers=H)
check("balance=0", r.status_code == 200 and float(r.json()["balance"]) == 0, r.text[:120])

r = c.post("/api/v1/wallet/add-money", json={"amount": 5000}, headers=H)
check("add-money 5000", r.status_code == 200 and r.json()["type"] == "add_money", r.text[:160])

r = c.get("/api/v1/wallet/balance", headers=H)
check("balance=5000", r.status_code == 200 and float(r.json()["balance"]) == 5000, r.text[:120])

# Send to seeded payee Aarav (+919876543210), wrong PIN first
r = c.post("/api/v1/transactions/send", json={
    "receiver_phone": "+919876543210", "amount": 500, "upi_pin": "0000",
}, headers=H)
check("send wrong PIN -> 401", r.status_code == 401, r.text[:120])

r = c.post("/api/v1/transactions/send", json={
    "receiver_phone": "+919876543210", "amount": 500, "upi_pin": "1234",
    "note": "smoke test", "city": "Pune",
}, headers=H)
check("send 500 to Aarav", r.status_code == 200 and r.json()["status"] == "success", r.text[:200])
txn_id = r.json().get("id")

r = c.get("/api/v1/wallet/balance", headers=H)
check("balance=4500 after send", r.status_code == 200 and float(r.json()["balance"]) == 4500, r.text[:120])

# Insufficient balance
r = c.post("/api/v1/transactions/send", json={
    "receiver_phone": "+919876543210", "amount": 99999, "upi_pin": "1234",
}, headers=H)
check("send over balance -> 402", r.status_code == 402, r.text[:120])

r = c.get("/api/v1/transactions", headers=H)
check("list transactions >= 2", r.status_code == 200 and len(r.json()) >= 2, f"count={len(r.json()) if r.status_code==200 else '?'}")

r = c.get(f"/api/v1/transactions/{txn_id}", headers=H)
check("get transaction", r.status_code == 200 and r.json()["receiver_name"] == "Aarav Sharma", r.text[:160])

r = c.get("/api/v1/contacts/search", params={"q": "Priya"}, headers=H)
check("contacts search Priya (app user)", r.status_code == 200 and any(x["is_app_user"] for x in r.json()), r.text[:160])

r = c.get("/api/v1/contacts/search", params={"q": "+919000000001"}, headers=H)
check("contacts search unknown phone -> refer", r.status_code == 200 and any(x.get("refer") for x in r.json()), r.text[:200])

r = c.post("/api/v1/transactions/request", json={"payer_phone": "+919876543211", "amount": 200}, headers=H)
check("request money", r.status_code == 200 and r.json()["status"] == "pending", r.text[:160])

r = c.get("/api/v1/bills/billers", headers=H)
check("billers list", r.status_code == 200 and len(r.json()) >= 5, f"count={len(r.json()) if r.status_code==200 else '?'}")

r = c.post("/api/v1/bills/recharge", json={"biller_id": "mobile_jio", "amount": 299}, headers=H)
check("recharge 299", r.status_code == 200 and r.json()["type"] == "recharge", r.text[:160])

r = c.get("/api/v1/users/me/qr", headers=H)
check("my QR payload", r.status_code == 200 and r.json()["payload"].startswith("upi://pay?pa="), r.text[:160])

r = c.post("/api/v1/qr/parse", json={"raw": "upi://pay?pa=priyapatel@safepay&pn=Priya%20Patel&cu=INR"}, headers=H)
check("qr parse", r.status_code == 200 and r.json()["is_upi"] is True, r.text[:160])

r = c.get("/api/v1/notifications", headers=H)
check("notifications >= 2", r.status_code == 200 and len(r.json()) >= 2, f"count={len(r.json()) if r.status_code==200 else '?'}")
if r.status_code == 200 and r.json():
    nid = r.json()[0]["id"]
    r2 = c.post(f"/api/v1/notifications/{nid}/read", headers=H)
    check("notification mark read", r2.status_code == 200, r2.text[:120])

# Twilio not configured -> honest 503, never fake OTP
r = c.post("/api/v1/auth/send-otp", json={"phone": "+919111111111"})
check("send-otp without Twilio -> 503", r.status_code == 503 and r.json()["detail"] == "sms_unavailable", r.text[:160])

r = c.post("/api/v1/contacts/refer", json={"phone": "+919000000001"}, headers=H)
check("refer without Twilio -> 503", r.status_code == 503 and r.json()["detail"] == "sms_unavailable", r.text[:160])

# Demo user login + seeded history
r = c.post("/api/v1/auth/login", json={"phone": "+919999999999", "password": "Demo@1234"})
check("demo user login", r.status_code == 200, str(r.status_code))
if r.status_code == 200:
    dh = {"Authorization": f"Bearer {r.json()['access_token']}"}
    r = c.get("/api/v1/transactions", headers=dh)
    check("demo user seeded history >= 10", r.status_code == 200 and len(r.json()) >= 10, f"count={len(r.json()) if r.status_code==200 else '?'}")
    r = c.get("/api/v1/wallet/balance", headers=dh)
    check("demo balance 13001", r.status_code == 200 and float(r.json()["balance"]) == 13001, r.text[:120])

print(f"\n{len(passed)} passed, {len(failed)} failed")
if failed:
    print("FAILED:", failed)
    sys.exit(1)
