"""Pipeline Pydantic schemas (PIPE-2)."""
from __future__ import annotations
from datetime import datetime
from decimal import Decimal
from typing import List, Optional
from pydantic import BaseModel, Field


# ─── Pipeline & Stage ────────────────────────────────────────────────────────

class StageCreate(BaseModel):
    name: str = Field(..., min_length=1, max_length=100)
    order: int = Field(..., ge=0)
    probability: Decimal = Field(Decimal("0"), ge=0, le=100)
    color: Optional[str] = None
    is_active: bool = True


class StageUpdate(BaseModel):
    name: Optional[str] = Field(None, min_length=1, max_length=100)
    order: Optional[int] = Field(None, ge=0)
    probability: Optional[Decimal] = Field(None, ge=0, le=100)
    color: Optional[str] = None
    is_active: Optional[bool] = None


class StageResponse(BaseModel):
    id: str
    name: str
    order: int
    probability: Decimal
    color: Optional[str]
    is_active: bool
    pipeline_id: str
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True


class PipelineCreate(BaseModel):
    name: str = Field(..., min_length=1, max_length=150)
    description: Optional[str] = None
    is_default: bool = False
    is_active: bool = True
    stages: Optional[List[StageCreate]] = None


class PipelineUpdate(BaseModel):
    name: Optional[str] = Field(None, min_length=1, max_length=150)
    description: Optional[str] = None
    is_default: Optional[bool] = None
    is_active: Optional[bool] = None


class PipelineResponse(BaseModel):
    id: str
    name: str
    description: Optional[str]
    is_default: bool
    is_active: bool
    created_at: datetime
    updated_at: datetime
    stages: Optional[List[StageResponse]] = None

    class Config:
        from_attributes = True


# ─── Opportunity ─────────────────────────────────────────────────────────────

class OpportunityCreate(BaseModel):
    title: str = Field(..., min_length=1, max_length=200)
    value: Decimal = Field(Decimal("0"), ge=0)
    currency: str = "INR"
    probability: Decimal = Field(Decimal("0"), ge=0, le=100)
    close_date: Optional[datetime] = None
    service_type: Optional[str] = None
    description: Optional[str] = None
    pipeline_id: Optional[str] = None
    stage_id: Optional[str] = None
    account_id: Optional[str] = None
    contact_id: Optional[str] = None


class OpportunityUpdate(BaseModel):
    title: Optional[str] = Field(None, min_length=1, max_length=200)
    value: Optional[Decimal] = Field(None, ge=0)
    currency: Optional[str] = None
    probability: Optional[Decimal] = Field(None, ge=0, le=100)
    close_date: Optional[datetime] = None
    service_type: Optional[str] = None
    status: Optional[str] = None
    description: Optional[str] = None
    lost_reason: Optional[str] = None
    pipeline_id: Optional[str] = None
    stage_id: Optional[str] = None
    account_id: Optional[str] = None
    contact_id: Optional[str] = None


class StageMoveRequest(BaseModel):
    stage_id: str


class ColorMeta(BaseModel):
    value_bucket: str       # "low" | "medium" | "high"
    age_bucket: str         # "fresh" | "aging" | "stale"
    priority_color: str     # CSS color hint: green / yellow / orange / red


class StageHistoryResponse(BaseModel):
    id: str
    opportunity_id: str
    stage_id: str
    from_stage_id: Optional[str]
    entered_at: datetime
    exited_at: Optional[datetime]

    class Config:
        from_attributes = True


class OpportunityResponse(BaseModel):
    id: str
    title: str
    value: Decimal
    currency: str
    probability: Decimal
    close_date: Optional[datetime]
    service_type: Optional[str]
    status: str
    description: Optional[str]
    lost_reason: Optional[str]
    pipeline_id: Optional[str]
    stage_id: Optional[str]
    account_id: Optional[str]
    contact_id: Optional[str]
    created_at: datetime
    updated_at: datetime
    # Derived
    color_meta: Optional[ColorMeta] = None
    stage_history: Optional[List[StageHistoryResponse]] = None

    class Config:
        from_attributes = True


# ─── Forecast ────────────────────────────────────────────────────────────────

class ForecastPeriod(BaseModel):
    period: str           # "2025-Q1" or "2025-01"
    weighted_value: Decimal
    deal_count: int


class ForecastResponse(BaseModel):
    periods: List[ForecastPeriod]
    total_weighted: Decimal


# ─── Product ─────────────────────────────────────────────────────────────────

class ProductCreate(BaseModel):
    name: str = Field(..., min_length=1, max_length=200)
    code: Optional[str] = None
    description: Optional[str] = None
    unit_price: Decimal = Field(..., ge=0)
    currency: str = "INR"
    is_active: bool = True


class ProductUpdate(BaseModel):
    name: Optional[str] = None
    code: Optional[str] = None
    description: Optional[str] = None
    unit_price: Optional[Decimal] = Field(None, ge=0)
    currency: Optional[str] = None
    is_active: Optional[bool] = None


class ProductResponse(BaseModel):
    id: str
    name: str
    code: Optional[str]
    description: Optional[str]
    unit_price: Decimal
    currency: str
    is_active: bool
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True


# ─── Quote & Proposal ────────────────────────────────────────────────────────

class QuoteLineItemCreate(BaseModel):
    description: str = Field(..., min_length=1)
    quantity: Decimal = Field(Decimal("1"), gt=0)
    unit_price: Decimal = Field(..., ge=0)
    discount: Decimal = Field(Decimal("0"), ge=0, le=100)
    gst_rate: Decimal = Field(Decimal("18"), ge=0, le=100)
    product_id: Optional[str] = None


class QuoteCreate(BaseModel):
    opportunity_id: str
    proposal_id: Optional[str] = None
    valid_until: Optional[datetime] = None
    notes: Optional[str] = None
    currency: str = "INR"
    line_items: List[QuoteLineItemCreate] = []


class QuoteLineItemResponse(BaseModel):
    id: str
    description: str
    quantity: Decimal
    unit_price: Decimal
    discount: Decimal
    gst_rate: Decimal
    total_price: Decimal
    product_id: Optional[str]

    class Config:
        from_attributes = True


class QuoteResponse(BaseModel):
    id: str
    quote_number: str
    opportunity_id: str
    proposal_id: Optional[str]
    subtotal: Decimal
    gst_amount: Decimal
    total: Decimal
    currency: str
    status: str
    valid_until: Optional[datetime]
    notes: Optional[str]
    created_at: datetime
    updated_at: datetime
    line_items: Optional[List[QuoteLineItemResponse]] = None

    class Config:
        from_attributes = True


class ProposalCreate(BaseModel):
    opportunity_id: str
    title: str = Field(..., min_length=1, max_length=200)
    content: Optional[dict] = None
    expires_at: Optional[datetime] = None


class ProposalUpdate(BaseModel):
    title: Optional[str] = None
    content: Optional[dict] = None
    status: Optional[str] = None
    expires_at: Optional[datetime] = None


APPROVAL_THRESHOLD = Decimal("500000")  # 5 Lakhs — approval required above this


class ProposalResponse(BaseModel):
    id: str
    opportunity_id: str
    title: str
    version: int
    content: Optional[dict]
    status: str
    sent_at: Optional[datetime]
    expires_at: Optional[datetime]
    created_at: datetime
    updated_at: datetime
    requires_approval: bool = False
    quotes: Optional[List[QuoteResponse]] = None

    class Config:
        from_attributes = True
