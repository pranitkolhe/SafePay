"""Notification service."""
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.notification import Notification


async def create_notification(
    db: AsyncSession,
    user_id: int,
    title: str,
    body: str,
    type_: str = "info",
    transaction_id: int | None = None,
) -> Notification:
    note = Notification(
        user_id=user_id, title=title, body=body, type=type_, transaction_id=transaction_id
    )
    db.add(note)
    return note


async def list_notifications(db: AsyncSession, user_id: int, limit: int = 50, offset: int = 0):
    result = await db.execute(
        select(Notification)
        .where(Notification.user_id == user_id)
        .order_by(Notification.created_at.desc())
        .limit(limit)
        .offset(offset)
    )
    return result.scalars().all()


async def mark_read(db: AsyncSession, user_id: int, notification_id: int) -> Notification | None:
    result = await db.execute(
        select(Notification).where(
            Notification.id == notification_id, Notification.user_id == user_id
        )
    )
    note = result.scalars().first()
    if note:
        note.is_read = True
    return note
