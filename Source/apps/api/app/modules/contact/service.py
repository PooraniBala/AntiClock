"""Contact service layer (CONT-3, CONT-4, CONT-5)."""
from __future__ import annotations

import logging
from datetime import datetime, timezone
from typing import Optional, Any

from prisma import Prisma
from prisma.models import Contact, ContactAccount, Interaction

from app.core.errors import NotFoundError, ConflictError, DomainError
from app.modules.auth.audit import audit_service
from . import repository as repo

logger = logging.getLogger(__name__)


# ── Helpers ───────────────────────────────────────────────────────────────────

def _map_contact(c: Contact) -> dict[str, Any]:
    accounts: list[dict] = []
    if c.accounts:
        for ca in c.accounts:
            entry: dict[str, Any] = {
                "id": str(ca.id),
                "account_id": str(ca.accountId),
                "role": ca.role,
                "is_primary": ca.isPrimary,
                "created_at": ca.createdAt.isoformat(),
            }
            if hasattr(ca, "account") and ca.account:
                entry["account_name"] = ca.account.name
            else:
                entry["account_name"] = None
            accounts.append(entry)

    roles: list[dict] = []
    if hasattr(c, "contactRoles") and c.contactRoles:
        for r in c.contactRoles:
            roles.append({"id": str(r.id), "role": r.role, "created_at": r.createdAt.isoformat()})

    interactions: list[dict] = []
    if c.interactions:
        for i in c.interactions:
            interactions.append({
                "id": str(i.id),
                "type": str(i.type),
                "subject": i.subject,
                "body": i.body,
                "occurred_at": i.occurredAt.isoformat(),
                "created_at": i.createdAt.isoformat(),
                "contact_id": str(i.contactId),
            })

    return {
        "id": str(c.id),
        "first_name": c.firstName,
        "last_name": c.lastName,
        "email": c.email,
        "phone": c.phone,
        "mobile": c.mobile,
        "job_title": c.jobTitle,
        "department": c.department,
        "linkedin_url": c.linkedinUrl,
        "notes": c.notes,
        "is_active": c.isActive,
        "created_at": c.createdAt.isoformat(),
        "updated_at": c.updatedAt.isoformat(),
        "deleted_at": c.deletedAt.isoformat() if c.deletedAt else None,
        "accounts": accounts,
        "roles": roles,
        "interactions": interactions,
    }


def _map_interaction(i: Interaction) -> dict[str, Any]:
    return {
        "id": str(i.id),
        "type": str(i.type),
        "subject": i.subject,
        "body": i.body,
        "occurred_at": i.occurredAt.isoformat(),
        "created_at": i.createdAt.isoformat(),
        "contact_id": str(i.contactId),
    }


# ── Contact CRUD ──────────────────────────────────────────────────────────────

async def create_contact(
    db: Prisma,
    data: dict[str, Any],
    actor_id: Optional[str] = None,
    ip: Optional[str] = None,
) -> dict[str, Any]:
    prisma_data: dict[str, Any] = {
        "firstName": data["first_name"],
        "lastName": data["last_name"],
        "email": data["email"],
    }
    optional_fields = {
        "phone": "phone",
        "mobile": "mobile",
        "job_title": "jobTitle",
        "department": "department",
        "linkedin_url": "linkedinUrl",
        "notes": "notes",
    }
    for src, dst in optional_fields.items():
        if data.get(src) is not None:
            prisma_data[dst] = data[src]

    contact = await repo.create_contact(db, prisma_data)
    await audit_service.record_audit(
        db, actor_id, "CREATE", "Contact", str(contact.id),
        changes={"after": {"email": contact.email}},
        ip_address=ip,
    )
    # Reload with relations
    contact = await repo.find_contact_by_id(db, str(contact.id))
    return _map_contact(contact)  # type: ignore[arg-type]


async def get_contact(db: Prisma, contact_id: str) -> dict[str, Any]:
    contact = await repo.find_contact_by_id(db, contact_id)
    if not contact:
        raise NotFoundError(f"Contact {contact_id} not found")
    return _map_contact(contact)


async def list_contacts(
    db: Prisma,
    page: int = 1,
    page_size: int = 20,
    search: Optional[str] = None,
    account_id: Optional[str] = None,
    role_tag: Optional[str] = None,
) -> tuple[list[dict[str, Any]], int]:
    skip = (page - 1) * page_size
    contacts, total = await repo.find_contacts(
        db, skip=skip, take=page_size,
        search=search, account_id=account_id, role_tag=role_tag,
    )
    return [_map_contact(c) for c in contacts], total


async def update_contact(
    db: Prisma,
    contact_id: str,
    data: dict[str, Any],
    actor_id: Optional[str] = None,
    ip: Optional[str] = None,
) -> dict[str, Any]:
    existing = await repo.find_contact_by_id(db, contact_id)
    if not existing:
        raise NotFoundError(f"Contact {contact_id} not found")

    field_map = {
        "first_name": "firstName",
        "last_name": "lastName",
        "email": "email",
        "phone": "phone",
        "mobile": "mobile",
        "job_title": "jobTitle",
        "department": "department",
        "linkedin_url": "linkedinUrl",
        "notes": "notes",
        "is_active": "isActive",
    }
    prisma_data: dict[str, Any] = {}
    for src, dst in field_map.items():
        if src in data and data[src] is not None:
            prisma_data[dst] = data[src]

    contact = await repo.update_contact(db, contact_id, prisma_data)
    await audit_service.record_audit(
        db, actor_id, "UPDATE", "Contact", contact_id,
        changes={"before": {"email": existing.email}, "after": {"email": contact.email if contact else None}},
        ip_address=ip,
    )
    # Reload
    updated = await repo.find_contact_by_id(db, contact_id)
    return _map_contact(updated)  # type: ignore[arg-type]


async def delete_contact(
    db: Prisma,
    contact_id: str,
    actor_id: Optional[str] = None,
    ip: Optional[str] = None,
) -> None:
    existing = await repo.find_contact_by_id(db, contact_id)
    if not existing:
        raise NotFoundError(f"Contact {contact_id} not found")
    await repo.soft_delete_contact(db, contact_id)
    await audit_service.record_audit(
        db, actor_id, "DELETE", "Contact", contact_id, ip_address=ip,
    )


# ── Account associations (CONT-4) ─────────────────────────────────────────────

async def attach_account(
    db: Prisma,
    contact_id: str,
    account_id: str,
    role: Optional[str] = None,
    is_primary: bool = False,
    actor_id: Optional[str] = None,
    ip: Optional[str] = None,
) -> dict[str, Any]:
    contact = await repo.find_contact_by_id(db, contact_id)
    if not contact:
        raise NotFoundError(f"Contact {contact_id} not found")

    ca = await repo.attach_account(db, contact_id, account_id, role, is_primary)
    await audit_service.record_audit(
        db, actor_id, "ATTACH_ACCOUNT", "Contact", contact_id,
        changes={"after": {"account_id": account_id}},
        ip_address=ip,
    )
    return {
        "id": str(ca.id),
        "contact_id": contact_id,
        "account_id": str(ca.accountId),
        "role": ca.role,
        "is_primary": ca.isPrimary,
        "created_at": ca.createdAt.isoformat(),
    }


async def detach_account(
    db: Prisma,
    contact_id: str,
    account_id: str,
    actor_id: Optional[str] = None,
    ip: Optional[str] = None,
) -> None:
    await repo.detach_account(db, contact_id, account_id)
    await audit_service.record_audit(
        db, actor_id, "DETACH_ACCOUNT", "Contact", contact_id,
        changes={"before": {"account_id": account_id}},
        ip_address=ip,
    )


async def list_contact_accounts(db: Prisma, contact_id: str) -> list[dict[str, Any]]:
    contact = await repo.find_contact_by_id(db, contact_id)
    if not contact:
        raise NotFoundError(f"Contact {contact_id} not found")
    accounts = await repo.list_contact_accounts(db, contact_id)
    result = []
    for ca in accounts:
        entry: dict[str, Any] = {
            "id": str(ca.id),
            "account_id": str(ca.accountId),
            "role": ca.role,
            "is_primary": ca.isPrimary,
            "created_at": ca.createdAt.isoformat(),
        }
        if hasattr(ca, "account") and ca.account:
            entry["account_name"] = ca.account.name
        result.append(entry)
    return result


# ── Interactions (CONT-5) ─────────────────────────────────────────────────────

async def create_interaction(
    db: Prisma,
    contact_id: str,
    data: dict[str, Any],
    actor_id: Optional[str] = None,
    ip: Optional[str] = None,
) -> dict[str, Any]:
    contact = await repo.find_contact_by_id(db, contact_id)
    if not contact:
        raise NotFoundError(f"Contact {contact_id} not found")

    prisma_data: dict[str, Any] = {
        "contactId": contact_id,
        "type": data["type"],
        "subject": data["subject"],
    }
    if data.get("body"):
        prisma_data["body"] = data["body"]
    if data.get("occurred_at"):
        prisma_data["occurredAt"] = data["occurred_at"]

    interaction = await repo.create_interaction(db, prisma_data)
    await audit_service.record_audit(
        db, actor_id, "CREATE", "Interaction", str(interaction.id),
        changes={"after": {"contact_id": contact_id, "type": data["type"]}},
        ip_address=ip,
    )
    return _map_interaction(interaction)


async def list_interactions(
    db: Prisma,
    contact_id: str,
    page: int = 1,
    page_size: int = 50,
) -> tuple[list[dict[str, Any]], int]:
    contact = await repo.find_contact_by_id(db, contact_id)
    if not contact:
        raise NotFoundError(f"Contact {contact_id} not found")

    skip = (page - 1) * page_size
    interactions = await repo.list_interactions(db, contact_id, skip=skip, take=page_size)
    total = len(interactions)  # Simple count from returned items
    return [_map_interaction(i) for i in interactions], total
