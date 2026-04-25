from fastapi import APIRouter, Depends, HTTPException, status, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func
from app.core.database import get_db
from app.models.deal import Deal
from app.models.user import User
from app.schemas.deal import DealCreate, DealUpdate, DealStageUpdate, DealOut, PaginatedDeals
from app.api.deps import get_current_user, require_level

router = APIRouter(prefix="/deals", tags=["deals"])


@router.get("", response_model=PaginatedDeals)
async def list_deals(
    page: int = Query(1, ge=1),
    limit: int = Query(20, ge=1, le=100),
    stage: str | None = None,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_level(2)),
):
    q = select(Deal).where(Deal.is_deleted == 0)
    if stage:
        q = q.where(Deal.stage == stage)
    if current_user.hierarchy_level == 2:
        q = q.where(Deal.owner_id == current_user.id)

    count_result = await db.execute(select(func.count()).select_from(q.subquery()))
    total = count_result.scalar()
    q = q.offset((page - 1) * limit).limit(limit)
    result = await db.execute(q)
    items = result.scalars().all()
    return PaginatedDeals(items=items, total_count=total, has_next=(page * limit) < total)


@router.get("/pipeline")
async def pipeline_summary(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_level(2)),
):
    result = await db.execute(
        select(Deal.stage, func.count(Deal.id), func.sum(Deal.value))
        .where(Deal.is_deleted == 0)
        .group_by(Deal.stage)
    )
    stages = {}
    for stage, count, total in result.all():
        stages[stage] = {"count": count, "total_value": float(total or 0)}
    return stages


@router.get("/revenue")
async def revenue_report(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_level(3)),
):
    result = await db.execute(
        select(func.sum(Deal.value))
        .where(Deal.stage == "closed_won", Deal.is_deleted == 0)
    )
    total = result.scalar() or 0
    return {"total_revenue": float(total)}


@router.get("/{deal_id}", response_model=DealOut)
async def get_deal(
    deal_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_level(2)),
):
    result = await db.execute(select(Deal).where(Deal.id == deal_id, Deal.is_deleted == 0))
    deal = result.scalar_one_or_none()
    if not deal:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Deal not found")
    return deal


@router.post("", response_model=DealOut, status_code=status.HTTP_201_CREATED)
async def create_deal(
    payload: DealCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_level(2)),
):
    deal = Deal(**payload.model_dump(), owner_id=current_user.id)
    db.add(deal)
    await db.flush()
    await db.refresh(deal)
    return deal


@router.put("/{deal_id}", response_model=DealOut)
async def update_deal(
    deal_id: str,
    payload: DealUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_level(2)),
):
    result = await db.execute(select(Deal).where(Deal.id == deal_id, Deal.is_deleted == 0))
    deal = result.scalar_one_or_none()
    if not deal:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Deal not found")
    for field, value in payload.model_dump(exclude_none=True).items():
        setattr(deal, field, value)
    return deal


@router.patch("/{deal_id}/stage", response_model=DealOut)
async def update_stage(
    deal_id: str,
    payload: DealStageUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_level(2)),
):
    result = await db.execute(select(Deal).where(Deal.id == deal_id, Deal.is_deleted == 0))
    deal = result.scalar_one_or_none()
    if not deal:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Deal not found")
    deal.stage = payload.stage
    return deal
