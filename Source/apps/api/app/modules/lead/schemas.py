"""Lead module Pydantic schemas (LEAD-2)."""
from __future__ import annotations

from decimal import Decimal
from enum import Enum
from typing import Optional, Any
from datetime import datetime

from pydantic import BaseModel, EmailStr, field_validator


# ── Enums ────────────────────────────────────────────────────────────────────

class LeadStatus(str, Enum):
    NEW = "NEW"
    CONTACTED = "CONTACTED"
    QUALIFIED = "QUALIFIED"
    MQL = "MQL"
    SQL = "SQL"
    CONVERTED = "CONVERTED"
    DISQUALIFIED = "DISQUALIFIED"
    NURTURING = "NURTURING"


class LeadSourceType(str, Enum):
    WEBSITE = "WEBSITE"
    REFERRAL = "REFERRAL"
    COLD_CALL = "COLD_CALL"
    EMAIL_CAMPAIGN = "EMAIL_CAMPAIGN"
    SOCIAL_MEDIA = "SOCIAL_MEDIA"
    TRADE_SHOW = "TRADE_SHOW"
    PARTNER = "PARTNER"
    INBOUND = "INBOUND"
    OTHER = "OTHER"


class QualificationStage(str, Enum):
    UNQUALIFIED = "UNQUALIFIED"
    MQL = "MQL"
    SQL = "SQL"
    BANT_QUALIFIED = "BANT_QUALIFIED"


# ── Request schemas ───────────────────────────────────────────────────────────

class LeadCreateRequest(BaseModel):
    first_name: str
    last_name: str
    email: EmailStr
    phone: Optional[str] = None
    company: Optional[str] = None
    job_title: Optional[str] = None
    source: LeadSourceType = LeadSourceType.OTHER
    status: LeadStatus = LeadStatus.NEW
    estimated_value: Optional[Decimal] = None
    notes: Optional[str] = None
    owner_id: Optional[str] = None
    team_id: Optional[str] = None
    # UTM fields
    utm_source: Optional[str] = None
    utm_medium: Optional[str] = None
    utm_campaign: Optional[str] = None
    utm_term: Optional[str] = None
    utm_content: Optional[str] = None
    # BANT qualification
    bant_budget: Optional[str] = None
    bant_authority: Optional[str] = None
    bant_need: Optional[str] = None
    bant_timeline: Optional[str] = None

    @field_validator("first_name", "last_name")
    @classmethod
    def not_empty(cls, v: str) -> str:
        if not v.strip():
            raise ValueError("Must not be empty")
        return v.strip()


class LeadUpdateRequest(BaseModel):
    first_name: Optional[str] = None
    last_name: Optional[str] = None
    email: Optional[EmailStr] = None
    phone: Optional[str] = None
    company: Optional[str] = None
    job_title: Optional[str] = None
    source: Optional[LeadSourceType] = None
    status: Optional[LeadStatus] = None
    estimated_value: Optional[Decimal] = None
    notes: Optional[str] = None
    owner_id: Optional[str] = None
    team_id: Optional[str] = None
    disqualified_reason: Optional[str] = None
    utm_source: Optional[str] = None
    utm_medium: Optional[str] = None
    utm_campaign: Optional[str] = None
    utm_term: Optional[str] = None
    utm_content: Optional[str] = None


class LeadCaptureRequest(BaseModel):
    """Multi-source capture endpoint (LEAD-4)."""
    first_name: str
    last_name: str
    email: EmailStr
    phone: Optional[str] = None
    company: Optional[str] = None
    job_title: Optional[str] = None
    source: LeadSourceType
    utm_source: Optional[str] = None
    utm_medium: Optional[str] = None
    utm_campaign: Optional[str] = None
    utm_term: Optional[str] = None
    utm_content: Optional[str] = None


class QualifyRequest(BaseModel):
    """Qualify a lead (LEAD-7)."""
    stage: QualificationStage
    bant_budget: Optional[str] = None
    bant_authority: Optional[str] = None
    bant_need: Optional[str] = None
    bant_timeline: Optional[str] = None
    notes: Optional[str] = None


class ConvertLeadRequest(BaseModel):
    """One-click conversion to Account+Contact+Opportunity (LEAD-9)."""
    account_name: Optional[str] = None      # defaults to lead.company
    opportunity_name: Optional[str] = None   # defaults to "Deal – <company>"
    estimated_value: Optional[Decimal] = None


class MergeLeadsRequest(BaseModel):
    """Merge duplicate leads (LEAD-5)."""
    primary_id: str
    duplicate_id: str


class LeadScoreRuleCreate(BaseModel):
    name: str
    field: str
    operator: str  # "equals", "contains", "gt", "lt"
    value: str
    points: int
    is_active: bool = True

    @field_validator("points")
    @classmethod
    def points_range(cls, v: int) -> int:
        if not (-100 <= v <= 100):
            raise ValueError("Points must be between -100 and 100")
        return v


class AssignmentRuleCreate(BaseModel):
    team_id: str
    strategy: str = "round_robin"  # "round_robin" | "territory"
    territory: Optional[str] = None


# ── Response schemas ──────────────────────────────────────────────────────────

class LeadResponse(BaseModel):
    id: str
    first_name: str
    last_name: str
    email: str
    phone: Optional[str] = None
    company: Optional[str] = None
    job_title: Optional[str] = None
    source: str
    status: str
    qualification_stage: str
    score: int
    estimated_value: Optional[Any] = None
    notes: Optional[str] = None
    owner_id: Optional[str] = None
    team_id: Optional[str] = None
    utm_source: Optional[str] = None
    utm_medium: Optional[str] = None
    utm_campaign: Optional[str] = None
    utm_term: Optional[str] = None
    utm_content: Optional[str] = None
    converted_at: Optional[datetime] = None
    disqualified_reason: Optional[str] = None
    created_at: datetime
    updated_at: datetime
    deleted_at: Optional[datetime] = None

    model_config = {"from_attributes": True}


class LeadListResponse(BaseModel):
    items: list[LeadResponse]
    total: int
    page: int
    page_size: int


class LeadScoreBreakdown(BaseModel):
    total: int
    rules: list[dict[str, Any]]


class DuplicateCheckResponse(BaseModel):
    duplicates: list[LeadResponse]
