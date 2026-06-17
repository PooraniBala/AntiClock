"""Invoice module — Pydantic schemas (INV-2)."""
from __future__ import annotations
from datetime import datetime
from decimal import Decimal
from enum import Enum
from typing import List, Optional

from pydantic import BaseModel, Field


class InvoiceStatusEnum(str, Enum):
    DRAFT = "DRAFT"
    SENT = "SENT"
    PARTIALLY_PAID = "PARTIALLY_PAID"
    PAID = "PAID"
    OVERDUE = "OVERDUE"
    CANCELLED = "CANCELLED"
    VOID = "VOID"


class PaymentMethodEnum(str, Enum):
    BANK_TRANSFER = "BANK_TRANSFER"
    CHEQUE = "CHEQUE"
    ONLINE = "ONLINE"
    UPI = "UPI"
    CASH = "CASH"
    OTHER = "OTHER"


# ── Line Items ────────────────────────────────────────────────────────────────

class LineItemCreate(BaseModel):
    description: str = Field(..., min_length=1)
    quantity: Decimal = Field(default=Decimal("1"), gt=0)
    unitPrice: Decimal = Field(..., gt=0)
    discount: Decimal = Field(default=Decimal("0"), ge=0, le=100)
    gstRate: Decimal = Field(default=Decimal("18"), ge=0)
    productId: Optional[str] = None


class LineItemOut(BaseModel):
    id: str
    description: str
    quantity: Decimal
    unitPrice: Decimal
    discount: Decimal
    gstRate: Decimal
    totalPrice: Decimal
    productId: Optional[str] = None
    invoiceId: str
    createdAt: datetime
    updatedAt: datetime

    model_config = {"from_attributes": True}


# ── Invoice ───────────────────────────────────────────────────────────────────

class InvoiceCreate(BaseModel):
    invoiceNumber: Optional[str] = None
    accountId: Optional[str] = None
    contractId: Optional[str] = None
    dealId: Optional[str] = None
    issueDate: Optional[datetime] = None
    dueDate: Optional[datetime] = None
    currency: str = Field(default="INR", max_length=3)
    taxRate: Decimal = Field(default=Decimal("18"), ge=0)  # Overall GST rate %
    notes: Optional[str] = None
    lineItems: List[LineItemCreate] = Field(default_factory=list)


class InvoiceUpdate(BaseModel):
    status: Optional[InvoiceStatusEnum] = None
    dueDate: Optional[datetime] = None
    notes: Optional[str] = None
    taxRate: Optional[Decimal] = None
    lineItems: Optional[List[LineItemCreate]] = None


class InvoiceOut(BaseModel):
    id: str
    invoiceNumber: str
    status: str
    issueDate: datetime
    dueDate: Optional[datetime] = None
    subtotal: Decimal
    gstAmount: Decimal
    total: Decimal
    paidAmount: Decimal
    currency: str
    notes: Optional[str] = None
    accountId: Optional[str] = None
    contractId: Optional[str] = None
    dealId: Optional[str] = None
    createdAt: datetime
    updatedAt: datetime

    model_config = {"from_attributes": True}


class InvoiceWithItemsOut(InvoiceOut):
    lineItems: List[LineItemOut] = []
    payments: List["PaymentOut"] = []


# ── Payment ───────────────────────────────────────────────────────────────────

class PaymentCreate(BaseModel):
    invoiceId: str
    amount: Decimal = Field(..., gt=0)
    method: PaymentMethodEnum = PaymentMethodEnum.BANK_TRANSFER
    reference: Optional[str] = None
    paidAt: Optional[datetime] = None
    notes: Optional[str] = None


class PaymentOut(BaseModel):
    id: str
    invoiceId: str
    amount: Decimal
    method: str
    reference: Optional[str] = None
    paidAt: datetime
    notes: Optional[str] = None
    createdAt: datetime
    updatedAt: datetime

    model_config = {"from_attributes": True}


InvoiceWithItemsOut.model_rebuild()


# ── Revenue ───────────────────────────────────────────────────────────────────

class RevenueGroupOut(BaseModel):
    period: str
    revenue: Decimal
    invoiceCount: int


class AgingBucketOut(BaseModel):
    bucket: str
    count: int
    total: Decimal


# ── Accounting sync ───────────────────────────────────────────────────────────

class AccountingSyncOut(BaseModel):
    invoiceId: str
    externalId: Optional[str]
    provider: str
    status: str
