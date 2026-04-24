from pydantic import BaseModel
from datetime import datetime
from typing import Optional


class LeadCreate(BaseModel):
    company_name: Optional[str] = None
    contact_name: str
    email: Optional[str] = None
    phone: Optional[str] = None
    source: str
    notes: Optional[str] = None
    metadata_: Optional[dict] = None


class LeadUpdate(BaseModel):
    company_name: Optional[str] = None
    contact_name: Optional[str] = None
    email: Optional[str] = None
    phone: Optional[str] = None
    notes: Optional[str] = None
    next_follow_up: Optional[datetime] = None
    metadata_: Optional[dict] = None


class LeadStatusUpdate(BaseModel):
    status: str


class LeadAssign(BaseModel):
    user_id: str


class LeadFollowUp(BaseModel):
    follow_up_time: datetime


class LeadOut(BaseModel):
    id: str
    company_name: Optional[str]
    contact_name: str
    email: Optional[str]
    phone: Optional[str]
    source: str
    status: str
    assigned_to: Optional[str]
    created_by: Optional[str]
    next_follow_up: Optional[datetime]
    notes: Optional[str]
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}


class PaginatedLeads(BaseModel):
    items: list[LeadOut]
    total_count: int
    has_next: bool
