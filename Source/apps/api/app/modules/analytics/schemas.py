"""Pydantic schemas for Analytics & Reporting (ANLY-2, ANLY-3, ANLY-4, ANLY-5, ANLY-6)."""
from __future__ import annotations
from typing import Any, Dict, List, Optional
from enum import Enum
from pydantic import BaseModel, Field


# ── Enums ────────────────────────────────────────────────────────────────────

class ReportFormat(str, Enum):
    CSV = "csv"
    EXCEL = "excel"
    PDF = "pdf"


class ScheduleFrequency(str, Enum):
    DAILY = "daily"
    WEEKLY = "weekly"
    MONTHLY = "monthly"


class AggFunc(str, Enum):
    COUNT = "count"
    SUM = "sum"
    AVG = "avg"
    MIN = "min"
    MAX = "max"


# ── Dashboard schemas ────────────────────────────────────────────────────────

class DashboardWidget(BaseModel):
    id: str
    title: str
    type: str  # kpi | chart | list
    data: Any


class DashboardOut(BaseModel):
    role: str
    widgets: List[DashboardWidget]


# ── Report filter / definition ────────────────────────────────────────────────

class ReportFilter(BaseModel):
    field: str
    operator: str  # eq | ne | gt | lt | gte | lte | in | contains
    value: Any


class ReportGroupBy(BaseModel):
    field: str


class ReportMetric(BaseModel):
    field: str
    func: AggFunc


class ReportDefinition(BaseModel):
    entity: str = Field(..., description="Entity to query: lead | deal | invoice | ticket | ...")
    fields: List[str] = Field(..., min_length=1, max_length=20)
    filters: List[ReportFilter] = Field(default_factory=list)
    group_by: List[str] = Field(default_factory=list)
    metrics: List[ReportMetric] = Field(default_factory=list)
    limit: int = Field(default=1000, ge=1, le=10000)


class ReportRunRequest(BaseModel):
    definition: ReportDefinition


class ReportRow(BaseModel):
    data: Dict[str, Any]


class ReportResult(BaseModel):
    columns: List[str]
    rows: List[Dict[str, Any]]
    total: int


# ── Scheduled report ─────────────────────────────────────────────────────────

class ScheduledReportCreate(BaseModel):
    report_name: str = Field(..., min_length=1, max_length=100)
    definition: ReportDefinition
    frequency: ScheduleFrequency
    recipients: List[str] = Field(..., min_length=1)


class ScheduledReportOut(BaseModel):
    id: str
    report_name: str
    frequency: ScheduleFrequency
    recipients: List[str]
    next_run: Optional[str]
    created_by: str


# ── Pre-built report responses ────────────────────────────────────────────────

class PipelineSummaryOut(BaseModel):
    total_deals: int
    total_value: float
    by_stage: List[Dict[str, Any]]


class LeadFunnelOut(BaseModel):
    stages: List[Dict[str, Any]]
    conversion_rate: float


class RevenueForecastOut(BaseModel):
    periods: List[Dict[str, Any]]
    total_weighted: float


class RepPerformanceOut(BaseModel):
    reps: List[Dict[str, Any]]


class AccountHealthOut(BaseModel):
    accounts: List[Dict[str, Any]]
    avg_health_score: float


class SlaComplianceReportOut(BaseModel):
    total_tickets: int
    compliant: int
    breached: int
    compliance_rate: float
    by_priority: List[Dict[str, Any]]


class TicketVolumeOut(BaseModel):
    total: int
    by_status: List[Dict[str, Any]]
    by_category: List[Dict[str, Any]]


class CampaignRoiOut(BaseModel):
    campaigns: List[Dict[str, Any]]


class ContractRenewalOut(BaseModel):
    renewing_soon: List[Dict[str, Any]]
    total_value: float


class InvoiceAgingOut(BaseModel):
    buckets: List[Dict[str, Any]]
    total_overdue: float
