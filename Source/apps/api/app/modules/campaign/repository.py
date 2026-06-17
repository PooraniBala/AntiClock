"""Campaign module — repository layer (CAMP-1, CAMP-3)."""
from __future__ import annotations
from datetime import datetime, timezone
from decimal import Decimal
from typing import Any, Dict, List, Optional

from prisma import Prisma


# ── Campaign ──────────────────────────────────────────────────────────────────

async def create_campaign(db: Prisma, data: Dict[str, Any]):
    return await db.campaign.create(data=data)


async def get_campaign(db: Prisma, campaign_id: str):
    return await db.campaign.find_unique(
        where={"id": campaign_id},
        include={"metrics": True, "segments": True, "events": True},
    )


async def list_campaigns(
    db: Prisma,
    status: Optional[str] = None,
    type_: Optional[str] = None,
    skip: int = 0,
    take: int = 50,
):
    where: Dict[str, Any] = {"deletedAt": None}
    if status:
        where["status"] = status
    if type_:
        where["type"] = type_
    return await db.campaign.find_many(
        where=where,
        include={"metrics": True, "segments": True},
        skip=skip,
        take=take,
        order={"createdAt": "desc"},
    )


async def count_campaigns(db: Prisma, status: Optional[str] = None, type_: Optional[str] = None) -> int:
    where: Dict[str, Any] = {"deletedAt": None}
    if status:
        where["status"] = status
    if type_:
        where["type"] = type_
    return await db.campaign.count(where=where)


async def update_campaign(db: Prisma, campaign_id: str, data: Dict[str, Any]):
    return await db.campaign.update(where={"id": campaign_id}, data=data)


async def soft_delete_campaign(db: Prisma, campaign_id: str):
    return await db.campaign.update(
        where={"id": campaign_id},
        data={"deletedAt": datetime.now(timezone.utc)},
    )


# ── AudienceSegment ───────────────────────────────────────────────────────────

async def create_segment(db: Prisma, campaign_id: str, data: Dict[str, Any]):
    data["campaignId"] = campaign_id
    return await db.audiencesegment.create(data=data)


async def list_segments(db: Prisma, campaign_id: str):
    return await db.audiencesegment.find_many(where={"campaignId": campaign_id})


async def get_segment(db: Prisma, segment_id: str):
    return await db.audiencesegment.find_unique(where={"id": segment_id})


async def update_segment(db: Prisma, segment_id: str, data: Dict[str, Any]):
    return await db.audiencesegment.update(where={"id": segment_id}, data=data)


async def delete_segment(db: Prisma, segment_id: str):
    return await db.audiencesegment.delete(where={"id": segment_id})


async def resolve_segment_members(db: Prisma, criteria: Dict[str, Any]) -> int:
    """Count leads matching segment criteria (simple resolution)."""
    where: Dict[str, Any] = {"deletedAt": None}
    if criteria.get("industry"):
        where["industry"] = criteria["industry"]
    if criteria.get("status"):
        where["status"] = criteria["status"]
    return await db.lead.count(where=where)


# ── CampaignMetric ────────────────────────────────────────────────────────────

async def create_metric(db: Prisma, data: Dict[str, Any]):
    return await db.campaignmetric.create(data=data)


async def list_metrics(db: Prisma, campaign_id: str):
    return await db.campaignmetric.find_many(
        where={"campaignId": campaign_id},
        order={"date": "asc"},
    )


async def get_aggregate_metrics(db: Prisma, campaign_id: str) -> Dict[str, Any]:
    """Sum all metric fields for a campaign."""
    metrics = await list_metrics(db, campaign_id)
    totals: Dict[str, int | Decimal] = {
        "sent": 0, "delivered": 0, "opened": 0,
        "clicked": 0, "bounced": 0, "unsubscribed": 0,
        "conversions": 0, "revenue": Decimal("0"),
    }
    for m in metrics:
        totals["sent"] = int(totals["sent"]) + (m.sent or 0)
        totals["delivered"] = int(totals["delivered"]) + (m.delivered or 0)
        totals["opened"] = int(totals["opened"]) + (m.opened or 0)
        totals["clicked"] = int(totals["clicked"]) + (m.clicked or 0)
        totals["bounced"] = int(totals["bounced"]) + (m.bounced or 0)
        totals["unsubscribed"] = int(totals["unsubscribed"]) + (m.unsubscribed or 0)
        totals["conversions"] = int(totals["conversions"]) + (m.conversions or 0)
        totals["revenue"] = Decimal(str(totals["revenue"])) + Decimal(str(m.revenue or 0))

    sent = int(totals["sent"])
    opened = int(totals["opened"])
    clicked = int(totals["clicked"])
    conversions = int(totals["conversions"])
    totals["openRate"] = round(opened / sent * 100, 2) if sent else 0.0
    totals["clickRate"] = round(clicked / sent * 100, 2) if sent else 0.0
    totals["conversionRate"] = round(conversions / sent * 100, 2) if sent else 0.0
    return totals


# ── Event ─────────────────────────────────────────────────────────────────────

async def create_event(db: Prisma, data: Dict[str, Any]):
    return await db.event.create(data=data)


async def get_event(db: Prisma, event_id: str):
    return await db.event.find_unique(where={"id": event_id})


async def list_events(db: Prisma, campaign_id: Optional[str] = None):
    where: Dict[str, Any] = {}
    if campaign_id:
        where["campaignId"] = campaign_id
    return await db.event.find_many(where=where, order={"startDate": "asc"})


async def update_event(db: Prisma, event_id: str, data: Dict[str, Any]):
    return await db.event.update(where={"id": event_id}, data=data)


async def delete_event(db: Prisma, event_id: str):
    return await db.event.delete(where={"id": event_id})


# ── Attribution / ROI ─────────────────────────────────────────────────────────

async def create_attribution(db: Prisma, data: Dict[str, Any]):
    return await db.campaignattribution.create(data=data)


async def list_attributions(db: Prisma, campaign_id: str):
    return await db.campaignattribution.find_many(
        where={"campaignId": campaign_id},
        include={"lead": True, "opportunity": True},
    )


async def count_attributions(db: Prisma, campaign_id: str) -> Dict[str, int]:
    leads = await db.campaignattribution.count(
        where={"campaignId": campaign_id, "leadId": {"not": None}}
    )
    opps = await db.campaignattribution.count(
        where={"campaignId": campaign_id, "opportunityId": {"not": None}}
    )
    return {"leads": leads, "opportunities": opps}
