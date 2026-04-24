from pydantic import BaseModel
from datetime import datetime
from typing import Optional


class EscalationOut(BaseModel):
    id: str
    type: str
    source_entity: str
    source_id: str
    current_level: int
    escalated_to: Optional[str]
    escalated_from: Optional[str]
    status: str
    resolved_at: Optional[datetime]
    notes: Optional[str]
    created_at: datetime

    model_config = {"from_attributes": True}


class EscalationResolve(BaseModel):
    notes: Optional[str] = None


class FeedbackCreate(BaseModel):
    type: str
    subject: str
    body: str
    is_anonymous: bool = False


class FeedbackOut(BaseModel):
    id: str
    submitted_by: Optional[str]
    type: str
    subject: str
    body: str
    is_anonymous: int
    status: str
    created_at: datetime

    model_config = {"from_attributes": True}


class FeedbackStatusUpdate(BaseModel):
    status: str
