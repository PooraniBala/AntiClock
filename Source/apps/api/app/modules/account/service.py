"""Account service — business logic layer."""
import logging
from typing import Optional
from prisma import Prisma

from app.core.errors import NotFoundError, DomainError
from . import repository as repo

logger = logging.getLogger(__name__)


def _account_to_dict(account) -> dict:
    return {
        "id": account.id,
        "name": account.name,
        "industry": account.industry,
        "website": account.website,
        "phone": account.phone,
        "email": account.email,
        "address": account.address,
        "tier": account.tier.value if hasattr(account.tier, "value") else str(account.tier),
        "annualRevenue": str(account.annualRevenue) if account.annualRevenue is not None else None,
        "employeeCount": account.employeeCount,
        "healthScore": account.healthScore,
        "notes": account.notes,
        "parentId": account.parentId,
        "createdAt": account.createdAt,
        "updatedAt": account.updatedAt,
    }


async def list_accounts(
    db: Prisma,
    skip: int = 0,
    take: int = 50,
    search: Optional[str] = None,
    tier: Optional[str] = None,
) -> tuple[list[dict], int]:
    accounts = await repo.find_all(db, skip=skip, take=take, search=search, tier=tier)
    total = await repo.count_all(db, search=search, tier=tier)
    return [_account_to_dict(a) for a in accounts], total


async def get_account(db: Prisma, account_id: str) -> dict:
    account = await repo.find_by_id(db, account_id)
    if not account:
        raise NotFoundError(f"Account {account_id} not found")
    return _account_to_dict(account)


async def create_account(db: Prisma, data: dict) -> dict:
    # Validate parent does not create cycle (parent must exist)
    parent_id = data.get("parentId")
    if parent_id:
        parent = await repo.find_by_id(db, parent_id)
        if not parent:
            raise NotFoundError(f"Parent account {parent_id} not found")
    account = await repo.create(db, data)
    return _account_to_dict(account)


async def update_account(db: Prisma, account_id: str, data: dict) -> dict:
    existing = await repo.find_by_id(db, account_id)
    if not existing:
        raise NotFoundError(f"Account {account_id} not found")
    # Cycle check for parentId
    new_parent_id = data.get("parentId")
    if new_parent_id and new_parent_id != existing.parentId:
        ancestors = await repo.find_ancestors(db, new_parent_id)
        if account_id in ancestors or new_parent_id == account_id:
            raise DomainError("Setting this parent would create a hierarchy cycle")
    account = await repo.update(db, account_id, data)
    return _account_to_dict(account)


async def delete_account(db: Prisma, account_id: str) -> dict:
    existing = await repo.find_by_id(db, account_id)
    if not existing:
        raise NotFoundError(f"Account {account_id} not found")
    account = await repo.soft_delete(db, account_id)
    return {"id": account.id}


async def set_tier(db: Prisma, account_id: str, tier: str) -> dict:
    existing = await repo.find_by_id(db, account_id)
    if not existing:
        raise NotFoundError(f"Account {account_id} not found")
    account = await repo.update(db, account_id, {"tier": tier})
    return _account_to_dict(account)


async def get_hierarchy_tree(db: Prisma, account_id: str) -> dict:
    """Return the account and its full children tree (2 levels deep via Prisma include)."""
    account = await repo.find_by_id(db, account_id)
    if not account:
        raise NotFoundError(f"Account {account_id} not found")

    def build_node(acc) -> dict:
        node = _account_to_dict(acc)
        node["children"] = [build_node(c) for c in (acc.children or [])]
        return node

    return build_node(account)


async def set_parent(db: Prisma, account_id: str, parent_id: Optional[str]) -> dict:
    """Set or clear parent. Cycle detection included."""
    existing = await repo.find_by_id(db, account_id)
    if not existing:
        raise NotFoundError(f"Account {account_id} not found")
    if parent_id:
        parent = await repo.find_by_id(db, parent_id)
        if not parent:
            raise NotFoundError(f"Parent account {parent_id} not found")
        if parent_id == account_id:
            raise DomainError("An account cannot be its own parent")
        ancestors = await repo.find_ancestors(db, parent_id)
        if account_id in ancestors:
            raise DomainError("Setting this parent would create a hierarchy cycle")
    account = await repo.update(db, account_id, {"parentId": parent_id})
    return _account_to_dict(account)


async def compute_health_score(db: Prisma, account_id: str) -> int:
    """
    Health score 0-100 based on:
    - Active contracts: +20 each (max 40)
    - Open tickets: -10 each (penalty)
    - Recent activities (last 30 days): +5 each (max 20)
    - Active opportunities: +10 each (max 20)
    Minimum score 0, maximum 100.
    """
    from datetime import datetime, timedelta, timezone

    score = 50  # baseline

    # Count active contracts
    contracts = await db.contract.count(
        where={"accountId": account_id, "status": "ACTIVE", "deletedAt": None}
    )
    score += min(contracts * 20, 40)

    # Penalty for open tickets
    open_tickets = await db.ticket.count(
        where={
            "accountId": account_id,
            "status": {"in": ["OPEN", "IN_PROGRESS", "REOPENED"]},
            "deletedAt": None,
        }
    )
    score -= open_tickets * 10

    # Recent activities
    thirty_days_ago = datetime.now(timezone.utc) - timedelta(days=30)
    activities = await db.activity.count(
        where={
            "relatedType": "account",
            "relatedId": account_id,
            "createdAt": {"gte": thirty_days_ago},
        }
    )
    score += min(activities * 5, 20)

    # Active opportunities
    opportunities = await db.opportunity.count(
        where={
            "accountId": account_id,
            "status": "OPEN",
            "deletedAt": None,
        }
    )
    score += min(opportunities * 10, 20)

    score = max(0, min(100, score))
    return score


async def update_health_score(db: Prisma, account_id: str) -> dict:
    existing = await repo.find_by_id(db, account_id)
    if not existing:
        raise NotFoundError(f"Account {account_id} not found")
    score = await compute_health_score(db, account_id)
    account = await repo.update(db, account_id, {"healthScore": score})
    return _account_to_dict(account)


async def get_account_360(db: Prisma, account_id: str) -> dict:
    """Aggregate all related data for Account 360 view."""
    account = await repo.find_by_id(db, account_id)
    if not account:
        raise NotFoundError(f"Account {account_id} not found")

    # Contacts
    contacts_raw = await db.contactaccount.find_many(
        where={"accountId": account_id},
        include={"contact": True},
    )
    contacts = []
    for ca in contacts_raw:
        if ca.contact:
            c = ca.contact
            contacts.append({
                "id": c.id,
                "firstName": c.firstName,
                "lastName": c.lastName,
                "email": c.email,
                "phone": c.phone if hasattr(c, "phone") else None,
                "isPrimary": ca.isPrimary,
            })

    # Deals / Opportunities
    opps_raw = await db.opportunity.find_many(
        where={"accountId": account_id, "deletedAt": None},
        order={"createdAt": "desc"},
        take=10,
    )
    deals = []
    for o in opps_raw:
        deals.append({
            "id": o.id,
            "title": o.title,
            "value": str(o.value) if o.value is not None else None,
            "status": o.status.value if hasattr(o.status, "value") else str(o.status),
            "closeDate": o.closeDate,
        })

    # Tickets
    tickets_raw = await db.ticket.find_many(
        where={"accountId": account_id, "deletedAt": None},
        order={"createdAt": "desc"},
        take=10,
    )
    tickets = []
    for t in tickets_raw:
        tickets.append({
            "id": t.id,
            "number": t.number,
            "subject": t.subject if hasattr(t, "subject") else None,
            "status": t.status.value if hasattr(t.status, "value") else str(t.status),
            "priority": t.priority.value if hasattr(t.priority, "value") else str(t.priority),
        })

    # Contracts
    contracts_raw = await db.contract.find_many(
        where={"accountId": account_id, "deletedAt": None},
        order={"createdAt": "desc"},
        take=10,
    )
    contracts = []
    for c in contracts_raw:
        contracts.append({
            "id": c.id,
            "number": c.number,
            "status": c.status.value if hasattr(c.status, "value") else str(c.status),
            "startDate": c.startDate,
            "endDate": c.endDate,
        })

    # Activities (polymorphic)
    activities_raw = await db.activity.find_many(
        where={"relatedType": "account", "relatedId": account_id},
        order={"createdAt": "desc"},
        take=20,
    )
    activities = []
    for a in activities_raw:
        activities.append({
            "id": a.id,
            "type": a.type.value if hasattr(a.type, "value") else str(a.type),
            "subject": a.subject,
            "createdAt": a.createdAt,
        })

    return {
        "account": _account_to_dict(account),
        "contacts": contacts,
        "deals": deals,
        "tickets": tickets,
        "contracts": contracts,
        "activities": activities,
    }
