from app.tasks.celery_app import celery_app
from sqlalchemy import create_engine, select
from sqlalchemy.orm import Session
from datetime import datetime, timezone, timedelta
from app.core.config import settings


def get_sync_session():
    from sqlalchemy.orm import sessionmaker
    engine = create_engine(settings.DATABASE_URL_SYNC)
    SessionLocal = sessionmaker(bind=engine)
    return SessionLocal()


@celery_app.task(name="app.tasks.escalation_checker.check_escalations")
def check_escalations():
    from app.models.lead import Lead
    from app.models.task import Task
    from app.models.escalation import Escalation
    from app.models.user import User
    from uuid import uuid4

    db = get_sync_session()
    try:
        now = datetime.now(timezone.utc)
        sla_cutoff = now - timedelta(hours=settings.ESCALATION_SLA_HOURS)

        missed_followups = db.execute(
            select(Lead).where(
                Lead.next_follow_up < now,
                Lead.next_follow_up > sla_cutoff,
                Lead.is_deleted == 0,
            )
        ).scalars().all()

        for lead in missed_followups:
            existing = db.execute(
                select(Escalation).where(
                    Escalation.source_entity == "lead",
                    Escalation.source_id == lead.id,
                    Escalation.status == "open",
                )
            ).scalar_one_or_none()

            if not existing and lead.assigned_to:
                user = db.get(User, lead.assigned_to)
                escalation = Escalation(
                    type="missed_followup",
                    source_entity="lead",
                    source_id=lead.id,
                    current_level=2,
                    escalated_to=user.manager_id if user else None,
                    escalated_from=lead.assigned_to,
                )
                db.add(escalation)

        db.commit()
    finally:
        db.close()


@celery_app.task(name="app.tasks.escalation_checker.mark_overdue_tasks")
def mark_overdue_tasks():
    from app.models.task import Task

    db = get_sync_session()
    try:
        now = datetime.now(timezone.utc)
        overdue = db.execute(
            select(Task).where(
                Task.due_date < now,
                Task.status.in_(["pending", "in_progress"]),
                Task.is_deleted == 0,
            )
        ).scalars().all()

        for task in overdue:
            task.status = "overdue"

        db.commit()
    finally:
        db.close()
