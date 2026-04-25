from fastapi import APIRouter, Depends, HTTPException, status, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, or_
from datetime import datetime, timezone
from app.core.database import get_db
from app.models.message import Message, Channel, ChannelMember
from app.models.user import User
from app.schemas.message import MessageCreate, MessageOut, ChannelCreate, ChannelOut, ChannelMemberAdd
from app.api.deps import get_current_user, require_level

router = APIRouter(prefix="/messages", tags=["messages"])
channels_router = APIRouter(prefix="/channels", tags=["channels"])


def _needs_approval(sender_level: int, recipient_level: int) -> bool:
    return (recipient_level - sender_level) >= 2


# ── Messages ────────────────────────────────────────────────────────────────

@router.get("", response_model=list[MessageOut])
async def list_messages(
    channel_id: str | None = None,
    recipient_id: str | None = None,
    page: int = Query(1, ge=1),
    limit: int = Query(50, ge=1, le=200),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    q = select(Message)
    if channel_id:
        q = q.where(Message.channel_id == channel_id)
    elif recipient_id:
        q = q.where(
            or_(
                (Message.sender_id == current_user.id) & (Message.recipient_id == recipient_id),
                (Message.sender_id == recipient_id) & (Message.recipient_id == current_user.id),
            )
        )
    else:
        q = q.where(Message.recipient_id == current_user.id)

    q = q.order_by(Message.created_at.asc()).offset((page - 1) * limit).limit(limit)
    result = await db.execute(q)
    return result.scalars().all()


@router.post("", response_model=MessageOut, status_code=status.HTTP_201_CREATED)
async def send_message(
    payload: MessageCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    requires_approval = 0
    if payload.recipient_id:
        recipient_result = await db.execute(select(User).where(User.id == payload.recipient_id))
        recipient = recipient_result.scalar_one_or_none()
        if recipient and _needs_approval(current_user.hierarchy_level, recipient.hierarchy_level):
            requires_approval = 1

    msg = Message(
        sender_id=current_user.id,
        recipient_id=payload.recipient_id,
        channel_id=payload.channel_id,
        content=payload.content,
        tag=payload.tag,
        priority=payload.priority,
        parent_message_id=payload.parent_message_id,
        requires_approval=requires_approval,
    )
    db.add(msg)
    await db.flush()
    await db.refresh(msg)
    return msg


@router.get("/pending-approval", response_model=list[MessageOut])
async def pending_approval(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_level(2)),
):
    result = await db.execute(
        select(Message).where(
            Message.requires_approval == 1,
            Message.approved_by.is_(None),
        ).order_by(Message.created_at.asc())
    )
    return result.scalars().all()


@router.post("/{message_id}/approve")
async def approve_message(
    message_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_level(2)),
):
    result = await db.execute(select(Message).where(Message.id == message_id))
    msg = result.scalar_one_or_none()
    if not msg:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Message not found")
    msg.approved_by = current_user.id
    msg.approved_at = datetime.now(timezone.utc)
    msg.status = "delivered"
    return {"id": msg.id, "status": msg.status}


@router.get("/{message_id}/thread", response_model=list[MessageOut])
async def get_thread(
    message_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    result = await db.execute(
        select(Message)
        .where(Message.parent_message_id == message_id)
        .order_by(Message.created_at.asc())
    )
    return result.scalars().all()


# ── Channels ─────────────────────────────────────────────────────────────────

@channels_router.get("", response_model=list[ChannelOut])
async def list_channels(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    # L3+ see all active channels; L1/L2 see only channels they belong to
    if current_user.hierarchy_level >= 3:
        result = await db.execute(
            select(Channel).where(Channel.is_active == 1).order_by(Channel.name)
        )
    else:
        result = await db.execute(
            select(Channel)
            .join(ChannelMember, ChannelMember.channel_id == Channel.id)
            .where(ChannelMember.user_id == current_user.id, Channel.is_active == 1)
            .order_by(Channel.name)
        )
    return result.scalars().all()


@channels_router.post("", response_model=ChannelOut, status_code=status.HTTP_201_CREATED)
async def create_channel(
    payload: ChannelCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_level(2)),
):
    channel = Channel(**payload.model_dump(), created_by=current_user.id)
    db.add(channel)
    await db.flush()
    await db.refresh(channel)
    # Auto-add creator as member
    db.add(ChannelMember(channel_id=channel.id, user_id=current_user.id))
    return channel


@channels_router.post("/{channel_id}/members")
async def add_members(
    channel_id: str,
    payload: ChannelMemberAdd,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_level(2)),
):
    added = 0
    for uid in payload.user_ids:
        # Skip duplicates — check if already a member
        existing = await db.execute(
            select(ChannelMember).where(
                ChannelMember.channel_id == channel_id,
                ChannelMember.user_id == uid,
            )
        )
        if existing.scalar_one_or_none() is None:
            db.add(ChannelMember(channel_id=channel_id, user_id=uid))
            added += 1
    return {"channel_id": channel_id, "added": added}


@channels_router.delete("/{channel_id}/members/{user_id}")
async def remove_member(
    channel_id: str,
    user_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_level(2)),
):
    result = await db.execute(
        select(ChannelMember).where(
            ChannelMember.channel_id == channel_id,
            ChannelMember.user_id == user_id,
        )
    )
    member = result.scalar_one_or_none()
    if member:
        await db.delete(member)
    return {"removed": user_id}
