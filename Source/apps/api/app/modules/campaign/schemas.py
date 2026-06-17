"""Campaign module — Pydantic schemas (CAMP-2)."""
from __future__ import annotations
from datetime import datetime
from decimal import Decimal
from typing import Any, Dict, List, Optional
from pydantic import BaseModel, Field


# ── Campaign ──────────────────────────────────────────────────────────────────

class CampaignCreate(BaseModel):
    name: str = Field(..., min_length=1, max_length=255)
    type: str = Field(default="EMAIL")
    status: str = Field(default="DRAFT")
    description: Optional[str] = None
    startDate: Optional[datetime] = None
    endDate: Optional[datetime] = None
    budget: Optional[Decimal] = Field(default=None, ge=0)


class CampaignUpdate(BaseModel):
    name: Optional[str] = Field(default=None, min_length=1, max_length=255)
    type: Optional[str] = None
    status: Optional[str] = None
    description: Optional[str] = None
    startDate: Optional[datetime] = None
    endDate: Optional[datetime] = None
    budget: Optional[Decimal] = Field(default=None, ge=0)


class CampaignOut(BaseModel):
    id: str
    name: str
    type: str
    status: str
    description: Optional[str]
    startDate: Optional[datetime]
    endDate: Optional[datetime]
    budget: Optional[Decimal]
    createdAt: datetime
    updatedAt: datetime

    model_config = {"from_attributes": True}


class CampaignWithMetricsOut(CampaignOut):
    metrics: List["CampaignMetricOut"] = []
    segments: List["AudienceSegmentOut"] = []
    events: List["EventOut"] = []


# ── AudienceSegment ───────────────────────────────────────────────────────────

class AudienceSegmentCreate(BaseModel):
    name: str = Field(..., min_length=1, max_length=255)
    criteria: Dict[str, Any] = Field(default_factory=dict)
    memberCount: int = Field(default=0, ge=0)


class AudienceSegmentUpdate(BaseModel):
    name: Optional[str] = Field(default=None, min_length=1, max_length=255)
    criteria: Optional[Dict[str, Any]] = None
    memberCount: Optional[int] = Field(default=None, ge=0)


class AudienceSegmentOut(BaseModel):
    id: str
    name: str
    criteria: Any
    memberCount: int
    campaignId: str
    createdAt: datetime
    updatedAt: datetime

    model_config = {"from_attributes": True}


# ── CampaignMetric ────────────────────────────────────────────────────────────

class CampaignMetricCreate(BaseModel):
    campaignId: str
    date: Optional[datetime] = None
    sent: int = Field(default=0, ge=0)
    delivered: int = Field(default=0, ge=0)
    opened: int = Field(default=0, ge=0)
    clicked: int = Field(default=0, ge=0)
    bounced: int = Field(default=0, ge=0)
    unsubscribed: int = Field(default=0, ge=0)
    conversions: int = Field(default=0, ge=0)
    revenue: Decimal = Field(default=Decimal("0"), ge=0)


class CampaignMetricOut(BaseModel):
    id: str
    campaignId: str
    date: datetime
    sent: int
    delivered: int
    opened: int
    clicked: int
    bounced: int
    unsubscribed: int
    conversions: int
    revenue: Decimal
    openRate: float = 0.0
    clickRate: float = 0.0
    conversionRate: float = 0.0
    createdAt: datetime
    updatedAt: datetime

    model_config = {"from_attributes": True}


# ── Event ─────────────────────────────────────────────────────────────────────

class EventCreate(BaseModel):
    name: str = Field(..., min_length=1, max_length=255)
    description: Optional[str] = None
    startDate: datetime
    endDate: Optional[datetime] = None
    location: Optional[str] = None
    isVirtual: bool = False
    maxAttendees: Optional[int] = Field(default=None, ge=1)
    campaignId: Optional[str] = None


class EventUpdate(BaseModel):
    name: Optional[str] = Field(default=None, min_length=1, max_length=255)
    description: Optional[str] = None
    startDate: Optional[datetime] = None
    endDate: Optional[datetime] = None
    location: Optional[str] = None
    isVirtual: Optional[bool] = None
    maxAttendees: Optional[int] = Field(default=None, ge=1)


class EventOut(BaseModel):
    id: str
    name: str
    description: Optional[str]
    startDate: datetime
    endDate: Optional[datetime]
    location: Optional[str]
    isVirtual: bool
    maxAttendees: Optional[int]
    campaignId: Optional[str]
    createdAt: datetime
    updatedAt: datetime

    model_config = {"from_attributes": True}


# ── DripStep ──────────────────────────────────────────────────────────────────

class DripStepCreate(BaseModel):
    stepOrder: int = Field(..., ge=1)
    delayDays: int = Field(default=0, ge=0)
    subject: str = Field(..., min_length=1)
    body: str = Field(..., min_length=1)
    triggerCondition: Optional[str] = None  # e.g. "opened", "clicked", None=always


class DripStepOut(BaseModel):
    id: str
    campaignId: str
    stepOrder: int
    delayDays: int
    subject: str
    body: str
    triggerCondition: Optional[str]
    createdAt: datetime
    updatedAt: datetime

    model_config = {"from_attributes": True}


# ── ROI / Attribution ─────────────────────────────────────────────────────────

class AttributionCreate(BaseModel):
    campaignId: str
    leadId: Optional[str] = None
    opportunityId: Optional[str] = None
    accountId: Optional[str] = None


class AttributionOut(BaseModel):
    id: str
    campaignId: str
    leadId: Optional[str]
    opportunityId: Optional[str]
    accountId: Optional[str]
    createdAt: datetime

    model_config = {"from_attributes": True}


class ROIOut(BaseModel):
    campaignId: str
    campaignName: str
    budget: Decimal
    revenue: Decimal
    leads: int
    opportunities: int
    roi: float  # (revenue - budget) / budget * 100

    model_config = {"from_attributes": True}
