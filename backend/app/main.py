"""SafePay FastAPI app — /api/v1, CORS, /health.

/health reports only booleans (dbConfigured, twilioConfigured) — never secrets.
"""
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy import text
from sqlalchemy.exc import SQLAlchemyError

from app.api.v1 import auth, bills, contacts, fraud, notifications, qr, transactions, users, wallet
from app.core.config import settings
from app.core.database import engine

app = FastAPI(title="SafePay API", version="1.0.0", description="PhonePe/GPay-style payments with suspicious-transaction detection (Phase 2).")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

for router in (auth.router, users.router, wallet.router, transactions.router,
               fraud.router, contacts.router, qr.router, notifications.router, bills.router):
    app.include_router(router, prefix="/api/v1")


@app.get("/health")
async def health():
    db_ok = False
    try:
        async with engine.connect() as conn:
            await conn.execute(text("SELECT 1"))
        db_ok = True
    except Exception:
        db_ok = False
    return {
        "status": "ok" if db_ok else "degraded",
        "dbConfigured": db_ok,
        "twilioConfigured": settings.twilio_configured,
    }


@app.get("/")
async def root():
    return {"app": "SafePay API", "version": "1.0.0", "docs": "/docs"}


@app.exception_handler(SQLAlchemyError)
async def database_exception_handler(request, exc):
    return JSONResponse(
        status_code=503,
        content={"detail": "database_unavailable"},
    )
