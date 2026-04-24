from pydantic import BaseModel
from datetime import datetime
from typing import Optional


class MessageCreate(BaseModel):
    content: str
    recipient_id: Optional[str] = None
    channel_id: Optional[str] = None
    tag: str = "general"
    priority: str = "normal"
    parent_message_id: Optional[str] = None


class MessageOut(BaseModel):
    id: str
    sender_id: str
    recipient_id: Optional[str]
    channel_id: Optional[str]
    content: str
    tag: str
    priority: str
    status: str
    requires_approval: int
    approved_by: Optional[str]
    parent_message_id: Optional[str]
    created_at: datetime

    model_config = {"from_attributes": True}


class ChannelCreate(BaseModel):
    name: str
    description: Optional[str] = None
    type: str
    min_level_to_post: int = 1


class ChannelOut(BaseModel):
    id: str
    name: str
    description: Optional[str]
    type: str
    created_by: str
    min_level_to_post: int
    is_active: int
    created_at: datetime

    model_config = {"from_attributes": True}


class ChannelMemberAdd(BaseModel):
    user_ids: list[str]
