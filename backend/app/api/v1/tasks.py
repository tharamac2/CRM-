from fastapi import APIRouter, Depends, HTTPException, status, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func
from datetime import datetime, timezone
from app.core.database import get_db
from app.models.task import Task
from app.models.user import User
from app.schemas.task import TaskCreate, TaskUpdate, TaskStatusUpdate, TaskOut, PaginatedTasks
from app.api.deps import get_current_user, require_level

router = APIRouter(prefix="/tasks", tags=["tasks"])


@router.get("", response_model=PaginatedTasks)
async def list_tasks(
    page: int = Query(1, ge=1),
    limit: int = Query(20, ge=1, le=100),
    status_filter: str | None = Query(None, alias="status"),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    q = select(Task).where(Task.is_deleted == 0)
    if current_user.hierarchy_level < 3:
        q = q.where(Task.assigned_to == current_user.id)
    if status_filter:
        q = q.where(Task.status == status_filter)

    count_result = await db.execute(select(func.count()).select_from(q.subquery()))
    total = count_result.scalar()
    result = await db.execute(q.offset((page - 1) * limit).limit(limit))
    items = result.scalars().all()
    return PaginatedTasks(items=items, total_count=total, has_next=(page * limit) < total)


@router.get("/today", response_model=list[TaskOut])
async def todays_tasks(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    today_start = datetime.now(timezone.utc).replace(hour=0, minute=0, second=0, microsecond=0)
    today_end = today_start.replace(hour=23, minute=59, second=59)
    result = await db.execute(
        select(Task).where(
            Task.assigned_to == current_user.id,
            Task.due_date >= today_start,
            Task.due_date <= today_end,
            Task.is_deleted == 0,
        )
    )
    return result.scalars().all()


@router.get("/overdue", response_model=list[TaskOut])
async def overdue_tasks(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_level(2)),
):
    now = datetime.now(timezone.utc)
    result = await db.execute(
        select(Task).where(
            Task.due_date < now,
            Task.status != "completed",
            Task.is_deleted == 0,
        )
    )
    return result.scalars().all()


@router.post("", response_model=TaskOut, status_code=status.HTTP_201_CREATED)
async def create_task(
    payload: TaskCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_level(2)),
):
    task = Task(**payload.model_dump(), assigned_by=current_user.id)
    db.add(task)
    await db.flush()
    await db.refresh(task)
    return task


@router.put("/{task_id}", response_model=TaskOut)
async def update_task(
    task_id: str,
    payload: TaskUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    result = await db.execute(select(Task).where(Task.id == task_id, Task.is_deleted == 0))
    task = result.scalar_one_or_none()
    if not task:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Task not found")
    if task.assigned_to != current_user.id and current_user.hierarchy_level < 2:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied")
    for field, value in payload.model_dump(exclude_none=True).items():
        setattr(task, field, value)
    return task


@router.patch("/{task_id}/status", response_model=TaskOut)
async def update_task_status(
    task_id: str,
    payload: TaskStatusUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    result = await db.execute(select(Task).where(Task.id == task_id, Task.is_deleted == 0))
    task = result.scalar_one_or_none()
    if not task:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Task not found")
    if task.assigned_to != current_user.id and current_user.hierarchy_level < 2:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied")
    task.status = payload.status
    return task
