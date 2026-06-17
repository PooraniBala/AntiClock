"""Campaign module — FastAPI router (CAMP-3..7)."""
from __future__ import annotations
from typing import Optional

from fastapi import APIRouter, Depends, Query, Request
from prisma.models import User

from app.db.client import get_db
from app.modules.auth.dependencies import require_auth, require_role
from .schemas import (
    CampaignCreate, CampaignUpdate, CampaignOut, CampaignWithMetricsOut,
    AudienceSegmentCreate, AudienceSegmentUpdate, AudienceSegmentOut,
    CampaignMetricCreate, CampaignMetricOut,
    EventCreate, EventUpdate, EventOut,
    AttributionCreate, AttributionOut, ROIOut,
)
from . import service

router = APIRouter(prefix="/api/v1/campaigns", tags=["Campaigns"])


def _ok(data=None, meta=None) -> dict:
    return {"data": data, "error": None, "meta": meta or {}}


# ── Campaign CRUD ─────────────────────────────────────────────────────────────

@router.post("", status_code=201)
async def create_campaign(
    payload: CampaignCreate,
    request: Request,
    current_user: User = Depends(require_role("Marketing", "Admin", "super_admin")),
):
    db = get_db()
    campaign = await service.create_campaign(
        db, payload, actor_id=current_user.id, ip=request.client.host if request.client else None
    )
    return _ok(CampaignOut.model_validate(campaign).model_dump(), {"created": True})


@router.get("")
async def list_campaigns(
    status: Optional[str] = Query(None),
    type: Optional[str] = Query(None, alias="type"),
    skip: int = Query(0, ge=0),
    take: int = Query(50, ge=1, le=200),
    current_user: User = Depends(require_auth),
):
    db = get_db()
    campaigns = await service.list_campaigns(db, status=status, type_=type, skip=skip, take=take)
    total = len(campaigns)
    return _ok(
        [CampaignOut.model_validate(c).model_dump() for c in campaigns],
        {"skip": skip, "take": take, "total": total},
    )


@router.get("/{campaign_id}")
async def get_campaign(
    campaign_id: str,
    current_user: User = Depends(require_auth),
):
    db = get_db()
    campaign = await service.get_campaign(db, campaign_id)
    return _ok(CampaignWithMetricsOut.model_validate(campaign).model_dump())


@router.patch("/{campaign_id}")
async def update_campaign(
    campaign_id: str,
    payload: CampaignUpdate,
    request: Request,
    current_user: User = Depends(require_role("Marketing", "Admin", "super_admin")),
):
    db = get_db()
    campaign = await service.update_campaign(
        db, campaign_id, payload, actor_id=current_user.id, ip=request.client.host if request.client else None
    )
    return _ok(CampaignOut.model_validate(campaign).model_dump())


@router.delete("/{campaign_id}", status_code=200)
async def delete_campaign(
    campaign_id: str,
    request: Request,
    current_user: User = Depends(require_role("Admin", "super_admin")),
):
    db = get_db()
    await service.delete_campaign(
        db, campaign_id, actor_id=current_user.id, ip=request.client.host if request.client else None
    )
    return _ok(None, {"deleted": True})


# ── Segments ──────────────────────────────────────────────────────────────────

@router.post("/{campaign_id}/segments", status_code=201)
async def create_segment(
    campaign_id: str,
    payload: AudienceSegmentCreate,
    request: Request,
    current_user: User = Depends(require_role("Marketing", "Admin", "super_admin")),
):
    db = get_db()
    seg = await service.create_segment(
        db, campaign_id, payload, actor_id=current_user.id, ip=request.client.host if request.client else None
    )
    return _ok(AudienceSegmentOut.model_validate(seg).model_dump(), {"created": True})


@router.get("/{campaign_id}/segments")
async def list_segments(
    campaign_id: str,
    current_user: User = Depends(require_auth),
):
    db = get_db()
    segs = await service.list_segments(db, campaign_id)
    return _ok([AudienceSegmentOut.model_validate(s).model_dump() for s in segs])


@router.patch("/segments/{segment_id}")
async def update_segment(
    segment_id: str,
    payload: AudienceSegmentUpdate,
    request: Request,
    current_user: User = Depends(require_role("Marketing", "Admin", "super_admin")),
):
    db = get_db()
    seg = await service.update_segment(
        db, segment_id, payload, actor_id=current_user.id, ip=request.client.host if request.client else None
    )
    return _ok(AudienceSegmentOut.model_validate(seg).model_dump())


@router.delete("/segments/{segment_id}")
async def delete_segment(
    segment_id: str,
    request: Request,
    current_user: User = Depends(require_role("Marketing", "Admin", "super_admin")),
):
    db = get_db()
    await service.delete_segment(
        db, segment_id, actor_id=current_user.id, ip=request.client.host if request.client else None
    )
    return _ok(None, {"deleted": True})


# ── Metrics ───────────────────────────────────────────────────────────────────

@router.post("/metrics", status_code=201)
async def ingest_metric(
    payload: CampaignMetricCreate,
    request: Request,
    current_user: User = Depends(require_role("Marketing", "Admin", "super_admin")),
):
    db = get_db()
    metric = await service.ingest_metric(
        db, payload, actor_id=current_user.id, ip=request.client.host if request.client else None
    )
    out = CampaignMetricOut.model_validate(metric)
    rates = service._compute_rates(out.sent, out.opened, out.clicked, out.conversions)
    out_dict = out.model_dump()
    out_dict.update(rates)
    return _ok(out_dict, {"created": True})


@router.get("/{campaign_id}/metrics")
async def get_performance(
    campaign_id: str,
    current_user: User = Depends(require_auth),
):
    db = get_db()
    perf = await service.get_performance(db, campaign_id)
    return _ok(perf)


# ── Drip sequences ────────────────────────────────────────────────────────────

@router.post("/{campaign_id}/drip-steps", status_code=201)
async def schedule_drip_step(
    campaign_id: str,
    step_order: int = Query(..., ge=1),
    delay_days: int = Query(default=0, ge=0),
    trigger_condition: Optional[str] = Query(None),
    request: Request = None,
    current_user: User = Depends(require_role("Marketing", "Admin", "super_admin")),
):
    db = get_db()
    result = await service.schedule_drip_step(
        db, campaign_id, step_order, delay_days, trigger_condition,
        actor_id=current_user.id, ip=request.client.host if request and request.client else None
    )
    return _ok(result, {"created": True})


# ── Events ────────────────────────────────────────────────────────────────────

@router.post("/events", status_code=201)
async def create_event(
    payload: EventCreate,
    request: Request,
    current_user: User = Depends(require_role("Marketing", "Admin", "super_admin")),
):
    db = get_db()
    event = await service.create_event(
        db, payload, actor_id=current_user.id, ip=request.client.host if request.client else None
    )
    return _ok(EventOut.model_validate(event).model_dump(), {"created": True})


@router.get("/events")
async def list_events(
    campaign_id: Optional[str] = Query(None),
    current_user: User = Depends(require_auth),
):
    db = get_db()
    events = await service.list_events(db, campaign_id)
    return _ok([EventOut.model_validate(e).model_dump() for e in events])


@router.get("/events/{event_id}")
async def get_event(
    event_id: str,
    current_user: User = Depends(require_auth),
):
    db = get_db()
    event = await service.get_event(db, event_id)
    return _ok(EventOut.model_validate(event).model_dump())


@router.get("/events/{event_id}/capacity")
async def get_event_capacity(
    event_id: str,
    current_user: User = Depends(require_auth),
):
    db = get_db()
    capacity = await service.get_event_capacity(db, event_id)
    return _ok(capacity)


@router.patch("/events/{event_id}")
async def update_event(
    event_id: str,
    payload: EventUpdate,
    request: Request,
    current_user: User = Depends(require_role("Marketing", "Admin", "super_admin")),
):
    db = get_db()
    event = await service.update_event(
        db, event_id, payload, actor_id=current_user.id, ip=request.client.host if request.client else None
    )
    return _ok(EventOut.model_validate(event).model_dump())


@router.delete("/events/{event_id}")
async def delete_event(
    event_id: str,
    request: Request,
    current_user: User = Depends(require_role("Marketing", "Admin", "super_admin")),
):
    db = get_db()
    await service.delete_event(
        db, event_id, actor_id=current_user.id, ip=request.client.host if request.client else None
    )
    return _ok(None, {"deleted": True})


# ── ROI Attribution ───────────────────────────────────────────────────────────

@router.post("/attributions", status_code=201)
async def create_attribution(
    payload: AttributionCreate,
    request: Request,
    current_user: User = Depends(require_role("Marketing", "Admin", "super_admin")),
):
    db = get_db()
    attr = await service.create_attribution(
        db, payload, actor_id=current_user.id, ip=request.client.host if request.client else None
    )
    return _ok(AttributionOut.model_validate(attr).model_dump(), {"created": True})


@router.get("/{campaign_id}/roi")
async def get_roi(
    campaign_id: str,
    current_user: User = Depends(require_auth),
):
    db = get_db()
    roi = await service.get_roi(db, campaign_id)
    return _ok(roi)
