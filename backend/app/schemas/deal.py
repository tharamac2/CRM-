from pydantic import BaseModel
from datetime import datetime, date
from decimal import Decimal
from typing import Optional


class DealCreate(BaseModel):
    lead_id: Optional[str] = None
    title: str
    value: Decimal = Decimal("0")
    currency: str = "USD"
    expected_close: Optional[date] = None
    probability: Optional[int] = None


class DealUpdate(BaseModel):
    title: Optional[str] = None
    value: Optional[Decimal] = None
    currency: Optional[str] = None
    expected_close: Optional[date] = None
    probability: Optional[int] = None


class DealStageUpdate(BaseModel):
    stage: str


class DealOut(BaseModel):
    id: str
    lead_id: Optional[str]
    title: str
    stage: str
    value: Decimal
    currency: str
    expected_close: Optional[date]
    owner_id: Optional[str]
    probability: Optional[int]
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}


class PaginatedDeals(BaseModel):
    items: list[DealOut]
    total_count: int
    has_next: bool
