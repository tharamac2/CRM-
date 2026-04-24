from uuid import uuid4
from datetime import datetime
from sqlalchemy import String, TINYINT, DateTime, Enum, ForeignKey, Text, Index, func
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.core.database import Base


class Task(Base):
    __tablename__ = "tasks"
    __table_args__ = (
        Index("ix_tasks_assigned_status_due", "assigned_to", "status", "due_date"),
    )

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid4()))
    title: Mapped[str] = mapped_column(String(255), nullable=False)
    description: Mapped[str | None] = mapped_column(Text, nullable=True)
    assigned_to: Mapped[str] = mapped_column(
        String(36), ForeignKey("users.id"), nullable=False, index=True
    )
    assigned_by: Mapped[str] = mapped_column(String(36), ForeignKey("users.id"), nullable=False)
    due_date: Mapped[datetime] = mapped_column(DateTime(6), nullable=False, index=True)
    priority: Mapped[str] = mapped_column(
        Enum("low", "medium", "high", "urgent"), nullable=False, default="medium"
    )
    status: Mapped[str] = mapped_column(
        Enum("pending", "in_progress", "completed", "overdue"),
        nullable=False, default="pending", index=True
    )
    related_lead_id: Mapped[str | None] = mapped_column(
        String(36), ForeignKey("leads.id"), nullable=True
    )
    related_deal_id: Mapped[str | None] = mapped_column(
        String(36), ForeignKey("deals.id"), nullable=True
    )
    is_deleted: Mapped[int] = mapped_column(TINYINT(1), nullable=False, default=0)
    created_at: Mapped[datetime] = mapped_column(DateTime(6), server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(6), server_default=func.now(), onupdate=func.now()
    )

    assignee: Mapped["User"] = relationship(
        "User", foreign_keys=[assigned_to], back_populates="assigned_tasks"
    )
    assigner: Mapped["User"] = relationship("User", foreign_keys=[assigned_by])
    related_lead: Mapped["Lead | None"] = relationship("Lead")
    related_deal: Mapped["Deal | None"] = relationship("Deal", back_populates="tasks")
