from fastapi import APIRouter, Depends, HTTPException, status, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func
from datetime import datetime, timezone
from app.core.database import get_db
from app.models.escalation import Escalation
from app.models.user import User
from app.schemas.escalation import EscalationOut, EscalationResolve, FeedbackCreate, FeedbackOut, FeedbackStatusUpdate
from app.models.feedback import Feedback
from app.api.deps import get_current_user, require_level

router = APIRouter(prefix="/escalations", tags=["escalations"])
feedback_router = APIRouter(prefix="/feedback", tags=["feedback"])


@router.get("", response_model=list[EscalationOut])
async def list_escalations(
    page: int = Query(1, ge=1),
    limit: int = Query(20, ge=1, le=100),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_level(2)),
):
    q = select(Escalation)
    if current_user.hierarchy_level == 2:
        q = q.where(Escalation.escalated_to == current_user.id)
    result = await db.execute(q.offset((page - 1) * limit).limit(limit))
    return result.scalars().all()


@router.get("/stats")
async def escalation_stats(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_level(3)),
):
    result = await db.execute(
        select(Escalation.type, Escalation.status, func.count(Escalation.id))
        .group_by(Escalation.type, Escalation.status)
    )
    stats = {}
    for esc_type, esc_status, count in result.all():
        stats.setdefault(esc_type, {})[esc_status] = count
    return stats


@router.get("/{escalation_id}", response_model=EscalationOut)
async def get_escalation(
    escalation_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_level(2)),
):
    result = await db.execute(select(Escalation).where(Escalation.id == escalation_id))
    esc = result.scalar_one_or_none()
    if not esc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Escalation not found")
    return esc


@router.patch("/{escalation_id}/acknowledge")
async def acknowledge(
    escalation_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    result = await db.execute(select(Escalation).where(Escalation.id == escalation_id))
    esc = result.scalar_one_or_none()
    if not esc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Escalation not found")
    esc.status = "acknowledged"
    return {"id": esc.id, "status": esc.status}


@router.patch("/{escalation_id}/resolve")
async def resolve_escalation(
    escalation_id: str,
    payload: EscalationResolve,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_level(2)),
):
    result = await db.execute(select(Escalation).where(Escalation.id == escalation_id))
    esc = result.scalar_one_or_none()
    if not esc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Escalation not found")
    esc.status = "resolved"
    esc.notes = payload.notes
    esc.resolved_at = datetime.now(timezone.utc)
    return {"id": esc.id, "status": esc.status}


# Feedback
@feedback_router.get("", response_model=list[FeedbackOut])
async def list_feedback(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    q = select(Feedback)
    if current_user.hierarchy_level < 3:
        q = q.where(Feedback.submitted_by == current_user.id)
    result = await db.execute(q)
    return result.scalars().all()


@feedback_router.post("", response_model=FeedbackOut, status_code=status.HTTP_201_CREATED)
async def submit_feedback(
    payload: FeedbackCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    fb = Feedback(
        **payload.model_dump(),
        submitted_by=None if payload.is_anonymous else current_user.id,
    )
    db.add(fb)
    await db.flush()
    return fb


@feedback_router.patch("/{feedback_id}/status")
async def update_feedback_status(
    feedback_id: str,
    payload: FeedbackStatusUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_level(3)),
):
    result = await db.execute(select(Feedback).where(Feedback.id == feedback_id))
    fb = result.scalar_one_or_none()
    if not fb:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Feedback not found")
    fb.status = payload.status
    fb.reviewed_by = current_user.id
    return {"id": fb.id, "status": fb.status}
