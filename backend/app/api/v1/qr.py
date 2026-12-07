"""QR routes — parse a scanned code."""
from fastapi import APIRouter
from pydantic import BaseModel

from app.services import qr_service

router = APIRouter(prefix="/qr", tags=["qr"])


class QrParseRequest(BaseModel):
    raw: str


@router.post("/parse")
async def parse_qr(data: QrParseRequest):
    parsed = qr_service.parse_upi_payload(data.raw)
    return {"is_upi": bool(parsed), "parsed": parsed}
