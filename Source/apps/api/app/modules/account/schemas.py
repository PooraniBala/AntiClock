"""Account Pydantic schemas."""
from typing import Optional, Any
from decimal import Decimal
from datetime import datetime
from pydantic import BaseModel, Field, field_validator


class AccountCreate(BaseModel):
    name: str = Field(..., min_length=1, max_length=255)
    industry: Optional[str] = None
    website: Optional[str] = None
    phone: Optional[str] = None
    email: Optional[str] = None
    address: Optional[dict] = None
    tier: str = Field(default="SMB")
    annualRevenue: Optional[Decimal] = None
    employeeCount: Optional[int] = None
    notes: Optional[str] = None
    parentId: Optional[str] = None

    @field_validator("tier")
    @classmethod
    def validate_tier(cls, v: str) -> str:
        allowed = {"STRATEGIC", "ENTERPRISE", "MID_MARKET", "SMB", "STARTUP"}
        if v not in allowed:
            raise ValueError(f"tier must be one of {allowed}")
        return v


class AccountUpdate(BaseModel):
    name: Optional[str] = Field(None, min_length=1, max_length=255)
    industry: Optional[str] = None
    website: Optional[str] = None
    phone: Optional[str] = None
    email: Optional[str] = None
    address: Optional[dict] = None
    tier: Optional[str] = None
    annualRevenue: Optional[Decimal] = None
    employeeCount: Optional[int] = None
    notes: Optional[str] = None
    parentId: Optional[str] = None

    @field_validator("tier")
    @classmethod
    def validate_tier(cls, v: Optional[str]) -> Optional[str]:
        if v is None:
            return v
        allowed = {"STRATEGIC", "ENTERPRISE", "MID_MARKET", "SMB", "STARTUP"}
        if v not in allowed:
            raise ValueError(f"tier must be one of {allowed}")
        return v


class AccountTierUpdate(BaseModel):
    tier: str

    @field_validator("tier")
    @classmethod
    def validate_tier(cls, v: str) -> str:
        allowed = {"STRATEGIC", "ENTERPRISE", "MID_MARKET", "SMB", "STARTUP"}
        if v not in allowed:
            raise ValueError(f"tier must be one of {allowed}")
        return v


class AccountResponse(BaseModel):
    id: str
    name: str
    industry: Optional[str] = None
    website: Optional[str] = None
    phone: Optional[str] = None
    email: Optional[str] = None
    address: Optional[Any] = None
    tier: str
    annualRevenue: Optional[Any] = None
    employeeCount: Optional[int] = None
    healthScore: int
    notes: Optional[str] = None
    parentId: Optional[str] = None
    createdAt: datetime
    updatedAt: datetime

    model_config = {"from_attributes": True}


class Account360Response(BaseModel):
    account: AccountResponse
    contacts: list[dict] = []
    deals: list[dict] = []
    tickets: list[dict] = []
    contracts: list[dict] = []
    activities: list[dict] = []
