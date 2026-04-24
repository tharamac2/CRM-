from uuid import uuid4
from datetime import datetime
from sqlalchemy import String, TINYINT, DateTime, Enum, ForeignKey, Text, Index, func
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.core.database import Base


class Notification(Base):
    __tablename__ = "notifications"
    __table_args__ = (
        Index("ix_notifications_user_read_created", "user_id", "is_read", "created_at"),
    )

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid4()))
    user_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("users.id"), nullable=False, index=True
    )
    title: Mapped[str] = mapped_column(String(255), nullable=False)
    body: Mapped[str] = mapped_column(Text, nullable=False)
    type: Mapped[str] = mapped_column(
        Enum("info", "warning", "escalation", "task", "message"), nullable=False
    )
    is_read: Mapped[int] = mapped_column(TINYINT(1), nullable=False, default=0, index=True)
    link_entity_type: Mapped[str | None] = mapped_column(String(50), nullable=True)
    link_entity_id: Mapped[str | None] = mapped_column(String(36), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(6), server_default=func.now())

    user: Mapped["User"] = relationship("User", back_populates="notifications")
