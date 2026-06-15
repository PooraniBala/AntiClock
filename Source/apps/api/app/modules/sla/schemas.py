"""SLA Management — Pydantic schemas (SLA-2)."""
from __future__ import annotations

from datetime import datetime
from typing import Optional, List
from pydantic import BaseModel, ConfigDict, Field


# ── SLA Policy schemas ────────────────────────────────────────────────────────

class SLAPolicyCreate(BaseModel):
    name: str = Field(..., min_length=1, max_length=200)
    priority: str = Field(..., description="TicketPriority enum: LOW, MEDIUM, HIGH, CRITICAL, URGENT")
    accountTier: Optional[str] = Field(None, description="AccountTier enum or null for all tiers")
    firstResponseHours: int = Field(..., ge=0, description="Hours for first response SLA")
    resolutionHours: int = Field(..., ge=0, description="Hours for resolution SLA")
    businessHoursOnly: bool = Field(True)
    isActive: bool = Field(True)


class SLAPolicyUpdate(BaseModel):
    name: Optional[str] = Field(None, min_length=1, max_length=200)
    firstResponseHours: Optional[int] = Field(None, ge=0)
    resolutionHours: Optional[int] = Field(None, ge=0)
    businessHoursOnly: Optional[bool] = None
    isActive: Optional[bool] = None


class SLAPolicyOut(BaseModel):
    id: str
    name: str
    priority: str
    accountTier: Optional[str]
    firstResponseHours: int
    resolutionHours: int
    businessHoursOnly: bool
    isActive: bool
    createdAt: datetime
    updatedAt: datetime

    model_config = ConfigDict(from_attributes=True)


# ── SLA Tracker schemas ───────────────────────────────────────────────────────

class SLATrackerOut(BaseModel):
    id: str
    ticketId: str
    slaPolicyId: Optional[str]
    firstResponseDue: Optional[datetime]
    resolutionDue: Optional[datetime]
    firstResponseMet: Optional[bool]
    resolutionMet: Optional[bool]
    status: str
    breachedAt: Optional[datetime]
    createdAt: datetime
    updatedAt: datetime

    model_config = ConfigDict(from_attributes=True)


class SLATrackerUpdate(BaseModel):
    firstResponseMet: Optional[bool] = None
    resolutionMet: Optional[bool] = None
    status: Optional[str] = None


# ── Compliance report schemas ─────────────────────────────────────────────────

class SLAComplianceEntry(BaseModel):
    priority: str
    accountTier: Optional[str]
    total: int
    met: int
    breached: int
    pending: int
    complianceRate: float


class SLAComplianceReport(BaseModel):
    entries: List[SLAComplianceEntry]
    totalTickets: int
    totalMet: int
    totalBreached: int
    overallComplianceRate: float


# ── Escalation event schema ───────────────────────────────────────────────────

class EscalationEvent(BaseModel):
    trackerId: str
    ticketId: str
    reason: str
    escalatedAt: datetime
