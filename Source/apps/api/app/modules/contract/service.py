"""Contract module — service layer (CONTR-3, CONTR-4, CONTR-5, CONTR-6)."""
from __future__ import annotations
from datetime import datetime, timezone, timedelta
from typing import Optional, List

from prisma import Prisma
from prisma.models import Contract, Amendment, Signature

from app.core.errors import NotFoundError
from app.modules.auth.audit import audit_service
from . import repository as repo
from .schemas import (
    ContractCreate,
    ContractUpdate,
    AmendmentCreate,
    SignatureCreate,
    SignatureCallbackUpdate,
)


# ── Contract CRUD ─────────────────────────────────────────────────────────────

async def _next_contract_number(db: Prisma) -> str:
    count = await repo.count_contracts(db)
    return f"CT-{count + 1:05d}"


async def create_contract(
    db: Prisma,
    payload: ContractCreate,
    actor_id: str,
    ip: Optional[str] = None,
) -> Contract:
    contract_number = await _next_contract_number(db)
    contract = await repo.create_contract(
        db,
        contract_number=contract_number,
        title=payload.title,
        status=payload.status.value if payload.status else "DRAFT",
        start_date=payload.startDate,
        end_date=payload.endDate,
        value=payload.value,
        currency=payload.currency or "INR",
        terms=payload.terms,
        auto_renew=payload.autoRenew or False,
        renewal_notice_days=payload.renewalNoticeDays or 30,
        account_id=payload.accountId,
        deal_id=payload.dealId,
    )
    await audit_service.record_audit(
        db,
        actor_id=actor_id,
        action="CREATE",
        resource="Contract",
        record_id=contract.id,
        changes={"after": {"title": contract.title, "status": contract.status, "contractNumber": contract.contractNumber}},
        ip_address=ip,
    )
    return contract


async def get_contract(db: Prisma, contract_id: str) -> Contract:
    contract = await repo.get_contract(db, contract_id)
    if not contract:
        raise NotFoundError(f"Contract {contract_id} not found")
    return contract


async def list_contracts(
    db: Prisma,
    status: Optional[str] = None,
    account_id: Optional[str] = None,
    auto_renew: Optional[bool] = None,
    skip: int = 0,
    take: int = 50,
) -> List[Contract]:
    return await repo.list_contracts(
        db,
        status=status,
        account_id=account_id,
        auto_renew=auto_renew,
        skip=skip,
        take=take,
    )


async def update_contract(
    db: Prisma,
    contract_id: str,
    payload: ContractUpdate,
    actor_id: str,
    ip: Optional[str] = None,
) -> Contract:
    existing = await repo.get_contract(db, contract_id)
    if not existing:
        raise NotFoundError(f"Contract {contract_id} not found")

    data: dict = {}
    if payload.title is not None:
        data["title"] = payload.title
    if payload.status is not None:
        data["status"] = payload.status.value
    if payload.startDate is not None:
        data["startDate"] = payload.startDate
    if payload.endDate is not None:
        data["endDate"] = payload.endDate
    if payload.value is not None:
        data["value"] = payload.value
    if payload.currency is not None:
        data["currency"] = payload.currency
    if payload.terms is not None:
        data["terms"] = payload.terms
    if payload.autoRenew is not None:
        data["autoRenew"] = payload.autoRenew
    if payload.renewalNoticeDays is not None:
        data["renewalNoticeDays"] = payload.renewalNoticeDays
    if payload.accountId is not None:
        data["accountId"] = payload.accountId
    if payload.dealId is not None:
        data["dealId"] = payload.dealId

    contract = await repo.update_contract(db, contract_id, data)
    await audit_service.record_audit(
        db,
        actor_id=actor_id,
        action="UPDATE",
        resource="Contract",
        record_id=contract.id,
        changes={"after": data},
        ip_address=ip,
    )
    return contract


async def delete_contract(
    db: Prisma,
    contract_id: str,
    actor_id: str,
    ip: Optional[str] = None,
) -> None:
    existing = await repo.get_contract(db, contract_id)
    if not existing:
        raise NotFoundError(f"Contract {contract_id} not found")
    await repo.soft_delete_contract(db, contract_id)
    await audit_service.record_audit(
        db,
        actor_id=actor_id,
        action="DELETE",
        resource="Contract",
        record_id=contract_id,
        changes={},
        ip_address=ip,
    )


# ── Renewal reminders (CONTR-4) ───────────────────────────────────────────────

RENEWAL_THRESHOLDS = [90, 60, 30]


def get_days_until_expiry(end_date: datetime) -> int:
    """Return number of days until contract expires (negative = already expired)."""
    now = datetime.now(timezone.utc)
    if end_date.tzinfo is None:
        end_date = end_date.replace(tzinfo=timezone.utc)
    delta = end_date - now
    return delta.days


def should_send_reminder(days_remaining: int, already_sent_thresholds: List[int]) -> Optional[int]:
    """Return the threshold that should trigger, or None if no reminder needed.

    Avoids duplicate reminders for the same threshold.
    """
    for threshold in sorted(RENEWAL_THRESHOLDS, reverse=True):
        if days_remaining <= threshold and threshold not in already_sent_thresholds:
            return threshold
    return None


async def get_expiring_contracts(db: Prisma, days: int = 90) -> List[Contract]:
    """Get active contracts expiring within `days` days."""
    return await repo.list_contracts_expiring_within(db, days)


async def get_renewal_pipeline(db: Prisma) -> dict:
    """Group expiring contracts into 30/60/90-day buckets."""
    contracts_90 = await repo.list_contracts_expiring_within(db, 90)
    now = datetime.now(timezone.utc)

    bucket_30: List[Contract] = []
    bucket_60: List[Contract] = []
    bucket_90: List[Contract] = []

    for c in contracts_90:
        if not c.endDate:
            continue
        end = c.endDate
        if end.tzinfo is None:
            end = end.replace(tzinfo=timezone.utc)
        days_left = (end - now).days
        if days_left <= 30:
            bucket_30.append(c)
        elif days_left <= 60:
            bucket_60.append(c)
        else:
            bucket_90.append(c)

    return {
        "within_30": bucket_30,
        "within_60": bucket_60,
        "within_90": bucket_90,
    }


# ── Version history / eSignature (CONTR-5) ───────────────────────────────────

async def create_signature_request(
    db: Prisma,
    contract_id: str,
    payload: SignatureCreate,
    actor_id: str,
    ip: Optional[str] = None,
) -> Signature:
    existing = await repo.get_contract(db, contract_id)
    if not existing:
        raise NotFoundError(f"Contract {contract_id} not found")

    signature = await repo.create_signature(
        db,
        contract_id,
        signer_name=payload.signerName,
        signer_email=str(payload.signerEmail),
        provider=payload.provider,
    )
    await audit_service.record_audit(
        db,
        actor_id=actor_id,
        action="CREATE",
        resource="Signature",
        record_id=signature.id,
        changes={"after": {"contractId": contract_id, "signerEmail": str(payload.signerEmail)}},
        ip_address=ip,
    )
    return signature


async def apply_signature_callback(
    db: Prisma,
    signature_id: str,
    payload: SignatureCallbackUpdate,
    actor_id: str,
    ip: Optional[str] = None,
) -> Signature:
    data: dict = {"status": payload.status.value}
    if payload.signedAt is not None:
        data["signedAt"] = payload.signedAt
    elif payload.status.value == "SIGNED":
        data["signedAt"] = datetime.now(timezone.utc)
    if payload.externalId is not None:
        data["externalId"] = payload.externalId

    signature = await repo.update_signature(db, signature_id, data)
    await audit_service.record_audit(
        db,
        actor_id=actor_id,
        action="UPDATE",
        resource="Signature",
        record_id=signature_id,
        changes={"after": data},
        ip_address=ip,
    )
    return signature


# ── Amendments (CONTR-6) ──────────────────────────────────────────────────────

async def create_amendment(
    db: Prisma,
    contract_id: str,
    payload: AmendmentCreate,
    actor_id: str,
    ip: Optional[str] = None,
) -> Amendment:
    existing = await repo.get_contract(db, contract_id)
    if not existing:
        raise NotFoundError(f"Contract {contract_id} not found")

    amendment = await repo.create_amendment(
        db,
        contract_id,
        title=payload.title,
        description=payload.description,
        change_details=payload.changeDetails,
        effective_date=payload.effectiveDate,
    )
    await audit_service.record_audit(
        db,
        actor_id=actor_id,
        action="CREATE",
        resource="Amendment",
        record_id=amendment.id,
        changes={"after": {"contractId": contract_id, "title": payload.title}},
        ip_address=ip,
    )
    return amendment


async def list_amendments(db: Prisma, contract_id: str) -> List[Amendment]:
    existing = await repo.get_contract(db, contract_id)
    if not existing:
        raise NotFoundError(f"Contract {contract_id} not found")
    return await repo.list_amendments(db, contract_id)
