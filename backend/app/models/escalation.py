from uuid import uuid4
from datetime import datetime
from sqlalchemy import String, TINYINT, DateTime, Enum, ForeignKey, Text, Index, func
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.core.database import Base


class Escalation(Base):
    __tablename__ = "escalations"
    __table_args__ = (
        Index("ix_escalations_status_level", "status", "current_level"),
    )

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid4()))
    type: Mapped[str] = mapped_column(
        Enum("missed_followup", "pending_complaint", "overdue_task", "manual"), nullable=False
    )
    source_entity: Mapped[str] = mapped_column(String(50), nullable=False)
    source_id: Mapped[str] = mapped_column(String(36), nullable=False, index=True)
    current_level: Mapped[int] = mapped_column(TINYINT(unsigned=True), nullable=False)
    escalated_to: Mapped[str | None] = mapped_column(
        String(36), ForeignKey("users.id"), nullable=True, index=True
    )
    escalated_from: Mapped[str | None] = mapped_column(
        String(36), ForeignKey("users.id"), nullable=True
    )
    status: Mapped[str] = mapped_column(
        Enum("open", "acknowledged", "resolved"),
        nullable=False, default="open", index=True
    )
    resolved_at: Mapped[datetime | None] = mapped_column(DateTime(6), nullable=True)
    notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(6), server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(6), server_default=func.now(), onupdate=func.now()
    )

    escalated_to_user: Mapped["User | None"] = relationship(
        "User", foreign_keys=[escalated_to]
    )
    escalated_from_user: Mapped["User | None"] = relationship(
        "User", foreign_keys=[escalated_from]
    )
