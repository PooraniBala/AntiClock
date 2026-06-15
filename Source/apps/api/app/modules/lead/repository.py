"""Lead repository — Prisma access layer (LEAD-1/3)."""
from __future__ import annotations

from typing import Optional, Any
from prisma import Prisma
from prisma.models import Lead


async def create_lead(db: Prisma, data: dict[str, Any]) -> Lead:
    return await db.lead.create(data=data)


async def find_lead_by_id(db: Prisma, lead_id: str) -> Optional[Lead]:
    return await db.lead.find_first(
        where={"id": lead_id, "deletedAt": None},
        include={"owner": True, "team": True},
    )


async def find_lead_by_email(db: Prisma, email: str) -> Optional[Lead]:
    return await db.lead.find_first(where={"email": email, "deletedAt": None})


async def list_leads(
    db: Prisma,
    skip: int = 0,
    take: int = 20,
    status: Optional[str] = None,
    source: Optional[str] = None,
    owner_id: Optional[str] = None,
    search: Optional[str] = None,
) -> tuple[list[Lead], int]:
    where: dict[str, Any] = {"deletedAt": None}
    if status:
        where["status"] = status
    if source:
        where["source"] = source
    if owner_id:
        where["ownerId"] = owner_id
    if search:
        where["OR"] = [
            {"firstName": {"contains": search, "mode": "insensitive"}},
            {"lastName": {"contains": search, "mode": "insensitive"}},
            {"email": {"contains": search, "mode": "insensitive"}},
            {"company": {"contains": search, "mode": "insensitive"}},
        ]

    total = await db.lead.count(where=where)
    items = await db.lead.find_many(
        where=where,
        skip=skip,
        take=take,
        order={"createdAt": "desc"},
        include={"owner": True},
    )
    return items, total


async def update_lead(db: Prisma, lead_id: str, data: dict[str, Any]) -> Lead:
    return await db.lead.update(where={"id": lead_id}, data=data)


async def soft_delete_lead(db: Prisma, lead_id: str) -> Lead:
    from datetime import datetime, timezone
    return await db.lead.update(
        where={"id": lead_id},
        data={"deletedAt": datetime.now(timezone.utc)},
    )


async def find_duplicates(
    db: Prisma, email: str, phone: Optional[str] = None, company: Optional[str] = None
) -> list[Lead]:
    conditions: list[dict[str, Any]] = [{"email": email}]
    if phone:
        conditions.append({"phone": phone})
    if company:
        conditions.append({"company": {"equals": company, "mode": "insensitive"}})

    return await db.lead.find_many(
        where={"OR": conditions, "deletedAt": None},
        order={"createdAt": "desc"},
    )


async def get_score_rules(db: Prisma) -> list[Any]:
    return await db.leadscorerule.find_many(where={"isActive": True, "leadId": None})


async def create_score_rule(db: Prisma, data: dict[str, Any]) -> Any:
    return await db.leadscorerule.create(data=data)


async def get_lead_count_by_status(db: Prisma) -> list[dict[str, Any]]:
    """Aggregate lead counts grouped by status."""
    results = await db.query_raw(
        'SELECT status, COUNT(*)::int as count FROM leads WHERE "deletedAt" IS NULL GROUP BY status'
    )
    return results
