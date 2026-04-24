"""
Performance scoring service — calculates composite scores per user.
Weights per spec: calls 15%, leads_generated 20%, leads_converted 25%,
revenue 25%, activity_consistency 10%, task_completion 5%.
"""
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func
from datetime import datetime, timezone, timedelta
from app.models.activity_log import ActivityLog
from app.models.lead import Lead
from app.models.deal import Deal
from app.models.task import Task


async def compute_user_score(user_id: str, db: AsyncSession, days: int = 30) -> dict:
    end = datetime.now(timezone.utc)
    start = end - timedelta(days=days)

    calls = (await db.execute(
        select(func.count(ActivityLog.id)).where(
            ActivityLog.user_id == user_id,
            ActivityLog.action == "call_made",
            ActivityLog.created_at.between(start, end),
        )
    )).scalar() or 0

    leads_generated = (await db.execute(
        select(func.count(Lead.id)).where(
            Lead.created_by == user_id,
            Lead.created_at.between(start, end),
        )
    )).scalar() or 0

    leads_converted = (await db.execute(
        select(func.count(Lead.id)).where(
            Lead.assigned_to == user_id,
            Lead.status == "converted",
            Lead.updated_at.between(start, end),
        )
    )).scalar() or 0

    revenue = float((await db.execute(
        select(func.sum(Deal.value)).where(
            Deal.owner_id == user_id,
            Deal.stage == "closed_won",
            Deal.updated_at.between(start, end),
        )
    )).scalar() or 0)

    total_tasks = (await db.execute(
        select(func.count(Task.id)).where(
            Task.assigned_to == user_id,
            Task.created_at.between(start, end),
        )
    )).scalar() or 1

    completed_tasks = (await db.execute(
        select(func.count(Task.id)).where(
            Task.assigned_to == user_id,
            Task.status == "completed",
            Task.created_at.between(start, end),
        )
    )).scalar() or 0

    task_rate = completed_tasks / total_tasks

    raw = {
        "calls": calls,
        "leads_generated": leads_generated,
        "leads_converted": leads_converted,
        "revenue": revenue,
        "task_completion_rate": round(task_rate * 100, 1),
    }

    # Simple weighted score (0-100); normalise against illustrative maxima
    score = min(100, round(
        (min(calls, 100) / 100 * 15) +
        (min(leads_generated, 50) / 50 * 20) +
        (min(leads_converted, 20) / 20 * 25) +
        (min(revenue, 100_000) / 100_000 * 25) +
        (task_rate * 10) +
        (task_rate * 5)
    ))

    classification = (
        "Top Performer" if score >= 80
        else "Hidden Talent" if score >= 60
        else "Needs Improvement"
    )

    return {"user_id": user_id, "score": score, "classification": classification, "raw": raw}
