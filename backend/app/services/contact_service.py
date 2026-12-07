"""Contacts — search app users, and flag non-users for referral."""
import re

from sqlalchemy import or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.user import User, is_invited_user
from app.schemas.contact import ContactOut

_PHONE_RE = re.compile(r"^\+?\d[\d\s-]{7,14}$")


async def search_contacts(db: AsyncSession, q: str, me_id: int) -> list[ContactOut]:
    q = q.strip()
    results: list[ContactOut] = []
    if q:
        stmt = select(User).where(
            User.id != me_id,
            or_(
                User.full_name.ilike(f"%{q}%"),
                User.phone.ilike(f"%{q}%"),
                User.upi_id.ilike(f"%{q}%"),
            ),
        ).limit(20)
        users = (await db.execute(stmt)).scalars().all()
        results = [
            ContactOut(
                full_name=u.full_name, phone=u.phone, upi_id=u.upi_id,
                is_app_user=True, is_invited=is_invited_user(u),
            )
            for u in users
        ]
    # A phone number with no matching user is a referral opportunity.
    if _PHONE_RE.match(q) and not any(c.phone == q for c in results):
        results.append(
            ContactOut(
                full_name="Not on SafePay yet",
                phone=q,
                upi_id=None,
                is_app_user=False,
                refer=True,
                refer_text="This number is not using SafePay yet. Invite them with Refer now.",
            )
        )
    return results


async def list_app_users(db: AsyncSession, me_id: int, limit: int = 50) -> list[ContactOut]:
    users = (
        await db.execute(select(User).where(User.id != me_id).limit(limit))
    ).scalars().all()
    return [
        ContactOut(
            full_name=u.full_name, phone=u.phone, upi_id=u.upi_id,
            is_app_user=True, is_invited=is_invited_user(u),
        )
        for u in users
    ]
