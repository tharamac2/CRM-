from uuid import uuid4
from datetime import datetime
from sqlalchemy import String, TINYINT, DateTime, Enum, ForeignKey, Text, func
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.core.database import Base


class Feedback(Base):
    __tablename__ = "feedback"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid4()))
    submitted_by: Mapped[str | None] = mapped_column(
        String(36), ForeignKey("users.id"), nullable=True
    )
    type: Mapped[str] = mapped_column(
        Enum("idea", "issue", "suggestion", "complaint"), nullable=False
    )
    subject: Mapped[str] = mapped_column(String(255), nullable=False)
    body: Mapped[str] = mapped_column(Text, nullable=False)
    is_anonymous: Mapped[int] = mapped_column(TINYINT(1), nullable=False, default=0)
    status: Mapped[str] = mapped_column(
        Enum("submitted", "under_review", "resolved", "dismissed"),
        nullable=False, default="submitted"
    )
    reviewed_by: Mapped[str | None] = mapped_column(
        String(36), ForeignKey("users.id"), nullable=True
    )
    created_at: Mapped[datetime] = mapped_column(DateTime(6), server_default=func.now())

    submitter: Mapped["User | None"] = relationship("User", foreign_keys=[submitted_by])
    reviewer: Mapped["User | None"] = relationship("User", foreign_keys=[reviewed_by])
