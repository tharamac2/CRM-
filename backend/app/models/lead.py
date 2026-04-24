from uuid import uuid4
from datetime import datetime
from sqlalchemy import String, TINYINT, DateTime, Enum, ForeignKey, JSON, Text, Index, func
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.core.database import Base


class Lead(Base):
    __tablename__ = "leads"
    __table_args__ = (
        Index("ix_leads_assigned_status", "assigned_to", "status"),
        Index("ix_leads_assigned_followup", "assigned_to", "next_follow_up"),
    )

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid4()))
    company_name: Mapped[str | None] = mapped_column(String(255), nullable=True, index=True)
    contact_name: Mapped[str] = mapped_column(String(150), nullable=False)
    email: Mapped[str | None] = mapped_column(String(255), nullable=True)
    phone: Mapped[str | None] = mapped_column(String(20), nullable=True)
    source: Mapped[str] = mapped_column(
        Enum("web", "call", "referral", "field", "other"), nullable=False
    )
    status: Mapped[str] = mapped_column(
        Enum("hot", "warm", "cold", "converted", "lost"),
        nullable=False, default="warm", index=True
    )
    assigned_to: Mapped[str | None] = mapped_column(
        String(36), ForeignKey("users.id"), nullable=True, index=True
    )
    created_by: Mapped[str | None] = mapped_column(
        String(36), ForeignKey("users.id"), nullable=True
    )
    next_follow_up: Mapped[datetime | None] = mapped_column(DateTime(6), nullable=True, index=True)
    notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    metadata_: Mapped[dict] = mapped_column("metadata", JSON, default=dict)
    is_deleted: Mapped[int] = mapped_column(TINYINT(1), nullable=False, default=0)
    created_at: Mapped[datetime] = mapped_column(DateTime(6), server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(6), server_default=func.now(), onupdate=func.now()
    )

    owner: Mapped["User | None"] = relationship(
        "User", foreign_keys=[assigned_to], back_populates="leads"
    )
    creator: Mapped["User | None"] = relationship("User", foreign_keys=[created_by])
    deals: Mapped[list["Deal"]] = relationship("Deal", back_populates="lead")
