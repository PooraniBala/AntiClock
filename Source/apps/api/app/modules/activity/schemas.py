"""Pydantic schemas for Activity, Task, Reminder (ACTV-2)."""
from __future__ import annotations
from datetime import datetime
from typing import Optional, List
from pydantic import BaseModel, Field
from enum import Enum


# ── Enums (mirror Prisma enums) ──────────────────────────────────────────────

class ActivityTypeEnum(str, Enum):
    CALL = "CALL"
    EMAIL = "EMAIL"
    MEETING = "MEETING"
    DEMO = "DEMO"
    FOLLOW_UP = "FOLLOW_UP"
    NOTE = "NOTE"
    TASK = "TASK"
    OTHER = "OTHER"


class TaskStatusEnum(str, Enum):
    TODO = "TODO"
    IN_PROGRESS = "IN_PROGRESS"
    DONE = "DONE"
    CANCELLED = "CANCELLED"


class TaskPriorityEnum(str, Enum):
    LOW = "LOW"
    MEDIUM = "MEDIUM"
    HIGH = "HIGH"
    URGENT = "URGENT"


# ── Activity schemas ──────────────────────────────────────────────────────────

class ActivityCreate(BaseModel):
    type: ActivityTypeEnum
    subject: str = Field(..., min_length=1, max_length=255)
    body: Optional[str] = None
    occurredAt: Optional[datetime] = None
    durationMins: Optional[int] = Field(None, ge=0)
    relatedToType: Optional[str] = Field(None, max_length=50)
    relatedToId: Optional[str] = None
    leadId: Optional[str] = None
    dealId: Optional[str] = None


class ActivityUpdate(BaseModel):
    type: Optional[ActivityTypeEnum] = None
    subject: Optional[str] = Field(None, min_length=1, max_length=255)
    body: Optional[str] = None
    occurredAt: Optional[datetime] = None
    durationMins: Optional[int] = Field(None, ge=0)
    relatedToType: Optional[str] = None
    relatedToId: Optional[str] = None
    leadId: Optional[str] = None
    dealId: Optional[str] = None


class ActivityOut(BaseModel):
    id: str
    type: str
    subject: str
    body: Optional[str]
    occurredAt: datetime
    durationMins: Optional[int]
    relatedToType: Optional[str]
    relatedToId: Optional[str]
    createdById: Optional[str]
    leadId: Optional[str]
    dealId: Optional[str]
    createdAt: datetime
    updatedAt: datetime

    model_config = {"from_attributes": True}


# ── Reminder schemas ──────────────────────────────────────────────────────────

class ReminderCreate(BaseModel):
    remindAt: datetime
    message: Optional[str] = None


class ReminderOut(BaseModel):
    id: str
    remindAt: datetime
    sent: bool
    message: Optional[str]
    taskId: str
    createdAt: datetime

    model_config = {"from_attributes": True}


# ── Task schemas ──────────────────────────────────────────────────────────────

class TaskCreate(BaseModel):
    title: str = Field(..., min_length=1, max_length=255)
    description: Optional[str] = None
    status: Optional[TaskStatusEnum] = TaskStatusEnum.TODO
    priority: Optional[TaskPriorityEnum] = TaskPriorityEnum.MEDIUM
    dueDate: Optional[datetime] = None
    assigneeId: Optional[str] = None
    relatedToType: Optional[str] = Field(None, max_length=50)
    relatedToId: Optional[str] = None
    reminders: Optional[List[ReminderCreate]] = None


class TaskUpdate(BaseModel):
    title: Optional[str] = Field(None, min_length=1, max_length=255)
    description: Optional[str] = None
    status: Optional[TaskStatusEnum] = None
    priority: Optional[TaskPriorityEnum] = None
    dueDate: Optional[datetime] = None
    assigneeId: Optional[str] = None
    relatedToType: Optional[str] = None
    relatedToId: Optional[str] = None
    completedAt: Optional[datetime] = None


class TaskOut(BaseModel):
    id: str
    title: str
    description: Optional[str]
    status: str
    priority: str
    dueDate: Optional[datetime]
    completedAt: Optional[datetime]
    relatedToType: Optional[str]
    relatedToId: Optional[str]
    assigneeId: Optional[str]
    createdAt: datetime
    updatedAt: datetime
    reminders: List[ReminderOut] = []

    model_config = {"from_attributes": True}


# ── Calendar event (aggregated) ───────────────────────────────────────────────

class CalendarEventOut(BaseModel):
    id: str
    kind: str  # "activity" | "task"
    title: str
    start: datetime
    end: Optional[datetime]
    type: Optional[str]
    status: Optional[str]
    priority: Optional[str]

    model_config = {"from_attributes": True}


# ── Overdue summary ───────────────────────────────────────────────────────────

class OverdueSummary(BaseModel):
    overdue_count: int
    tasks: List[TaskOut]
