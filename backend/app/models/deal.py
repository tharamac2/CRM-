from uuid import uuid4
from datetime import datetime, date
from decimal import Decimal
from sqlalchemy import String, TINYINT, DateTime, Date, Enum, ForeignKey, DECIMAL, func, Index
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.core.database import Base


class Deal(Base):
    __tablename__ = "deals"
    __table_args__ = (
        Index("ix_deals_owner_stage", "owner_id", "stage"),
    )

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid4()))
    lead_id: Mapped[str | None] = mapped_column(
        String(36), ForeignKey("leads.id"), nullable=True, index=True
    )
    title: Mapped[str] = mapped_column(String(255), nullable=False)
    stage: Mapped[str] = mapped_column(
        Enum("prospecting", "qualification", "proposal", "negotiation", "closed_won", "closed_lost"),
        nullable=False, default="prospecting", index=True
    )
    value: Mapped[Decimal] = mapped_column(DECIMAL(15, 2), nullable=False, default=0)
    currency: Mapped[str] = mapped_column(String(3), nullable=False, default="USD")
    expected_close: Mapped[date | None] = mapped_column(Date, nullable=True)
    owner_id: Mapped[str | None] = mapped_column(
        String(36), ForeignKey("users.id"), nullable=True, index=True
    )
    probability: Mapped[int | None] = mapped_column(TINYINT(unsigned=True), nullable=True)
    is_deleted: Mapped[int] = mapped_column(TINYINT(1), nullable=False, default=0)
    created_at: Mapped[datetime] = mapped_column(DateTime(6), server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(6), server_default=func.now(), onupdate=func.now()
    )

    lead: Mapped["Lead | None"] = relationship("Lead", back_populates="deals")
    owner: Mapped["User | None"] = relationship("User", back_populates="owned_deals")
    tasks: Mapped[list["Task"]] = relationship("Task", back_populates="related_deal")
