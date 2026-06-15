"""Pydantic schemas for Ticket and TicketNote (TICK-2)."""
from __future__ import annotations
from datetime import datetime
from typing import Optional, List
from pydantic import BaseModel, Field
from enum import Enum


# ── Enums (mirror Prisma schema.prisma) ────────────────────────────────────

class TicketStatusEnum(str, Enum):
    OPEN = "OPEN"
    IN_PROGRESS = "IN_PROGRESS"
    PENDING_CUSTOMER = "PENDING_CUSTOMER"
    RESOLVED = "RESOLVED"
    CLOSED = "CLOSED"
    REOPENED = "REOPENED"


class TicketPriorityEnum(str, Enum):
    LOW = "LOW"
    MEDIUM = "MEDIUM"
    HIGH = "HIGH"
    CRITICAL = "CRITICAL"


class TicketCategoryEnum(str, Enum):
    BUG = "BUG"
    FEATURE_REQUEST = "FEATURE_REQUEST"
    SUPPORT = "SUPPORT"
    BILLING = "BILLING"
    GENERAL = "GENERAL"
    ONBOARDING = "ONBOARDING"


class TicketChannelEnum(str, Enum):
    EMAIL = "EMAIL"
    PHONE = "PHONE"
    PORTAL = "PORTAL"
    CHAT = "CHAT"
    MANUAL = "MANUAL"


# ── Create / Update ───────────────────────────────────────────────────────────

class TicketCreate(BaseModel):
    subject: str = Field(..., min_length=1, max_length=255)
    description: Optional[str] = None
    status: Optional[TicketStatusEnum] = TicketStatusEnum.OPEN
    priority: Optional[TicketPriorityEnum] = TicketPriorityEnum.MEDIUM
    category: Optional[TicketCategoryEnum] = TicketCategoryEnum.SUPPORT
    channel: Optional[TicketChannelEnum] = TicketChannelEnum.EMAIL
    assigneeId: Optional[str] = None
    accountId: Optional[str] = None
    contactId: Optional[str] = None
    projectId: Optional[str] = None


class TicketUpdate(BaseModel):
    subject: Optional[str] = Field(None, min_length=1, max_length=255)
    description: Optional[str] = None
    status: Optional[TicketStatusEnum] = None
    priority: Optional[TicketPriorityEnum] = None
    category: Optional[TicketCategoryEnum] = None
    channel: Optional[TicketChannelEnum] = None
    assigneeId: Optional[str] = None
    accountId: Optional[str] = None
    contactId: Optional[str] = None
    projectId: Optional[str] = None
    resolvedAt: Optional[datetime] = None
    closedAt: Optional[datetime] = None


class TicketOut(BaseModel):
    id: str
    ticketNumber: str
    subject: str
    description: Optional[str]
    status: str
    priority: str
    category: str
    channel: str
    resolvedAt: Optional[datetime]
    closedAt: Optional[datetime]
    firstResponseAt: Optional[datetime]
    assigneeId: Optional[str]
    accountId: Optional[str]
    contactId: Optional[str]
    projectId: Optional[str]
    createdAt: datetime
    updatedAt: datetime

    model_config = {"from_attributes": True}


# ── Notes ─────────────────────────────────────────────────────────────────────

class TicketNoteCreate(BaseModel):
    body: str = Field(..., min_length=1)
    isInternal: Optional[bool] = False


class TicketNoteOut(BaseModel):
    id: str
    body: str
    isInternal: bool
    ticketId: str
    createdAt: datetime
    updatedAt: datetime

    model_config = {"from_attributes": True}


class TicketWithNotesOut(TicketOut):
    notes: List[TicketNoteOut] = []
