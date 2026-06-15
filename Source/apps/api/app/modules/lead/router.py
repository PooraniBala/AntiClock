"""Lead router — /api/v1/leads endpoints (LEAD-3/4/5/6/7/8/9)."""
from __future__ import annotations

from typing import Optional

from fastapi import APIRouter, Depends, Query, Request
from prisma.models import User

from app.db.client import get_db
from app.modules.auth.dependencies import require_auth, require_role
from .schemas import (
    LeadCreateRequest,
    LeadUpdateRequest,
    LeadCaptureRequest,
    QualifyRequest,
    ConvertLeadRequest,
    MergeLeadsRequest,
    LeadScoreRuleCreate,
)
from . import service

router = APIRouter(prefix="/api/v1/leads", tags=["leads"])

SALES_ROLES = ("ADMIN", "SUPER_ADMIN", "SALES_MANAGER", "SALES_REP", "MARKETING")
WRITE_ROLES = ("ADMIN", "SUPER_ADMIN", "SALES_MANAGER", "SALES_REP", "MARKETING")
ADMIN_ROLES = ("ADMIN", "SUPER_ADMIN", "SALES_MANAGER")


def _envelope(data=None, error=None, meta=None):
    return {"data": data, "error": error, "meta": meta}


def _lead_to_dict(lead) -> dict:
    return {
        "id": str(lead.id),
        "first_name": lead.firstName,
        "last_name": lead.lastName,
        "email": lead.email,
        "phone": lead.phone,
        "company": lead.company,
        "job_title": lead.jobTitle,
        "source": str(lead.source),
        "status": str(lead.status),
        "qualification_stage": str(lead.qualificationStage),
        "score": lead.score,
        "estimated_value": str(lead.estimatedValue) if lead.estimatedValue else None,
        "notes": lead.notes,
        "owner_id": str(lead.ownerId) if lead.ownerId else None,
        "team_id": str(lead.teamId) if lead.teamId else None,
        "utm_source": lead.utmSource,
        "utm_medium": lead.utmMedium,
        "utm_campaign": lead.utmCampaign,
        "utm_term": lead.utmTerm,
        "utm_content": lead.utmContent,
        "converted_at": lead.convertedAt.isoformat() if lead.convertedAt else None,
        "disqualified_reason": lead.disqualifiedReason,
        "created_at": lead.createdAt.isoformat(),
        "updated_at": lead.updatedAt.isoformat(),
    }


# ── List & Get ───────────────────────────────────────────────────────────────

@router.get("")
async def list_leads(
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    status: Optional[str] = Query(None),
    source: Optional[str] = Query(None),
    owner_id: Optional[str] = Query(None),
    search: Optional[str] = Query(None),
    current_user: User = Depends(require_role(*SALES_ROLES)),
):
    db = get_db()
    items, total = await service.list_leads(
        db, page=page, page_size=page_size,
        status=status, source=source, owner_id=owner_id, search=search,
    )
    return _envelope(
        data=[_lead_to_dict(l) for l in items],
        meta={"total": total, "page": page, "page_size": page_size},
    )


@router.get("/stats")
async def lead_stats(current_user: User = Depends(require_role(*SALES_ROLES))):
    db = get_db()
    rows = await service.repo.get_lead_count_by_status(db)
    return _envelope(data=rows)


@router.get("/{lead_id}")
async def get_lead(lead_id: str, current_user: User = Depends(require_role(*SALES_ROLES))):
    db = get_db()
    lead = await service.get_lead(db, lead_id)
    return _envelope(data=_lead_to_dict(lead))


# ── Create ───────────────────────────────────────────────────────────────────

@router.post("", status_code=201)
async def create_lead(
    body: LeadCreateRequest,
    request: Request,
    current_user: User = Depends(require_role(*WRITE_ROLES)),
):
    db = get_db()
    lead = await service.create_lead(
        db, body.model_dump(), actor_id=str(current_user.id),
        ip=request.client.host if request.client else None,
    )
    return _envelope(data=_lead_to_dict(lead))


# ── Update ───────────────────────────────────────────────────────────────────

@router.patch("/{lead_id}")
async def update_lead(
    lead_id: str,
    body: LeadUpdateRequest,
    request: Request,
    current_user: User = Depends(require_role(*WRITE_ROLES)),
):
    db = get_db()
    lead = await service.update_lead(
        db, lead_id, body.model_dump(exclude_none=True),
        actor_id=str(current_user.id),
        ip=request.client.host if request.client else None,
    )
    return _envelope(data=_lead_to_dict(lead))


# ── Delete ───────────────────────────────────────────────────────────────────

@router.delete("/{lead_id}", status_code=204)
async def delete_lead(
    lead_id: str,
    request: Request,
    current_user: User = Depends(require_role(*ADMIN_ROLES)),
):
    db = get_db()
    await service.delete_lead(
        db, lead_id,
        actor_id=str(current_user.id),
        ip=request.client.host if request.client else None,
    )
    return None


# ── LEAD-4: Capture ──────────────────────────────────────────────────────────

@router.post("/capture", status_code=201)
async def capture_lead(
    body: LeadCaptureRequest,
    request: Request,
    current_user: User = Depends(require_auth),
):
    db = get_db()
    lead = await service.capture_lead(
        db, body.model_dump(),
        actor_id=str(current_user.id),
        ip=request.client.host if request.client else None,
    )
    return _envelope(data=_lead_to_dict(lead))


# ── LEAD-5: Duplicates ───────────────────────────────────────────────────────

@router.get("/{lead_id}/duplicates")
async def get_duplicates(lead_id: str, current_user: User = Depends(require_role(*SALES_ROLES))):
    db = get_db()
    dupes = await service.find_duplicates(db, lead_id)
    return _envelope(data=[_lead_to_dict(d) for d in dupes])


@router.post("/merge")
async def merge_leads(
    body: MergeLeadsRequest,
    request: Request,
    current_user: User = Depends(require_role(*ADMIN_ROLES)),
):
    db = get_db()
    lead = await service.merge_leads(
        db, body.primary_id, body.duplicate_id,
        actor_id=str(current_user.id),
        ip=request.client.host if request.client else None,
    )
    return _envelope(data=_lead_to_dict(lead))


# ── LEAD-6: Score breakdown ───────────────────────────────────────────────────

@router.get("/{lead_id}/score")
async def get_score(lead_id: str, current_user: User = Depends(require_role(*SALES_ROLES))):
    db = get_db()
    breakdown = await service.get_score_breakdown(db, lead_id)
    return _envelope(data=breakdown)


# ── LEAD-7: Qualify ───────────────────────────────────────────────────────────

@router.post("/{lead_id}/qualify")
async def qualify_lead(
    lead_id: str,
    body: QualifyRequest,
    request: Request,
    current_user: User = Depends(require_role(*WRITE_ROLES)),
):
    db = get_db()
    bant = {
        "budget": body.bant_budget,
        "authority": body.bant_authority,
        "need": body.bant_need,
        "timeline": body.bant_timeline,
    }
    lead = await service.qualify_lead(
        db, lead_id, body.stage.value, bant=bant, notes=body.notes,
        actor_id=str(current_user.id),
        ip=request.client.host if request.client else None,
    )
    return _envelope(data=_lead_to_dict(lead))


# ── LEAD-8: Assign ────────────────────────────────────────────────────────────

@router.post("/{lead_id}/assign")
async def assign_lead(
    lead_id: str,
    owner_id: str = Query(...),
    request: Request = None,
    current_user: User = Depends(require_role(*ADMIN_ROLES)),
):
    db = get_db()
    lead = await service.assign_lead(
        db, lead_id, owner_id,
        actor_id=str(current_user.id),
        ip=request.client.host if request.client else None,
    )
    return _envelope(data=_lead_to_dict(lead))


# ── LEAD-9: Convert ───────────────────────────────────────────────────────────

@router.post("/{lead_id}/convert")
async def convert_lead(
    lead_id: str,
    body: ConvertLeadRequest,
    request: Request,
    current_user: User = Depends(require_role(*WRITE_ROLES)),
):
    db = get_db()
    result = await service.convert_lead(
        db, lead_id,
        account_name=body.account_name,
        opportunity_name=body.opportunity_name,
        estimated_value=body.estimated_value,
        actor_id=str(current_user.id),
        ip=request.client.host if request.client else None,
    )
    return _envelope(data=result)


# ── Score rules ───────────────────────────────────────────────────────────────

@router.post("/score-rules", status_code=201)
async def create_score_rule(
    body: LeadScoreRuleCreate,
    current_user: User = Depends(require_role(*ADMIN_ROLES)),
):
    db = get_db()
    rule = await service.create_score_rule(
        db, body.model_dump(), actor_id=str(current_user.id)
    )
    return _envelope(data={"id": str(rule.id), "name": rule.name, "points": rule.points})
