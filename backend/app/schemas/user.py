from pydantic import BaseModel, EmailStr
from datetime import datetime
from typing import Optional


class RoleOut(BaseModel):
    id: str
    name: str
    hierarchy_level: int
    permissions: dict

    model_config = {"from_attributes": True}


class UserBase(BaseModel):
    email: EmailStr
    full_name: str
    phone: Optional[str] = None
    role_id: str
    hierarchy_level: int
    manager_id: Optional[str] = None


class UserCreate(UserBase):
    password: str


class UserUpdate(BaseModel):
    full_name: Optional[str] = None
    phone: Optional[str] = None
    avatar_url: Optional[str] = None
    manager_id: Optional[str] = None


class UserOut(BaseModel):
    id: str
    email: str
    full_name: str
    phone: Optional[str]
    avatar_url: Optional[str]
    role_id: str
    hierarchy_level: int
    manager_id: Optional[str]
    status: str
    created_at: datetime
    role: Optional[RoleOut] = None

    model_config = {"from_attributes": True}


class UserStatusUpdate(BaseModel):
    status: str


class RoleCreate(BaseModel):
    name: str
    hierarchy_level: int
    permissions: dict = {}


class RoleUpdate(BaseModel):
    permissions: dict
