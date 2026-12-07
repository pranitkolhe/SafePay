"""QR — UPI payload strings for My QR and for parsing a scanned code."""
from urllib.parse import parse_qs, urlparse


def build_upi_payload(upi_id: str, name: str, amount: float | None = None) -> str:
    payload = f"upi://pay?pa={upi_id}&pn={name.replace(' ', '%20')}&cu=INR"
    if amount:
        payload += f"&am={amount}"
    return payload


def parse_upi_payload(raw: str) -> dict:
    """Parse a scanned QR string. Returns {} when it is not a UPI payload."""
    raw = raw.strip()
    if not raw.lower().startswith("upi://pay"):
        return {}
    query = parse_qs(urlparse(raw).query)
    out = {
        "upi_id": query.get("pa", [None])[0],
        "name": query.get("pn", [None])[0],
        "amount": query.get("am", [None])[0],
    }
    return {k: v for k, v in out.items() if v is not None}
