from uuid import uuid4
from datetime import datetime, timezone
from sqlalchemy import String, JSON, TINYINT, DateTime, func
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.core.database import Base


class Role(Base):
    __tablename__ = "roles"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid4()))
    name: Mapped[str] = mapped_column(String(100), unique=True, nullable=False)
    hierarchy_level: Mapped[int] = mapped_column(TINYINT(unsigned=True), nullable=False)
    permissions: Mapped[dict] = mapped_column(JSON, nullable=False, default=dict)
    is_system_role: Mapped[int] = mapped_column(TINYINT(1), default=0)
    created_at: Mapped[datetime] = mapped_column(DateTime(6), server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(6), server_default=func.now(), onupdate=func.now()
    )

    users: Mapped[list["User"]] = relationship("User", back_populates="role")
