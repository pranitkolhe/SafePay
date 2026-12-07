"""Fraud-label routes — Phase C.

The training script reads the labels the users' confirm/deny verdicts
produced (plus the weak 'allowed' labels) from here. JWT auth required.
"""
from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.schemas.transaction import FraudLabelOut
from app.services import transaction_service
from app.services.auth_service import get_current_user

router = APIRouter(prefix="/fraud", tags=["fraud"])


@router.get("/labels", response_model=list[FraudLabelOut])
async def list_labels(
    limit: int = Query(default=5000, le=10000),
    user=Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    return await transaction_service.list_labels(db, limit=limit)
