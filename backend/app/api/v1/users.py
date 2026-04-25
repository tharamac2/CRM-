from fastapi import APIRouter, Depends, HTTPException, status, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func
from sqlalchemy.orm import selectinload
from app.core.database import get_db
from app.core.security import hash_password
from app.models.user import User
from app.models.role import Role
from app.schemas.user import UserCreate, UserUpdate, UserOut, UserStatusUpdate, RoleCreate, RoleUpdate, RoleOut
from app.api.deps import get_current_user, require_level

router = APIRouter(prefix="/users", tags=["users"])


def _user_query():
    """Base query that always eagerly loads the role relationship."""
    return select(User).options(selectinload(User.role))


@router.get("", response_model=list[UserOut])
async def list_users(
    page: int = Query(1, ge=1),
    limit: int = Query(20, ge=1, le=100),
    hierarchy_level: int | None = None,
    status: str | None = None,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_level(2)),
):
    q = _user_query().where(User.is_deleted == 0)

    # L2 can only see their own team (direct reports + themselves)
    if current_user.hierarchy_level == 2:
        subordinates_result = await db.execute(
            select(User.id).where(User.manager_id == current_user.id)
        )
        sub_ids = [r[0] for r in subordinates_result.all()] + [current_user.id]
        q = q.where(User.id.in_(sub_ids))

    if hierarchy_level:
        q = q.where(User.hierarchy_level == hierarchy_level)
    if status:
        q = q.where(User.status == status)
    q = q.offset((page - 1) * limit).limit(limit)
    result = await db.execute(q)
    return result.scalars().all()


@router.get("/{user_id}", response_model=UserOut)
async def get_user(
    user_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if current_user.id != user_id and current_user.hierarchy_level < 3:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied")
    result = await db.execute(_user_query().where(User.id == user_id, User.is_deleted == 0))
    user = result.scalar_one_or_none()
    if not user:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")
    return user


@router.post("", response_model=UserOut, status_code=status.HTTP_201_CREATED)
async def create_user(
    payload: UserCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_level(3)),
):
    existing = await db.execute(select(User).where(User.email == payload.email))
    if existing.scalar_one_or_none():
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Email already registered")

    user = User(
        email=payload.email,
        password_hash=hash_password(payload.password),
        full_name=payload.full_name,
        phone=payload.phone,
        role_id=payload.role_id,
        hierarchy_level=payload.hierarchy_level,
        manager_id=payload.manager_id,
    )
    db.add(user)
    await db.flush()

    # Re-fetch with role loaded so the response serialises correctly
    result = await db.execute(_user_query().where(User.id == user.id))
    return result.scalar_one()


@router.put("/{user_id}", response_model=UserOut)
async def update_user(
    user_id: str,
    payload: UserUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if current_user.id != user_id and current_user.hierarchy_level < 3:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied")
    result = await db.execute(_user_query().where(User.id == user_id, User.is_deleted == 0))
    user = result.scalar_one_or_none()
    if not user:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")
    for field, value in payload.model_dump(exclude_none=True).items():
        setattr(user, field, value)
    return user


@router.patch("/{user_id}/status")
async def update_status(
    user_id: str,
    payload: UserStatusUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_level(4)),
):
    result = await db.execute(select(User).where(User.id == user_id, User.is_deleted == 0))
    user = result.scalar_one_or_none()
    if not user:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")
    user.status = payload.status
    return {"id": user.id, "status": user.status}


@router.get("/{user_id}/team", response_model=list[UserOut])
async def get_team(
    user_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_level(2)),
):
    result = await db.execute(
        _user_query().where(User.manager_id == user_id, User.is_deleted == 0)
    )
    return result.scalars().all()


# ── Role endpoints ──────────────────────────────────────────────────────────
roles_router = APIRouter(prefix="/roles", tags=["roles"])


@roles_router.get("", response_model=list[RoleOut])
async def list_roles(db: AsyncSession = Depends(get_db), _: User = Depends(require_level(3))):
    result = await db.execute(select(Role))
    return result.scalars().all()


@roles_router.post("", response_model=RoleOut, status_code=status.HTTP_201_CREATED)
async def create_role(
    payload: RoleCreate,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(require_level(4)),
):
    role = Role(**payload.model_dump())
    db.add(role)
    await db.flush()
    await db.refresh(role)
    return role


@roles_router.put("/{role_id}", response_model=RoleOut)
async def update_role(
    role_id: str,
    payload: RoleUpdate,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(require_level(4)),
):
    result = await db.execute(select(Role).where(Role.id == role_id))
    role = result.scalar_one_or_none()
    if not role:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Role not found")
    role.permissions = payload.permissions
    return role
