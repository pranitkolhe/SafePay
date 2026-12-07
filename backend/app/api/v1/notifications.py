"""Notification routes."""
from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.schemas.notification import NotificationOut
from app.services import notification_service
from app.services.auth_service import get_current_user

router = APIRouter(prefix="/notifications", tags=["notifications"])


@router.get("", response_model=list[NotificationOut])
async def list_notifications(
    limit: int = Query(default=50, le=200),
    offset: int = Query(default=0, ge=0),
    user=Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    return await notification_service.list_notifications(db, user.id, limit, offset)


@router.post("/{notification_id}/read")
async def mark_read(
    notification_id: int,
    user=Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    note = await notification_service.mark_read(db, user.id, notification_id)
    if note is None:
        from fastapi import HTTPException

        raise HTTPException(status_code=404, detail="notification_not_found")
    await db.commit()
    return {"ok": True}
