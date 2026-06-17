"""Pydantic schemas for Contract, Amendment, Signature (CONTR-2)."""
from __future__ import annotations
from datetime import datetime
from decimal import Decimal
from typing import Optional, List
from pydantic import BaseModel, Field, EmailStr
from enum import Enum


# ── Enums (mirror Prisma schema) ──────────────────────────────────────────────

class ContractStatusEnum(str, Enum):
    DRAFT = "DRAFT"
    ACTIVE = "ACTIVE"
    EXPIRED = "EXPIRED"
    TERMINATED = "TERMINATED"
    PENDING_RENEWAL = "PENDING_RENEWAL"
    RENEWED = "RENEWED"


class SignatureStatusEnum(str, Enum):
    PENDING = "PENDING"
    SIGNED = "SIGNED"
    DECLINED = "DECLINED"
    EXPIRED = "EXPIRED"


# ── Contract ──────────────────────────────────────────────────────────────────

class ContractCreate(BaseModel):
    title: str = Field(..., min_length=1, max_length=255)
    status: Optional[ContractStatusEnum] = ContractStatusEnum.DRAFT
    startDate: Optional[datetime] = None
    endDate: Optional[datetime] = None
    value: Optional[Decimal] = None
    currency: Optional[str] = "INR"
    terms: Optional[str] = None
    autoRenew: Optional[bool] = False
    renewalNoticeDays: Optional[int] = 30
    accountId: Optional[str] = None
    dealId: Optional[str] = None


class ContractUpdate(BaseModel):
    title: Optional[str] = Field(None, min_length=1, max_length=255)
    status: Optional[ContractStatusEnum] = None
    startDate: Optional[datetime] = None
    endDate: Optional[datetime] = None
    value: Optional[Decimal] = None
    currency: Optional[str] = None
    terms: Optional[str] = None
    autoRenew: Optional[bool] = None
    renewalNoticeDays: Optional[int] = None
    accountId: Optional[str] = None
    dealId: Optional[str] = None


class ContractOut(BaseModel):
    id: str
    contractNumber: str
    title: str
    status: str
    startDate: Optional[datetime]
    endDate: Optional[datetime]
    value: Optional[Decimal]
    currency: str
    terms: Optional[str]
    autoRenew: bool
    renewalNoticeDays: int
    accountId: Optional[str]
    dealId: Optional[str]
    createdAt: datetime
    updatedAt: datetime

    model_config = {"from_attributes": True}


class ContractWithDetailsOut(ContractOut):
    amendments: List["AmendmentOut"] = []
    signatures: List["SignatureOut"] = []


# ── Amendment ─────────────────────────────────────────────────────────────────

class AmendmentCreate(BaseModel):
    title: str = Field(..., min_length=1, max_length=255)
    description: Optional[str] = None
    changeDetails: Optional[dict] = None
    effectiveDate: Optional[datetime] = None


class AmendmentOut(BaseModel):
    id: str
    contractId: str
    title: str
    description: Optional[str]
    changeDetails: Optional[dict]
    effectiveDate: Optional[datetime]
    createdAt: datetime
    updatedAt: datetime

    model_config = {"from_attributes": True}


# ── Signature ─────────────────────────────────────────────────────────────────

class SignatureCreate(BaseModel):
    signerName: str = Field(..., min_length=1, max_length=255)
    signerEmail: EmailStr
    provider: Optional[str] = None  # "docusign" | "zoho_sign"


class SignatureCallbackUpdate(BaseModel):
    status: SignatureStatusEnum
    signedAt: Optional[datetime] = None
    externalId: Optional[str] = None


class SignatureOut(BaseModel):
    id: str
    contractId: str
    signerName: str
    signerEmail: str
    status: str
    signedAt: Optional[datetime]
    provider: Optional[str]
    externalId: Optional[str]
    createdAt: datetime
    updatedAt: datetime

    model_config = {"from_attributes": True}


# ── Renewal ───────────────────────────────────────────────────────────────────

class RenewalBucket(BaseModel):
    days_until_expiry: int
    contracts: List[ContractOut]
