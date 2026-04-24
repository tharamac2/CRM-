from celery import Celery
from celery.schedules import crontab
from app.core.config import settings

celery_app = Celery(
    "crm_worker",
    broker=settings.CELERY_BROKER_URL,
    backend=settings.CELERY_RESULT_BACKEND,
    include=["app.tasks.escalation_checker", "app.tasks.email_sender"],
)

celery_app.conf.beat_schedule = {
    "check-escalations-every-15-min": {
        "task": "app.tasks.escalation_checker.check_escalations",
        "schedule": crontab(minute="*/15"),
    },
    "mark-overdue-tasks-daily": {
        "task": "app.tasks.escalation_checker.mark_overdue_tasks",
        "schedule": crontab(minute=0, hour=0),
    },
}

celery_app.conf.timezone = "UTC"
