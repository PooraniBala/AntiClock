"""Campaign module — service layer (CAMP-3..7)."""
from __future__ import annotations
from datetime import datetime, timezone
from decimal import Decimal
from typing import Any, Dict, Optional

from prisma import Prisma

from app.core.errors import NotFoundError, DomainError
from app.modules.auth.audit import audit_service
from . import repository as repo
from .schemas import (
    CampaignCreate, CampaignUpdate,
    AudienceSegmentCreate, AudienceSegmentUpdate,
    CampaignMetricCreate,
    EventCreate, EventUpdate,
    AttributionCreate,
)


# ── Campaign CRUD ─────────────────────────────────────────────────────────────

async def create_campaign(
    db: Prisma,
    payload: CampaignCreate,
    actor_id: str,
    ip: Optional[str] = None,
):
    data: Dict[str, Any] = payload.model_dump(exclude_none=True)
    campaign = await repo.create_campaign(db, data)
    await audit_service.record_audit(
        db, actor_id=actor_id, action="CREATE", resource="Campaign",
        record_id=campaign.id, ip_address=ip,
    )
    return campaign


async def list_campaigns(
    db: Prisma,
    status: Optional[str] = None,
    type_: Optional[str] = None,
    skip: int = 0,
    take: int = 50,
):
    return await repo.list_campaigns(db, status=status, type_=type_, skip=skip, take=take)


async def get_campaign(db: Prisma, campaign_id: str):
    c = await repo.get_campaign(db, campaign_id)
    if not c or c.deletedAt:
        raise NotFoundError(f"Campaign {campaign_id} not found")
    return c


async def update_campaign(
    db: Prisma,
    campaign_id: str,
    payload: CampaignUpdate,
    actor_id: str,
    ip: Optional[str] = None,
):
    await get_campaign(db, campaign_id)
    data = {k: v for k, v in payload.model_dump().items() if v is not None}
    campaign = await repo.update_campaign(db, campaign_id, data)
    await audit_service.record_audit(
        db, actor_id=actor_id, action="UPDATE", resource="Campaign",
        record_id=campaign_id, ip_address=ip,
    )
    return campaign


async def delete_campaign(
    db: Prisma,
    campaign_id: str,
    actor_id: str,
    ip: Optional[str] = None,
):
    await get_campaign(db, campaign_id)
    await repo.soft_delete_campaign(db, campaign_id)
    await audit_service.record_audit(
        db, actor_id=actor_id, action="DELETE", resource="Campaign",
        record_id=campaign_id, ip_address=ip,
    )


# ── Segments ──────────────────────────────────────────────────────────────────

async def create_segment(
    db: Prisma,
    campaign_id: str,
    payload: AudienceSegmentCreate,
    actor_id: str,
    ip: Optional[str] = None,
):
    await get_campaign(db, campaign_id)
    member_count = payload.memberCount
    if member_count == 0 and payload.criteria:
        member_count = await repo.resolve_segment_members(db, dict(payload.criteria))
    data = payload.model_dump(exclude_none=False)
    data["memberCount"] = member_count
    seg = await repo.create_segment(db, campaign_id, data)
    await audit_service.record_audit(
        db, actor_id=actor_id, action="CREATE", resource="AudienceSegment",
        record_id=seg.id, ip_address=ip,
    )
    return seg


async def list_segments(db: Prisma, campaign_id: str):
    return await repo.list_segments(db, campaign_id)


async def update_segment(
    db: Prisma,
    segment_id: str,
    payload: AudienceSegmentUpdate,
    actor_id: str,
    ip: Optional[str] = None,
):
    seg = await repo.get_segment(db, segment_id)
    if not seg:
        raise NotFoundError(f"Segment {segment_id} not found")
    data = {k: v for k, v in payload.model_dump().items() if v is not None}
    updated = await repo.update_segment(db, segment_id, data)
    await audit_service.record_audit(
        db, actor_id=actor_id, action="UPDATE", resource="AudienceSegment",
        record_id=segment_id, ip_address=ip,
    )
    return updated


async def delete_segment(
    db: Prisma,
    segment_id: str,
    actor_id: str,
    ip: Optional[str] = None,
):
    seg = await repo.get_segment(db, segment_id)
    if not seg:
        raise NotFoundError(f"Segment {segment_id} not found")
    await repo.delete_segment(db, segment_id)
    await audit_service.record_audit(
        db, actor_id=actor_id, action="DELETE", resource="AudienceSegment",
        record_id=segment_id, ip_address=ip,
    )


# ── Metrics / Performance tracking ───────────────────────────────────────────

def _compute_rates(sent: int, opened: int, clicked: int, conversions: int) -> Dict[str, float]:
    return {
        "openRate": round(opened / sent * 100, 2) if sent else 0.0,
        "clickRate": round(clicked / sent * 100, 2) if sent else 0.0,
        "conversionRate": round(conversions / sent * 100, 2) if sent else 0.0,
    }


async def ingest_metric(
    db: Prisma,
    payload: CampaignMetricCreate,
    actor_id: str,
    ip: Optional[str] = None,
):
    await get_campaign(db, payload.campaignId)
    data = payload.model_dump(exclude_none=True)
    if "date" not in data:
        data["date"] = datetime.now(timezone.utc)
    metric = await repo.create_metric(db, data)
    await audit_service.record_audit(
        db, actor_id=actor_id, action="CREATE", resource="CampaignMetric",
        record_id=metric.id, ip_address=ip,
    )
    return metric


async def get_performance(db: Prisma, campaign_id: str) -> Dict[str, Any]:
    await get_campaign(db, campaign_id)
    return await repo.get_aggregate_metrics(db, campaign_id)


# ── Drip sequences ────────────────────────────────────────────────────────────

async def schedule_drip_step(
    db: Prisma,
    campaign_id: str,
    step_order: int,
    delay_days: int,
    trigger_condition: Optional[str],
    actor_id: str,
    ip: Optional[str] = None,
) -> Dict[str, Any]:
    """Record that a drip step is scheduled. Returns the scheduled info."""
    await get_campaign(db, campaign_id)
    await audit_service.record_audit(
        db, actor_id=actor_id, action="CREATE", resource="DripStep",
        record_id=campaign_id, ip_address=ip,
        changes={
            "after": {
                "stepOrder": step_order,
                "delayDays": delay_days,
                "triggerCondition": trigger_condition,
            }
        },
    )
    return {
        "campaignId": campaign_id,
        "stepOrder": step_order,
        "delayDays": delay_days,
        "triggerCondition": trigger_condition,
        "scheduledFor": None,
    }


# ── Events ────────────────────────────────────────────────────────────────────

async def create_event(
    db: Prisma,
    payload: EventCreate,
    actor_id: str,
    ip: Optional[str] = None,
):
    if payload.campaignId:
        await get_campaign(db, payload.campaignId)
    if payload.endDate and payload.endDate < payload.startDate:
        raise DomainError("endDate must be after startDate")
    data = payload.model_dump(exclude_none=True)
    event = await repo.create_event(db, data)
    await audit_service.record_audit(
        db, actor_id=actor_id, action="CREATE", resource="Event",
        record_id=event.id, ip_address=ip,
    )
    return event


async def list_events(db: Prisma, campaign_id: Optional[str] = None):
    return await repo.list_events(db, campaign_id)


async def get_event(db: Prisma, event_id: str):
    e = await repo.get_event(db, event_id)
    if not e:
        raise NotFoundError(f"Event {event_id} not found")
    return e


async def update_event(
    db: Prisma,
    event_id: str,
    payload: EventUpdate,
    actor_id: str,
    ip: Optional[str] = None,
):
    await get_event(db, event_id)
    data = {k: v for k, v in payload.model_dump().items() if v is not None}
    updated = await repo.update_event(db, event_id, data)
    await audit_service.record_audit(
        db, actor_id=actor_id, action="UPDATE", resource="Event",
        record_id=event_id, ip_address=ip,
    )
    return updated


async def delete_event(
    db: Prisma,
    event_id: str,
    actor_id: str,
    ip: Optional[str] = None,
):
    await get_event(db, event_id)
    await repo.delete_event(db, event_id)
    await audit_service.record_audit(
        db, actor_id=actor_id, action="DELETE", resource="Event",
        record_id=event_id, ip_address=ip,
    )


async def get_event_capacity(db: Prisma, event_id: str) -> Dict[str, Any]:
    e = await get_event(db, event_id)
    return {
        "eventId": event_id,
        "maxAttendees": e.maxAttendees,
        "registered": 0,
        "available": e.maxAttendees if e.maxAttendees else None,
    }


# ── ROI Attribution ───────────────────────────────────────────────────────────

async def create_attribution(
    db: Prisma,
    payload: AttributionCreate,
    actor_id: str,
    ip: Optional[str] = None,
):
    await get_campaign(db, payload.campaignId)
    data = payload.model_dump(exclude_none=True)
    attr = await repo.create_attribution(db, data)
    await audit_service.record_audit(
        db, actor_id=actor_id, action="CREATE", resource="CampaignAttribution",
        record_id=attr.id, ip_address=ip,
    )
    return attr


async def get_roi(db: Prisma, campaign_id: str) -> Dict[str, Any]:
    campaign = await get_campaign(db, campaign_id)
    agg = await repo.get_aggregate_metrics(db, campaign_id)
    counts = await repo.count_attributions(db, campaign_id)

    budget = Decimal(str(campaign.budget or 0))
    revenue = Decimal(str(agg.get("revenue", 0)))
    roi = float((revenue - budget) / budget * 100) if budget > 0 else 0.0

    return {
        "campaignId": campaign_id,
        "campaignName": campaign.name,
        "budget": budget,
        "revenue": revenue,
        "leads": counts["leads"],
        "opportunities": counts["opportunities"],
        "roi": round(roi, 2),
    }
