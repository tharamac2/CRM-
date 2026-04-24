from uuid import uuid4
from datetime import datetime
from sqlalchemy import String, TINYINT, DateTime, Enum, ForeignKey, Text, Index, func
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.core.database import Base


class Channel(Base):
    __tablename__ = "channels"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid4()))
    name: Mapped[str] = mapped_column(String(100), nullable=False)
    description: Mapped[str | None] = mapped_column(String(500), nullable=True)
    type: Mapped[str] = mapped_column(
        Enum("team", "department", "cross_level", "announcement"), nullable=False
    )
    created_by: Mapped[str] = mapped_column(String(36), ForeignKey("users.id"), nullable=False)
    min_level_to_post: Mapped[int] = mapped_column(TINYINT(unsigned=True), default=1)
    is_active: Mapped[int] = mapped_column(TINYINT(1), nullable=False, default=1)
    created_at: Mapped[datetime] = mapped_column(DateTime(6), server_default=func.now())

    members: Mapped[list["ChannelMember"]] = relationship("ChannelMember", back_populates="channel")
    messages: Mapped[list["Message"]] = relationship("Message", back_populates="channel")


class ChannelMember(Base):
    __tablename__ = "channel_members"

    channel_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("channels.id"), primary_key=True
    )
    user_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("users.id"), primary_key=True
    )
    joined_at: Mapped[datetime] = mapped_column(DateTime(6), server_default=func.now())

    channel: Mapped["Channel"] = relationship("Channel", back_populates="members")
    user: Mapped["User"] = relationship("User")


class Message(Base):
    __tablename__ = "messages"
    __table_args__ = (
        Index("ix_messages_channel_created", "channel_id", "created_at"),
        Index("ix_messages_recipient_status", "recipient_id", "status"),
    )

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid4()))
    sender_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("users.id"), nullable=False, index=True
    )
    recipient_id: Mapped[str | None] = mapped_column(
        String(36), ForeignKey("users.id"), nullable=True, index=True
    )
    channel_id: Mapped[str | None] = mapped_column(
        String(36), ForeignKey("channels.id"), nullable=True, index=True
    )
    content: Mapped[str] = mapped_column(Text, nullable=False)
    tag: Mapped[str] = mapped_column(
        Enum("general", "issue", "idea", "escalation"), nullable=False, default="general"
    )
    priority: Mapped[str] = mapped_column(
        Enum("normal", "high", "critical"), nullable=False, default="normal"
    )
    status: Mapped[str] = mapped_column(
        Enum("sent", "delivered", "read", "archived"), nullable=False, default="sent"
    )
    parent_message_id: Mapped[str | None] = mapped_column(
        String(36), ForeignKey("messages.id"), nullable=True, index=True
    )
    requires_approval: Mapped[int] = mapped_column(TINYINT(1), nullable=False, default=0)
    approved_by: Mapped[str | None] = mapped_column(
        String(36), ForeignKey("users.id"), nullable=True
    )
    approved_at: Mapped[datetime | None] = mapped_column(DateTime(6), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(6), server_default=func.now())

    sender: Mapped["User"] = relationship("User", foreign_keys=[sender_id])
    recipient: Mapped["User | None"] = relationship("User", foreign_keys=[recipient_id])
    channel: Mapped["Channel | None"] = relationship("Channel", back_populates="messages")
    approver: Mapped["User | None"] = relationship("User", foreign_keys=[approved_by])
    replies: Mapped[list["Message"]] = relationship(
        "Message", foreign_keys=[parent_message_id]
    )
