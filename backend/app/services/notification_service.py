from sqlalchemy.ext.asyncio import AsyncSession
from app.models.notification import Notification


async def create_notification(
    db: AsyncSession,
    user_id: str,
    title: str,
    body: str,
    notif_type: str,
    link_entity_type: str | None = None,
    link_entity_id: str | None = None,
) -> Notification:
    notif = Notification(
        user_id=user_id,
        title=title,
        body=body,
        type=notif_type,
        link_entity_type=link_entity_type,
        link_entity_id=link_entity_id,
    )
    db.add(notif)
    await db.flush()
    return notif
