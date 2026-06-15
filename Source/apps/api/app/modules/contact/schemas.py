"""Contact module Pydantic schemas (CONT-2)."""
from __future__ import annotations

from enum import Enum
from typing import Optional, Any
from datetime import datetime

from pydantic import BaseModel, EmailStr, field_validator


# ── Enums ─────────────────────────────────────────────────────────────────────

class ContactRoleTag(str, Enum):
    DECISION_MAKER = "Decision Maker"
    INFLUENCER = "Influencer"
    END_USER = "End User"
    TECHNICAL_POC = "Technical POC"
    CHAMPION = "Champion"
    BLOCKER = "Blocker"


class InteractionType(str, Enum):
    CALL = "CALL"
    EMAIL = "EMAIL"
    MEETING = "MEETING"
    NOTE = "NOTE"
    DEMO = "DEMO"
    VISIT = "VISIT"
    LINKEDIN = "LINKEDIN"
    OTHER = "OTHER"


# ── Contact request schemas ────────────────────────────────────────────────────

class ContactCreateRequest(BaseModel):
    first_name: str
    last_name: str
    email: EmailStr
    phone: Optional[str] = None
    mobile: Optional[str] = None
    job_title: Optional[str] = None
    department: Optional[str] = None
    linkedin_url: Optional[str] = None
    notes: Optional[str] = None

    @field_validator("first_name", "last_name")
    @classmethod
    def not_empty(cls, v: str) -> str:
        if not v.strip():
            raise ValueError("Must not be empty")
        return v.strip()


class ContactUpdateRequest(BaseModel):
    first_name: Optional[str] = None
    last_name: Optional[str] = None
    email: Optional[EmailStr] = None
    phone: Optional[str] = None
    mobile: Optional[str] = None
    job_title: Optional[str] = None
    department: Optional[str] = None
    linkedin_url: Optional[str] = None
    notes: Optional[str] = None
    is_active: Optional[bool] = None


# ── Account association ────────────────────────────────────────────────────────

class AttachAccountRequest(BaseModel):
    account_id: str
    role: Optional[str] = None
    is_primary: bool = False


class UpdateAccountAssociationRequest(BaseModel):
    role: Optional[str] = None
    is_primary: bool = False


# ── Role tag schemas ───────────────────────────────────────────────────────────

class AddRoleTagRequest(BaseModel):
    role: ContactRoleTag


# ── Interaction schemas ────────────────────────────────────────────────────────

class InteractionCreateRequest(BaseModel):
    type: InteractionType
    subject: str
    body: Optional[str] = None
    occurred_at: Optional[datetime] = None

    @field_validator("subject")
    @classmethod
    def subject_not_empty(cls, v: str) -> str:
        if not v.strip():
            raise ValueError("Subject must not be empty")
        return v.strip()


# ── Response schemas ───────────────────────────────────────────────────────────

class AccountAssociationResponse(BaseModel):
    id: str
    account_id: str
    account_name: Optional[str] = None
    role: Optional[str] = None
    is_primary: bool
    created_at: str

    model_config = {"from_attributes": True}


class RoleTagResponse(BaseModel):
    id: str
    role: str
    created_at: str

    model_config = {"from_attributes": True}


class InteractionResponse(BaseModel):
    id: str
    type: str
    subject: str
    body: Optional[str] = None
    occurred_at: str
    created_at: str
    contact_id: str

    model_config = {"from_attributes": True}


class ContactResponse(BaseModel):
    id: str
    first_name: str
    last_name: str
    email: str
    phone: Optional[str] = None
    mobile: Optional[str] = None
    job_title: Optional[str] = None
    department: Optional[str] = None
    linkedin_url: Optional[str] = None
    notes: Optional[str] = None
    is_active: bool
    created_at: str
    updated_at: str
    deleted_at: Optional[str] = None
    accounts: list[dict[str, Any]] = []
    roles: list[dict[str, Any]] = []
    interactions: list[dict[str, Any]] = []

    model_config = {"from_attributes": True}


class ContactListResponse(BaseModel):
    items: list[ContactResponse]
    total: int
    page: int
    page_size: int
