"""SLA Management — router (SLA-3, SLA-4, SLA-5, SLA-6)."""
from __future__ import annotations

from fastapi import APIRouter, Depends, Query, Request
from prisma.models import User

from app.db.client import get_db
from app.modules.auth.dependencies import require_auth, require_role
from .schemas import SLAPolicyCreate, SLAPolicyUpdate
from . import service

router = APIRouter(prefix="/api/v1/sla", tags=["sla"])

ADMIN_ROLES = ("ADMIN", "SUPER_ADMIN")
SUPPORT_ROLES = ("ADMIN", "SUPER_ADMIN", "SUPPORT_MANAGER", "SUPPORT_AGENT")


def _envelope(data=None, error=None, meta=None):
    return {"data": data, "error": error, "meta": meta}


# ── SLA Policy endpoints ──────────────────────────────────────────────────────

@router.get("/policies")
async def list_policies(
    active_only: bool = Query(False),
    db=Depends(get_db),
    current_user: User = Depends(require_auth),
):
    """List all SLA policies. Accessible to all authenticated users."""
    policies = await service.list_policies(db, active_only=active_only)
    return _envelope(data=policies, meta={"total": len(policies)})


@router.post("/policies", status_code=201)
async def create_policy(
    payload: SLAPolicyCreate,
    request: Request,
    db=Depends(get_db),
    current_user: User = Depends(require_role(*ADMIN_ROLES)),
):
    """Create SLA policy — Admin only."""
    policy = await service.create_policy(
        db, payload, actor_id=current_user.id, ip=request.client.host if request.client else None
    )
    return _envelope(data=policy)


@router.get("/policies/{policy_id}")
async def get_policy(
    policy_id: str,
    db=Depends(get_db),
    current_user: User = Depends(require_auth),
):
    policy = await service.get_policy(db, policy_id)
    return _envelope(data=policy)


@router.patch("/policies/{policy_id}")
async def update_policy(
    policy_id: str,
    payload: SLAPolicyUpdate,
    request: Request,
    db=Depends(get_db),
    current_user: User = Depends(require_role(*ADMIN_ROLES)),
):
    """Update SLA policy — Admin only."""
    policy = await service.update_policy(
        db, policy_id, payload, actor_id=current_user.id,
        ip=request.client.host if request.client else None
    )
    return _envelope(data=policy)


@router.delete("/policies/{policy_id}", status_code=204)
async def delete_policy(
    policy_id: str,
    request: Request,
    db=Depends(get_db),
    current_user: User = Depends(require_role(*ADMIN_ROLES)),
):
    """Delete SLA policy — Admin only."""
    await service.delete_policy(
        db, policy_id, actor_id=current_user.id,
        ip=request.client.host if request.client else None
    )
    return None


# ── SLA Tracker endpoints ─────────────────────────────────────────────────────

@router.get("/trackers/ticket/{ticket_id}")
async def get_tracker_for_ticket(
    ticket_id: str,
    db=Depends(get_db),
    current_user: User = Depends(require_auth),
):
    """Get SLA tracker for a specific ticket."""
    tracker = await service.get_tracker_for_ticket(db, ticket_id)
    return _envelope(data=tracker)


@router.post("/trackers/ticket/{ticket_id}/first-response")
async def mark_first_response(
    ticket_id: str,
    db=Depends(get_db),
    current_user: User = Depends(require_role(*SUPPORT_ROLES)),
):
    """Record first response on a ticket, updating SLA tracker."""
    tracker = await service.mark_first_response(db, ticket_id)
    return _envelope(data=tracker)


@router.post("/trackers/ticket/{ticket_id}/resolve")
async def mark_resolved(
    ticket_id: str,
    db=Depends(get_db),
    current_user: User = Depends(require_role(*SUPPORT_ROLES)),
):
    """Mark ticket as resolved, computing resolution SLA met/breach."""
    tracker = await service.mark_resolved(db, ticket_id)
    return _envelope(data=tracker)


# ── Escalation scan endpoint ──────────────────────────────────────────────────

@router.post("/escalation/scan")
async def run_escalation_scan(
    threshold_minutes: int = Query(60, ge=1),
    db=Depends(get_db),
    current_user: User = Depends(require_role(*ADMIN_ROLES)),
):
    """Trigger escalation scan for approaching/breached SLAs."""
    events = await service.run_escalation_scan(db, threshold_minutes=threshold_minutes)
    return _envelope(data=[e.model_dump() for e in events], meta={"count": len(events)})


# ── Compliance report endpoint ────────────────────────────────────────────────

@router.get("/compliance")
async def get_compliance_report(
    db=Depends(get_db),
    current_user: User = Depends(require_role(*SUPPORT_ROLES)),
):
    """SLA compliance report aggregated by priority and client tier."""
    report = await service.get_compliance_report(db)
    return _envelope(data=report.model_dump())
