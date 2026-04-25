from fastapi import APIRouter, Depends, HTTPException, status, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func, or_
from app.core.database import get_db
from app.models.lead import Lead
from app.models.user import User
from app.schemas.lead import LeadCreate, LeadUpdate, LeadStatusUpdate, LeadAssign, LeadFollowUp, LeadOut, PaginatedLeads
from app.api.deps import get_current_user, require_level

router = APIRouter(prefix="/leads", tags=["leads"])


@router.get("", response_model=PaginatedLeads)
async def list_leads(
    page: int = Query(1, ge=1),
    limit: int = Query(20, ge=1, le=100),
    status_filter: str | None = Query(None, alias="status"),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    q = select(Lead).where(Lead.is_deleted == 0)

    if current_user.hierarchy_level == 1:
        q = q.where(Lead.assigned_to == current_user.id)
    elif current_user.hierarchy_level == 2:
        subordinate_ids_result = await db.execute(
            select(User.id).where(User.manager_id == current_user.id)
        )
        subordinate_ids = [r[0] for r in subordinate_ids_result.all()] + [current_user.id]
        q = q.where(Lead.assigned_to.in_(subordinate_ids))

    if status_filter:
        q = q.where(Lead.status == status_filter)

    count_result = await db.execute(select(func.count()).select_from(q.subquery()))
    total = count_result.scalar()

    q = q.offset((page - 1) * limit).limit(limit)
    result = await db.execute(q)
    items = result.scalars().all()

    return PaginatedLeads(items=items, total_count=total, has_next=(page * limit) < total)


@router.get("/stats")
async def lead_stats(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_level(2)),
):
    result = await db.execute(
        select(Lead.status, func.count(Lead.id))
        .where(Lead.is_deleted == 0)
        .group_by(Lead.status)
    )
    return {row[0]: row[1] for row in result.all()}


@router.get("/search", response_model=list[LeadOut])
async def search_leads(
    q: str = Query(..., min_length=2),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    result = await db.execute(
        select(Lead).where(
            Lead.is_deleted == 0,
            or_(
                Lead.contact_name.contains(q),
                Lead.company_name.contains(q),
                Lead.email.contains(q),
            )
        ).limit(50)
    )
    return result.scalars().all()


@router.get("/{lead_id}", response_model=LeadOut)
async def get_lead(
    lead_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    result = await db.execute(select(Lead).where(Lead.id == lead_id, Lead.is_deleted == 0))
    lead = result.scalar_one_or_none()
    if not lead:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Lead not found")
    if current_user.hierarchy_level == 1 and lead.assigned_to != current_user.id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied")
    return lead


@router.post("", response_model=LeadOut, status_code=status.HTTP_201_CREATED)
async def create_lead(
    payload: LeadCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    lead = Lead(
        **payload.model_dump(exclude={"metadata_"}),
        metadata_=payload.metadata_ or {},
        assigned_to=current_user.id,
        created_by=current_user.id,
    )
    db.add(lead)
    await db.flush()
    await db.refresh(lead)
    return lead


@router.put("/{lead_id}", response_model=LeadOut)
async def update_lead(
    lead_id: str,
    payload: LeadUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    result = await db.execute(select(Lead).where(Lead.id == lead_id, Lead.is_deleted == 0))
    lead = result.scalar_one_or_none()
    if not lead:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Lead not found")
    if current_user.hierarchy_level == 1 and lead.assigned_to != current_user.id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied")
    for field, value in payload.model_dump(exclude_none=True).items():
        setattr(lead, field, value)
    return lead


@router.patch("/{lead_id}/status", response_model=LeadOut)
async def change_lead_status(
    lead_id: str,
    payload: LeadStatusUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    result = await db.execute(select(Lead).where(Lead.id == lead_id, Lead.is_deleted == 0))
    lead = result.scalar_one_or_none()
    if not lead:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Lead not found")
    lead.status = payload.status
    return lead


@router.post("/{lead_id}/assign")
async def assign_lead(
    lead_id: str,
    payload: LeadAssign,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_level(2)),
):
    result = await db.execute(select(Lead).where(Lead.id == lead_id, Lead.is_deleted == 0))
    lead = result.scalar_one_or_none()
    if not lead:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Lead not found")
    lead.assigned_to = payload.user_id
    return {"id": lead.id, "assigned_to": lead.assigned_to}


@router.post("/{lead_id}/follow-up")
async def schedule_followup(
    lead_id: str,
    payload: LeadFollowUp,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    result = await db.execute(select(Lead).where(Lead.id == lead_id, Lead.is_deleted == 0))
    lead = result.scalar_one_or_none()
    if not lead:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Lead not found")
    lead.next_follow_up = payload.follow_up_time
    return {"id": lead.id, "next_follow_up": lead.next_follow_up}
