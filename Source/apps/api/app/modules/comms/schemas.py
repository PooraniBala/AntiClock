"""Pydantic schemas for Communications module (COMM-2)."""
from __future__ import annotations
from datetime import datetime
from typing import Optional, List, Any, Dict
from pydantic import BaseModel, Field
from enum import Enum


# ── Enums ──────────────────────────────────────────────────────────────────────

class NotificationTypeEnum(str, Enum):
    MENTION = "MENTION"
    TASK_ASSIGNED = "TASK_ASSIGNED"
    TICKET_UPDATED = "TICKET_UPDATED"
    DEAL_STAGE_CHANGED = "DEAL_STAGE_CHANGED"
    SLA_BREACH = "SLA_BREACH"
    CONTRACT_EXPIRING = "CONTRACT_EXPIRING"
    INVOICE_OVERDUE = "INVOICE_OVERDUE"
    GENERAL = "GENERAL"


# ── Notification schemas ────────────────────────────────────────────────────────

class NotificationCreate(BaseModel):
    userId: str
    type: NotificationTypeEnum = NotificationTypeEnum.GENERAL
    title: str = Field(..., min_length=1, max_length=255)
    body: Optional[str] = None
    entityType: Optional[str] = None
    entityId: Optional[str] = None


class NotificationOut(BaseModel):
    id: str
    userId: str
    type: str
    title: str
    body: Optional[str] = None
    isRead: bool
    readAt: Optional[datetime] = None
    entityType: Optional[str] = None
    entityId: Optional[str] = None
    createdAt: datetime

    model_config = {"from_attributes": True}


# ── Mention schemas ─────────────────────────────────────────────────────────────

class MentionCreate(BaseModel):
    entityType: str = Field(..., min_length=1)
    entityId: str
    mentionedUserId: str


class MentionOut(BaseModel):
    id: str
    entityType: str
    entityId: str
    mentionedUserId: str
    createdAt: datetime

    model_config = {"from_attributes": True}


# ── Comment schemas ─────────────────────────────────────────────────────────────

class CommentCreate(BaseModel):
    body: str = Field(..., min_length=1)
    entityType: str = Field(..., min_length=1)
    entityId: str
    parentId: Optional[str] = None  # for threading (stored in body prefix if needed)


class CommentUpdate(BaseModel):
    body: Optional[str] = Field(None, min_length=1)


class CommentOut(BaseModel):
    id: str
    body: str
    entityType: str
    entityId: str
    authorId: Optional[str] = None
    createdAt: datetime
    updatedAt: datetime
    deletedAt: Optional[datetime] = None

    model_config = {"from_attributes": True}


# ── Email Template schemas ──────────────────────────────────────────────────────

class EmailTemplateCreate(BaseModel):
    name: str = Field(..., min_length=1, max_length=255)
    subject: str = Field(..., min_length=1, max_length=255)
    body: str = Field(..., min_length=1)
    variables: Optional[Dict[str, Any]] = None
    isActive: Optional[bool] = True


class EmailTemplateUpdate(BaseModel):
    name: Optional[str] = Field(None, min_length=1, max_length=255)
    subject: Optional[str] = Field(None, min_length=1)
    body: Optional[str] = Field(None, min_length=1)
    variables: Optional[Dict[str, Any]] = None
    isActive: Optional[bool] = None


class EmailTemplateOut(BaseModel):
    id: str
    name: str
    subject: str
    body: str
    variables: Optional[Dict[str, Any]] = None
    isActive: bool
    createdAt: datetime
    updatedAt: datetime

    model_config = {"from_attributes": True}


class EmailTemplatePreviewRequest(BaseModel):
    variables: Dict[str, str] = Field(default_factory=dict)


class EmailTemplatePreviewOut(BaseModel):
    subject: str
    body: str


# ── Communication Log schemas ───────────────────────────────────────────────────

class CommLogEntry(BaseModel):
    id: str
    type: str   # "email", "call", "meeting", "chat"
    subject: Optional[str] = None
    description: Optional[str] = None
    occurredAt: Optional[datetime] = None
    createdAt: datetime


class CommLogOut(BaseModel):
    contactId: Optional[str] = None
    accountId: Optional[str] = None
    entries: List[CommLogEntry]
    total: int
