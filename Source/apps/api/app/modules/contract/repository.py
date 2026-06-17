"""Contract module — data access layer (CONTR-1, CONTR-3, CONTR-5, CONTR-6)."""
from __future__ import annotations
from datetime import datetime, timezone
from typing import Optional, List
from prisma import Prisma
from prisma.models import Contract, Amendment, Signature


# ── Contract CRUD ─────────────────────────────────────────────────────────────

async def create_contract(
    db: Prisma,
    *,
    contract_number: str,
    title: str,
    status: str = "DRAFT",
    start_date: Optional[datetime] = None,
    end_date: Optional[datetime] = None,
    value=None,
    currency: str = "INR",
    terms: Optional[str] = None,
    auto_renew: bool = False,
    renewal_notice_days: int = 30,
    account_id: Optional[str] = None,
    deal_id: Optional[str] = None,
) -> Contract:
    data: dict = {
        "contractNumber": contract_number,
        "title": title,
        "status": status,
        "currency": currency,
        "autoRenew": auto_renew,
        "renewalNoticeDays": renewal_notice_days,
    }
    if start_date is not None:
        data["startDate"] = start_date
    if end_date is not None:
        data["endDate"] = end_date
    if value is not None:
        data["value"] = value
    if terms is not None:
        data["terms"] = terms
    if account_id is not None:
        data["accountId"] = account_id
    if deal_id is not None:
        data["dealId"] = deal_id
    return await db.contract.create(data=data)


async def get_contract(db: Prisma, contract_id: str) -> Optional[Contract]:
    return await db.contract.find_unique(
        where={"id": contract_id},
        include={"amendments": True, "signatures": True},
    )


async def get_contract_by_number(db: Prisma, contract_number: str) -> Optional[Contract]:
    return await db.contract.find_unique(where={"contractNumber": contract_number})


async def list_contracts(
    db: Prisma,
    status: Optional[str] = None,
    account_id: Optional[str] = None,
    auto_renew: Optional[bool] = None,
    skip: int = 0,
    take: int = 50,
) -> List[Contract]:
    where: dict = {"deletedAt": None}
    if status:
        where["status"] = status
    if account_id:
        where["accountId"] = account_id
    if auto_renew is not None:
        where["autoRenew"] = auto_renew
    return await db.contract.find_many(
        where=where,
        skip=skip,
        take=take,
        order={"createdAt": "desc"},
        include={"amendments": True, "signatures": True},
    )


async def update_contract(db: Prisma, contract_id: str, data: dict) -> Contract:
    return await db.contract.update(
        where={"id": contract_id},
        data=data,
        include={"amendments": True, "signatures": True},
    )


async def soft_delete_contract(db: Prisma, contract_id: str) -> Contract:
    return await db.contract.update(
        where={"id": contract_id},
        data={"deletedAt": datetime.now(timezone.utc)},
    )


async def count_contracts(db: Prisma) -> int:
    return await db.contract.count()


async def list_contracts_expiring_within(
    db: Prisma, days: int
) -> List[Contract]:
    """List active contracts expiring within `days` days from now."""
    from datetime import timedelta
    now = datetime.now(timezone.utc)
    cutoff = now + timedelta(days=days)
    return await db.contract.find_many(
        where={
            "deletedAt": None,
            "status": "ACTIVE",
            "endDate": {
                "gte": now,
                "lte": cutoff,
            },
        },
        order={"endDate": "asc"},
        include={"amendments": True, "signatures": True},
    )


# ── Amendment CRUD ────────────────────────────────────────────────────────────

async def create_amendment(
    db: Prisma,
    contract_id: str,
    *,
    title: str,
    description: Optional[str] = None,
    change_details: Optional[dict] = None,
    effective_date: Optional[datetime] = None,
) -> Amendment:
    data: dict = {"contractId": contract_id, "title": title}
    if description is not None:
        data["description"] = description
    if change_details is not None:
        data["changeDetails"] = change_details
    if effective_date is not None:
        data["effectiveDate"] = effective_date
    return await db.amendment.create(data=data)


async def list_amendments(db: Prisma, contract_id: str) -> List[Amendment]:
    return await db.amendment.find_many(
        where={"contractId": contract_id},
        order={"createdAt": "asc"},
    )


# ── Signature CRUD ────────────────────────────────────────────────────────────

async def create_signature(
    db: Prisma,
    contract_id: str,
    *,
    signer_name: str,
    signer_email: str,
    provider: Optional[str] = None,
) -> Signature:
    data: dict = {
        "contractId": contract_id,
        "signerName": signer_name,
        "signerEmail": signer_email,
        "status": "PENDING",
    }
    if provider is not None:
        data["provider"] = provider
    return await db.signature.create(data=data)


async def update_signature(
    db: Prisma,
    signature_id: str,
    data: dict,
) -> Signature:
    return await db.signature.update(
        where={"id": signature_id},
        data=data,
    )


async def list_signatures(db: Prisma, contract_id: str) -> List[Signature]:
    return await db.signature.find_many(
        where={"contractId": contract_id},
        order={"createdAt": "asc"},
    )
