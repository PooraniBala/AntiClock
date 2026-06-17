"""Pydantic schemas for Project module (PROJ-2)."""
from __future__ import annotations
from datetime import datetime
from decimal import Decimal
from typing import Optional, List
from pydantic import BaseModel, Field
from enum import Enum


# ── Enums ────────────────────────────────────────────────────────────────────

class ProjectStatusEnum(str, Enum):
    PLANNING = "PLANNING"
    ACTIVE = "ACTIVE"
    ON_HOLD = "ON_HOLD"
    COMPLETED = "COMPLETED"
    CANCELLED = "CANCELLED"
    DELAYED = "DELAYED"


class MilestoneStatusEnum(str, Enum):
    PENDING = "PENDING"
    IN_PROGRESS = "IN_PROGRESS"
    COMPLETED = "COMPLETED"
    DELAYED = "DELAYED"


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


# ── Project ───────────────────────────────────────────────────────────────────

class ProjectCreate(BaseModel):
    name: str = Field(..., min_length=1, max_length=255)
    description: Optional[str] = None
    status: Optional[ProjectStatusEnum] = ProjectStatusEnum.PLANNING
    startDate: Optional[datetime] = None
    endDate: Optional[datetime] = None
    budget: Optional[Decimal] = None
    accountId: Optional[str] = None
    dealId: Optional[str] = None


class ProjectUpdate(BaseModel):
    name: Optional[str] = Field(None, min_length=1, max_length=255)
    description: Optional[str] = None
    status: Optional[ProjectStatusEnum] = None
    startDate: Optional[datetime] = None
    endDate: Optional[datetime] = None
    budget: Optional[Decimal] = None
    budgetSpent: Optional[Decimal] = None
    healthScore: Optional[int] = Field(None, ge=0, le=100)
    accountId: Optional[str] = None
    dealId: Optional[str] = None


class ProjectOut(BaseModel):
    id: str
    name: str
    description: Optional[str]
    status: str
    startDate: Optional[datetime]
    endDate: Optional[datetime]
    budget: Optional[Decimal]
    budgetSpent: Optional[Decimal]
    healthScore: int
    accountId: Optional[str]
    dealId: Optional[str]
    createdAt: datetime
    updatedAt: datetime

    model_config = {"from_attributes": True}


class ProjectWithDetailsOut(ProjectOut):
    phases: List["PhaseOut"] = []
    milestones: List["MilestoneOut"] = []
    tasks: List["ProjectTaskOut"] = []
    documents: List["DocumentOut"] = []


# ── Phase ─────────────────────────────────────────────────────────────────────

class PhaseCreate(BaseModel):
    name: str = Field(..., min_length=1, max_length=255)
    order: int = Field(..., ge=0)
    startDate: Optional[datetime] = None
    endDate: Optional[datetime] = None
    status: Optional[MilestoneStatusEnum] = MilestoneStatusEnum.PENDING


class PhaseUpdate(BaseModel):
    name: Optional[str] = Field(None, min_length=1, max_length=255)
    order: Optional[int] = Field(None, ge=0)
    startDate: Optional[datetime] = None
    endDate: Optional[datetime] = None
    status: Optional[MilestoneStatusEnum] = None


class PhaseOut(BaseModel):
    id: str
    name: str
    order: int
    startDate: Optional[datetime]
    endDate: Optional[datetime]
    status: str
    projectId: str
    createdAt: datetime
    updatedAt: datetime

    model_config = {"from_attributes": True}


# ── Milestone ─────────────────────────────────────────────────────────────────

class MilestoneCreate(BaseModel):
    name: str = Field(..., min_length=1, max_length=255)
    dueDate: Optional[datetime] = None
    status: Optional[MilestoneStatusEnum] = MilestoneStatusEnum.PENDING
    order: Optional[int] = Field(0, ge=0)
    phaseId: Optional[str] = None


class MilestoneUpdate(BaseModel):
    name: Optional[str] = Field(None, min_length=1, max_length=255)
    dueDate: Optional[datetime] = None
    completedAt: Optional[datetime] = None
    status: Optional[MilestoneStatusEnum] = None
    order: Optional[int] = Field(None, ge=0)
    phaseId: Optional[str] = None


class MilestoneOut(BaseModel):
    id: str
    name: str
    dueDate: Optional[datetime]
    completedAt: Optional[datetime]
    status: str
    order: int
    projectId: str
    phaseId: Optional[str]
    createdAt: datetime
    updatedAt: datetime

    model_config = {"from_attributes": True}


# ── ProjectTask ───────────────────────────────────────────────────────────────

class ProjectTaskCreate(BaseModel):
    title: str = Field(..., min_length=1, max_length=255)
    description: Optional[str] = None
    status: Optional[TaskStatusEnum] = TaskStatusEnum.TODO
    priority: Optional[TaskPriorityEnum] = TaskPriorityEnum.MEDIUM
    effortHours: Optional[Decimal] = None
    dueDate: Optional[datetime] = None
    assigneeId: Optional[str] = None
    jiraIssueKey: Optional[str] = None


class ProjectTaskUpdate(BaseModel):
    title: Optional[str] = Field(None, min_length=1, max_length=255)
    description: Optional[str] = None
    status: Optional[TaskStatusEnum] = None
    priority: Optional[TaskPriorityEnum] = None
    effortHours: Optional[Decimal] = None
    dueDate: Optional[datetime] = None
    completedAt: Optional[datetime] = None
    assigneeId: Optional[str] = None
    jiraIssueKey: Optional[str] = None
    jiraIssueId: Optional[str] = None


class ProjectTaskOut(BaseModel):
    id: str
    title: str
    description: Optional[str]
    status: str
    priority: str
    effortHours: Optional[Decimal]
    dueDate: Optional[datetime]
    completedAt: Optional[datetime]
    projectId: str
    assigneeId: Optional[str]
    jiraIssueKey: Optional[str]
    jiraIssueId: Optional[str]
    createdAt: datetime
    updatedAt: datetime

    model_config = {"from_attributes": True}


# ── Document ──────────────────────────────────────────────────────────────────

class DocumentCreate(BaseModel):
    name: str = Field(..., min_length=1, max_length=255)
    fileUrl: str = Field(..., min_length=1)
    mimeType: Optional[str] = None
    sizeBytes: Optional[int] = None


class DocumentOut(BaseModel):
    id: str
    name: str
    fileUrl: str
    mimeType: Optional[str]
    sizeBytes: Optional[int]
    version: int
    projectId: Optional[str]
    createdAt: datetime
    updatedAt: datetime

    model_config = {"from_attributes": True}


# ── Status Report ─────────────────────────────────────────────────────────────

class StatusReportOut(BaseModel):
    projectId: str
    projectName: str
    status: str
    healthScore: int
    startDate: Optional[datetime]
    endDate: Optional[datetime]
    budget: Optional[Decimal]
    budgetSpent: Optional[Decimal]
    totalMilestones: int
    completedMilestones: int
    totalTasks: int
    completedTasks: int
    phases: List[PhaseOut]
    milestones: List[MilestoneOut]
    generatedAt: datetime


# Update forward refs
ProjectWithDetailsOut.model_rebuild()
