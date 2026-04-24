from uuid import uuid4
from datetime import datetime
from sqlalchemy import String, TINYINT, DateTime, Enum, ForeignKey, func, Index
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.core.database import Base


class User(Base):
    __tablename__ = "users"
    __table_args__ = (
        Index("ix_users_role_id", "role_id"),
        Index("ix_users_manager_id", "manager_id"),
    )

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid4()))
    email: Mapped[str] = mapped_column(String(255), unique=True, nullable=False, index=True)
    password_hash: Mapped[str] = mapped_column(String(255), nullable=False)
    full_name: Mapped[str] = mapped_column(String(150), nullable=False)
    phone: Mapped[str | None] = mapped_column(String(20), nullable=True)
    avatar_url: Mapped[str | None] = mapped_column(String(500), nullable=True)
    role_id: Mapped[str] = mapped_column(String(36), ForeignKey("roles.id"), nullable=False)
    hierarchy_level: Mapped[int] = mapped_column(TINYINT(unsigned=True), nullable=False)
    manager_id: Mapped[str | None] = mapped_column(
        String(36), ForeignKey("users.id"), nullable=True
    )
    status: Mapped[str] = mapped_column(
        Enum("active", "inactive", "suspended"), nullable=False, default="active"
    )
    last_login_at: Mapped[datetime | None] = mapped_column(DateTime(6), nullable=True)
    is_deleted: Mapped[int] = mapped_column(TINYINT(1), nullable=False, default=0)
    created_at: Mapped[datetime] = mapped_column(DateTime(6), server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(6), server_default=func.now(), onupdate=func.now()
    )

    role: Mapped["Role"] = relationship("Role", back_populates="users")
    manager: Mapped["User | None"] = relationship("User", remote_side="User.id", foreign_keys=[manager_id])
    subordinates: Mapped[list["User"]] = relationship(
        "User", foreign_keys=[manager_id], back_populates="manager", overlaps="manager"
    )
    leads: Mapped[list["Lead"]] = relationship(
        "Lead", foreign_keys="Lead.assigned_to", back_populates="owner"
    )
    owned_deals: Mapped[list["Deal"]] = relationship("Deal", back_populates="owner")
    assigned_tasks: Mapped[list["Task"]] = relationship(
        "Task", foreign_keys="Task.assigned_to", back_populates="assignee"
    )
    notifications: Mapped[list["Notification"]] = relationship("Notification", back_populates="user")
