"""SLA Management — service layer (SLA-3, SLA-4, SLA-5, SLA-6)."""
from __future__ import annotations

import logging
from datetime import datetime, timezone, timedelta
from typing import Optional, List, Dict, Any

from prisma import Prisma

from app.core.errors import NotFoundError
from app.modules.auth.audit import audit_service
from . import repository as repo
from .schemas import (
    SLAPolicyCreate,
    SLAPolicyUpdate,
    SLAComplianceReport,
    SLAComplianceEntry,
    EscalationEvent,
)

logger = logging.getLogger(__name__)

# Business hours: Mon–Fri 09:00–18:00 IST (UTC+5:30)
BUSINESS_HOURS_START = 9
BUSINESS_HOURS_END = 18
IST_OFFSET = timedelta(hours=5, minutes=30)

_escalated_trackers: set[str] = set()  # In-memory guard for double-escalation


# ── SLA Policy service ────────────────────────────────────────────────────────

async def create_policy(
    db: Prisma,
    payload: SLAPolicyCreate,
    actor_id: str,
    ip: Optional[str] = None,
) -> Dict[str, Any]:
    policy = await repo.create_sla_policy(
        db,
        name=payload.name,
        priority=payload.priority,
        first_response_hours=payload.firstResponseHours,
        resolution_hours=payload.resolutionHours,
        account_tier=payload.accountTier,
        business_hours_only=payload.businessHoursOnly,
        is_active=payload.isActive,
    )
    await audit_service.record_audit(
        db,
        actor_id=actor_id,
        action="CREATE",
        resource="SLAPolicy",
        record_id=policy["id"],
        changes={"after": policy},
        ip_address=ip,
    )
    return policy


async def list_policies(db: Prisma, active_only: bool = False) -> List[Dict[str, Any]]:
    return await repo.list_sla_policies(db, active_only=active_only)


async def get_policy(db: Prisma, policy_id: str) -> Dict[str, Any]:
    policy = await repo.get_sla_policy(db, policy_id)
    if not policy:
        raise NotFoundError(f"SLAPolicy {policy_id} not found")
    return policy


async def update_policy(
    db: Prisma,
    policy_id: str,
    payload: SLAPolicyUpdate,
    actor_id: str,
    ip: Optional[str] = None,
) -> Dict[str, Any]:
    existing = await repo.get_sla_policy(db, policy_id)
    if not existing:
        raise NotFoundError(f"SLAPolicy {policy_id} not found")
    data = payload.model_dump(exclude_none=True)
    updated = await repo.update_sla_policy(db, policy_id, data)
    await audit_service.record_audit(
        db,
        actor_id=actor_id,
        action="UPDATE",
        resource="SLAPolicy",
        record_id=policy_id,
        changes={"before": existing, "after": updated},
        ip_address=ip,
    )
    return updated


async def delete_policy(
    db: Prisma, policy_id: str, actor_id: str, ip: Optional[str] = None
) -> None:
    existing = await repo.get_sla_policy(db, policy_id)
    if not existing:
        raise NotFoundError(f"SLAPolicy {policy_id} not found")
    await repo.delete_sla_policy(db, policy_id)
    await audit_service.record_audit(
        db,
        actor_id=actor_id,
        action="DELETE",
        resource="SLAPolicy",
        record_id=policy_id,
        changes={"before": existing},
        ip_address=ip,
    )


# ── SLA Tracker service ───────────────────────────────────────────────────────

def _compute_due(hours: int, from_dt: datetime, business_hours_only: bool) -> datetime:
    """Compute due datetime adding hours, skipping non-business hours if requested."""
    if not business_hours_only:
        return from_dt + timedelta(hours=hours)

    current = from_dt
    remaining = hours
    while remaining > 0:
        ist_time = current + IST_OFFSET
        weekday = ist_time.weekday()  # 0=Mon, 6=Sun
        hour = ist_time.hour
        if weekday >= 5:
            # Skip to next Monday 09:00 IST
            days_to_monday = 7 - weekday
            current = (current + timedelta(days=days_to_monday)).replace(
                hour=9 - 5, minute=30, second=0, microsecond=0
            ) - IST_OFFSET
            continue
        if hour < BUSINESS_HOURS_START:
            # Jump to start of business day
            current = current.replace(
                hour=BUSINESS_HOURS_START - 5, minute=30, second=0, microsecond=0
            ) - IST_OFFSET
            current = current.replace(
                hour=(BUSINESS_HOURS_START * 60 - 330) // 60 % 24
            )
            # Simpler: add difference to business start
            ist_start = ist_time.replace(hour=BUSINESS_HOURS_START, minute=0, second=0, microsecond=0)
            current = ist_start - IST_OFFSET
            continue
        if hour >= BUSINESS_HOURS_END:
            # Jump to next business day 09:00 IST
            ist_next = (ist_time + timedelta(days=1)).replace(
                hour=BUSINESS_HOURS_START, minute=0, second=0, microsecond=0
            )
            current = ist_next - IST_OFFSET
            continue
        hours_left_today = BUSINESS_HOURS_END - hour
        if remaining <= hours_left_today:
            current = current + timedelta(hours=remaining)
            remaining = 0
        else:
            remaining -= hours_left_today
            ist_next_day = (ist_time + timedelta(days=1)).replace(
                hour=BUSINESS_HOURS_START, minute=0, second=0, microsecond=0
            )
            current = ist_next_day - IST_OFFSET
    return current


async def create_tracker_for_ticket(
    db: Prisma,
    ticket_id: str,
    priority: str,
    account_tier: Optional[str] = None,
) -> Dict[str, Any]:
    """Called when a ticket is created — attaches an SLATracker."""
    policy = await repo.get_policy_for_ticket(db, priority, account_tier)
    now = datetime.now(timezone.utc)
    if policy:
        first_response_due = _compute_due(
            policy["firstResponseHours"], now, policy["businessHoursOnly"]
        )
        resolution_due = _compute_due(
            policy["resolutionHours"], now, policy["businessHoursOnly"]
        )
        policy_id = policy["id"]
    else:
        first_response_due = None
        resolution_due = None
        policy_id = None

    tracker = await repo.create_sla_tracker(
        db,
        ticket_id=ticket_id,
        sla_policy_id=policy_id,
        first_response_due=first_response_due,
        resolution_due=resolution_due,
    )
    return tracker


async def get_tracker_for_ticket(db: Prisma, ticket_id: str) -> Optional[Dict[str, Any]]:
    return await repo.get_tracker_by_ticket(db, ticket_id)


async def mark_first_response(db: Prisma, ticket_id: str) -> Optional[Dict[str, Any]]:
    """Mark first response met/breached when ticket gets first agent reply."""
    tracker = await repo.get_tracker_by_ticket(db, ticket_id)
    if not tracker:
        return None
    now = datetime.now(timezone.utc)
    met = tracker["firstResponseDue"] is None or now <= tracker["firstResponseDue"]
    data: Dict[str, Any] = {"firstResponseMet": met}
    if not met and tracker["status"] == "PENDING":
        data["status"] = "BREACHED"
        data["breachedAt"] = now
    return await repo.update_sla_tracker(db, tracker["id"], data)


async def mark_resolved(db: Prisma, ticket_id: str) -> Optional[Dict[str, Any]]:
    """Mark resolution met/breached when ticket is closed."""
    tracker = await repo.get_tracker_by_ticket(db, ticket_id)
    if not tracker:
        return None
    now = datetime.now(timezone.utc)
    met = tracker["resolutionDue"] is None or now <= tracker["resolutionDue"]
    status = "MET" if met else "BREACHED"
    data: Dict[str, Any] = {
        "resolutionMet": met,
        "status": status,
    }
    if not met:
        data["breachedAt"] = now
    return await repo.update_sla_tracker(db, tracker["id"], data)


# ── Escalation engine (SLA-5) ─────────────────────────────────────────────────

async def run_escalation_scan(
    db: Prisma, threshold_minutes: int = 60
) -> List[EscalationEvent]:
    """
    Scan for SLA trackers approaching breach or already breached.
    Returns list of escalation events (in production these would trigger notifications).
    Prevents double-escalation via in-memory set.
    """
    events: List[EscalationEvent] = []
    now = datetime.now(timezone.utc)

    approaching = await repo.list_approaching_breach(db, threshold_minutes)
    breached = await repo.list_breached(db)

    for t in approaching:
        tid = t["id"]
        if tid in _escalated_trackers:
            continue
        _escalated_trackers.add(tid)
        events.append(
            EscalationEvent(
                trackerId=tid,
                ticketId=t["ticketId"],
                reason=f"SLA resolution due in ≤{threshold_minutes} minutes",
                escalatedAt=now,
            )
        )
        logger.warning(
            "SLA approaching breach: tracker=%s ticket=%s", tid, t["ticketId"]
        )

    for t in breached:
        tid = t["id"]
        if tid in _escalated_trackers:
            continue
        _escalated_trackers.add(tid)
        # Mark breached in DB
        await repo.update_sla_tracker(
            db, tid, {"status": "BREACHED", "breachedAt": now}
        )
        events.append(
            EscalationEvent(
                trackerId=tid,
                ticketId=t["ticketId"],
                reason="SLA resolution deadline exceeded",
                escalatedAt=now,
            )
        )
        logger.error(
            "SLA BREACHED: tracker=%s ticket=%s", tid, t["ticketId"]
        )

    return events


def reset_escalation_state() -> None:
    """Reset in-memory escalation tracking (used in tests)."""
    _escalated_trackers.clear()


# ── Compliance report (SLA-6) ─────────────────────────────────────────────────

async def get_compliance_report(db: Prisma) -> SLAComplianceReport:
    """Aggregate SLA compliance metrics by priority and account tier."""
    trackers = await repo.get_compliance_data(db)

    bucket: Dict[tuple, Dict[str, int]] = {}
    for t in trackers:
        # Determine priority and tier from joined policy
        policy = getattr(t.get("slaPolicy", None), "__dict__", None)
        priority = "UNKNOWN"
        tier = None
        if hasattr(t, "slaPolicy") and t.get("slaPolicy"):
            sp = t["slaPolicy"]
            priority = sp.get("priority", "UNKNOWN") if isinstance(sp, dict) else getattr(sp, "priority", "UNKNOWN")
            tier = sp.get("accountTier") if isinstance(sp, dict) else getattr(sp, "accountTier", None)

        key = (str(priority), str(tier) if tier else None)
        if key not in bucket:
            bucket[key] = {"total": 0, "met": 0, "breached": 0, "pending": 0}
        bucket[key]["total"] += 1
        status = t.get("status", "PENDING")
        if status == "MET":
            bucket[key]["met"] += 1
        elif status == "BREACHED":
            bucket[key]["breached"] += 1
        else:
            bucket[key]["pending"] += 1

    entries = []
    total_met = 0
    total_breached = 0
    total_all = 0
    for (priority, tier), counts in bucket.items():
        rate = (counts["met"] / counts["total"] * 100) if counts["total"] > 0 else 0.0
        entries.append(
            SLAComplianceEntry(
                priority=priority,
                accountTier=tier,
                total=counts["total"],
                met=counts["met"],
                breached=counts["breached"],
                pending=counts["pending"],
                complianceRate=round(rate, 2),
            )
        )
        total_met += counts["met"]
        total_breached += counts["breached"]
        total_all += counts["total"]

    overall_rate = (total_met / total_all * 100) if total_all > 0 else 0.0
    return SLAComplianceReport(
        entries=entries,
        totalTickets=total_all,
        totalMet=total_met,
        totalBreached=total_breached,
        overallComplianceRate=round(overall_rate, 2),
    )
