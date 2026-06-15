"""SLA Management — repository layer (SLA-1, SLA-3, SLA-4, SLA-6)."""
from __future__ import annotations

from datetime import datetime, timezone
from typing import Optional, List, Dict, Any

from prisma import Prisma


# ── SLA Policy CRUD ───────────────────────────────────────────────────────────

async def create_sla_policy(
    db: Prisma,
    name: str,
    priority: str,
    first_response_hours: int,
    resolution_hours: int,
    account_tier: Optional[str] = None,
    business_hours_only: bool = True,
    is_active: bool = True,
) -> Dict[str, Any]:
    policy = await db.slapolicy.create(
        data={
            "name": name,
            "priority": priority,
            "accountTier": account_tier,
            "firstResponseHours": first_response_hours,
            "resolutionHours": resolution_hours,
            "businessHoursOnly": business_hours_only,
            "isActive": is_active,
        }
    )
    return _policy_to_dict(policy)


async def list_sla_policies(
    db: Prisma,
    active_only: bool = False,
) -> List[Dict[str, Any]]:
    where: Dict[str, Any] = {}
    if active_only:
        where["isActive"] = True
    policies = await db.slapolicy.find_many(where=where, order={"priority": "asc"})
    return [_policy_to_dict(p) for p in policies]


async def get_sla_policy(db: Prisma, policy_id: str) -> Optional[Dict[str, Any]]:
    policy = await db.slapolicy.find_unique(where={"id": policy_id})
    return _policy_to_dict(policy) if policy else None


async def get_policy_for_ticket(
    db: Prisma, priority: str, account_tier: Optional[str]
) -> Optional[Dict[str, Any]]:
    """Find best matching SLA policy: tier-specific first, then catch-all."""
    if account_tier:
        policy = await db.slapolicy.find_first(
            where={"priority": priority, "accountTier": account_tier, "isActive": True}
        )
        if policy:
            return _policy_to_dict(policy)
    # Fall back to catch-all (null accountTier)
    policy = await db.slapolicy.find_first(
        where={"priority": priority, "accountTier": None, "isActive": True}
    )
    return _policy_to_dict(policy) if policy else None


async def update_sla_policy(
    db: Prisma, policy_id: str, data: Dict[str, Any]
) -> Optional[Dict[str, Any]]:
    policy = await db.slapolicy.update(where={"id": policy_id}, data=data)
    return _policy_to_dict(policy) if policy else None


async def delete_sla_policy(db: Prisma, policy_id: str) -> bool:
    await db.slapolicy.delete(where={"id": policy_id})
    return True


# ── SLA Tracker CRUD ──────────────────────────────────────────────────────────

async def create_sla_tracker(
    db: Prisma,
    ticket_id: str,
    sla_policy_id: Optional[str],
    first_response_due: Optional[datetime],
    resolution_due: Optional[datetime],
) -> Dict[str, Any]:
    tracker = await db.slatracker.create(
        data={
            "ticketId": ticket_id,
            "slaPolicyId": sla_policy_id,
            "firstResponseDue": first_response_due,
            "resolutionDue": resolution_due,
            "status": "PENDING",
        }
    )
    return _tracker_to_dict(tracker)


async def get_tracker_by_ticket(db: Prisma, ticket_id: str) -> Optional[Dict[str, Any]]:
    tracker = await db.slatracker.find_unique(where={"ticketId": ticket_id})
    return _tracker_to_dict(tracker) if tracker else None


async def get_tracker(db: Prisma, tracker_id: str) -> Optional[Dict[str, Any]]:
    tracker = await db.slatracker.find_unique(where={"id": tracker_id})
    return _tracker_to_dict(tracker) if tracker else None


async def update_sla_tracker(
    db: Prisma, tracker_id: str, data: Dict[str, Any]
) -> Optional[Dict[str, Any]]:
    tracker = await db.slatracker.update(where={"id": tracker_id}, data=data)
    return _tracker_to_dict(tracker) if tracker else None


async def list_approaching_breach(
    db: Prisma, threshold_minutes: int = 60
) -> List[Dict[str, Any]]:
    """Return trackers that are PENDING and due within threshold_minutes."""
    now = datetime.now(timezone.utc)
    # We fetch PENDING trackers; filtering in Python for simplicity
    trackers = await db.slatracker.find_many(where={"status": "PENDING"})
    result = []
    for t in trackers:
        if t.resolutionDue:
            diff = (t.resolutionDue - now).total_seconds() / 60
            if 0 < diff <= threshold_minutes:
                result.append(_tracker_to_dict(t))
    return result


async def list_breached(db: Prisma) -> List[Dict[str, Any]]:
    """Return trackers that are overdue but still PENDING."""
    now = datetime.now(timezone.utc)
    trackers = await db.slatracker.find_many(where={"status": "PENDING"})
    result = []
    for t in trackers:
        if t.resolutionDue and t.resolutionDue < now:
            result.append(_tracker_to_dict(t))
    return result


async def get_compliance_data(db: Prisma) -> List[Dict[str, Any]]:
    """Aggregate SLA compliance by priority and accountTier via join."""
    trackers = await db.slatracker.find_many(
        include={"slaPolicy": True, "ticket": True}
    )
    return [_tracker_to_dict(t) for t in trackers]


# ── Private helpers ───────────────────────────────────────────────────────────

def _policy_to_dict(p) -> Dict[str, Any]:
    return {
        "id": p.id,
        "name": p.name,
        "priority": p.priority.value if hasattr(p.priority, "value") else p.priority,
        "accountTier": p.accountTier.value if p.accountTier and hasattr(p.accountTier, "value") else p.accountTier,
        "firstResponseHours": p.firstResponseHours,
        "resolutionHours": p.resolutionHours,
        "businessHoursOnly": p.businessHoursOnly,
        "isActive": p.isActive,
        "createdAt": p.createdAt,
        "updatedAt": p.updatedAt,
    }


def _tracker_to_dict(t) -> Dict[str, Any]:
    return {
        "id": t.id,
        "ticketId": t.ticketId,
        "slaPolicyId": t.slaPolicyId,
        "firstResponseDue": t.firstResponseDue,
        "resolutionDue": t.resolutionDue,
        "firstResponseMet": t.firstResponseMet,
        "resolutionMet": t.resolutionMet,
        "status": t.status.value if hasattr(t.status, "value") else t.status,
        "breachedAt": t.breachedAt,
        "createdAt": t.createdAt,
        "updatedAt": t.updatedAt,
    }
