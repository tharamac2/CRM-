from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func
from datetime import datetime, timezone
from app.core.database import get_db
from app.models.user import User
from app.models.lead import Lead
from app.models.deal import Deal
from app.models.task import Task
from app.models.escalation import Escalation
from app.api.deps import get_current_user, require_level

router = APIRouter(prefix="/dashboard", tags=["dashboard"])


@router.get("/personal")
async def personal_dashboard(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    today_start = datetime.now(timezone.utc).replace(hour=0, minute=0, second=0, microsecond=0)
    today_end = today_start.replace(hour=23, minute=59, second=59)

    leads_result = await db.execute(
        select(Lead.status, func.count(Lead.id))
        .where(Lead.assigned_to == current_user.id, Lead.is_deleted == 0)
        .group_by(Lead.status)
    )
    lead_stats = {row[0]: row[1] for row in leads_result.all()}

    tasks_result = await db.execute(
        select(Task.status, func.count(Task.id))
        .where(Task.assigned_to == current_user.id, Task.is_deleted == 0)
        .group_by(Task.status)
    )
    task_stats = {row[0]: row[1] for row in tasks_result.all()}

    followups_result = await db.execute(
        select(func.count(Lead.id))
        .where(
            Lead.assigned_to == current_user.id,
            Lead.next_follow_up >= today_start,
            Lead.next_follow_up <= today_end,
            Lead.is_deleted == 0,
        )
    )
    followups_due = followups_result.scalar() or 0

    return {
        "user": {"id": current_user.id, "name": current_user.full_name},
        "leads": lead_stats,
        "tasks": task_stats,
        "followups_due_today": followups_due,
    }


@router.get("/team")
async def team_dashboard(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_level(2)),
):
    subordinates_result = await db.execute(
        select(User).where(User.manager_id == current_user.id, User.is_deleted == 0)
    )
    subordinates = subordinates_result.scalars().all()

    team_ids = [u.id for u in subordinates] + [current_user.id]

    deal_pipeline = await db.execute(
        select(Deal.stage, func.count(Deal.id), func.sum(Deal.value))
        .where(Deal.owner_id.in_(team_ids), Deal.is_deleted == 0)
        .group_by(Deal.stage)
    )
    pipeline = {}
    for stage, count, total in deal_pipeline.all():
        pipeline[stage] = {"count": count, "value": float(total or 0)}

    return {
        "team_size": len(subordinates),
        "pipeline": pipeline,
    }


@router.get("/operations")
async def ops_dashboard(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_level(3)),
):
    open_escalations = await db.execute(
        select(func.count(Escalation.id)).where(Escalation.status == "open")
    )
    revenue_result = await db.execute(
        select(func.sum(Deal.value)).where(Deal.stage == "closed_won", Deal.is_deleted == 0)
    )

    return {
        "open_escalations": open_escalations.scalar() or 0,
        "total_revenue": float(revenue_result.scalar() or 0),
    }


@router.get("/executive")
async def executive_dashboard(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_level(4)),
):
    total_leads = await db.execute(select(func.count(Lead.id)).where(Lead.is_deleted == 0))
    converted_leads = await db.execute(
        select(func.count(Lead.id)).where(Lead.status == "converted", Lead.is_deleted == 0)
    )
    total_revenue = await db.execute(
        select(func.sum(Deal.value)).where(Deal.stage == "closed_won", Deal.is_deleted == 0)
    )
    active_users = await db.execute(
        select(func.count(User.id)).where(User.status == "active", User.is_deleted == 0)
    )

    tl = total_leads.scalar() or 0
    cl = converted_leads.scalar() or 0
    return {
        "total_leads": tl,
        "converted_leads": cl,
        "conversion_rate": round((cl / tl * 100) if tl else 0, 2),
        "total_revenue": float(total_revenue.scalar() or 0),
        "active_users": active_users.scalar() or 0,
    }
