from app.tasks.celery_app import celery_app
import smtplib
from email.mime.text import MIMEText
from email.mime.multipart import MIMEMultipart
from app.core.config import settings
import structlog

logger = structlog.get_logger()


@celery_app.task(name="app.tasks.email_sender.send_email")
def send_email(to_email: str, subject: str, body: str):
    if not settings.SMTP_HOST:
        logger.info("SMTP not configured, skipping email", to=to_email, subject=subject)
        return

    try:
        msg = MIMEMultipart()
        msg["From"] = settings.SMTP_USERNAME
        msg["To"] = to_email
        msg["Subject"] = subject
        msg.attach(MIMEText(body, "html"))

        with smtplib.SMTP(settings.SMTP_HOST, settings.SMTP_PORT) as server:
            server.starttls()
            server.login(settings.SMTP_USERNAME, settings.SMTP_PASSWORD)
            server.send_message(msg)

        logger.info("Email sent", to=to_email, subject=subject)
    except Exception as e:
        logger.error("Failed to send email", error=str(e), to=to_email)
