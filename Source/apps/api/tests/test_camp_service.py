"""CAMP-3..7: Campaign service unit tests."""
from __future__ import annotations
from decimal import Decimal
from datetime import datetime, timezone
from unittest.mock import AsyncMock, MagicMock, patch
import pytest

from app.modules.campaign import service
from app.modules.campaign.schemas import (
    CampaignCreate, CampaignUpdate,
    AudienceSegmentCreate,
    CampaignMetricCreate,
    EventCreate,
    AttributionCreate,
)
from app.core.errors import NotFoundError, DomainError


def _mock_campaign(
    id="camp-1",
    name="Test",
    budget=None,
    deletedAt=None,
    metrics=None,
    segments=None,
    events=None,
):
    c = MagicMock()
    c.id = id
    c.name = name
    c.budget = budget
    c.deletedAt = deletedAt
    c.metrics = metrics or []
    c.segments = segments or []
    c.events = events or []
    return c


# ── compute_rates ─────────────────────────────────────────────────────────────

def test_compute_rates_normal():
    rates = service._compute_rates(1000, 250, 100, 20)
    assert rates["openRate"] == 25.0
    assert rates["clickRate"] == 10.0
    assert rates["conversionRate"] == 2.0


def test_compute_rates_zero_sent():
    rates = service._compute_rates(0, 0, 0, 0)
    assert rates["openRate"] == 0.0


# ── create_campaign ───────────────────────────────────────────────────────────

@pytest.mark.asyncio
async def test_create_campaign():
    db = AsyncMock()
    campaign = _mock_campaign()
    with patch("app.modules.campaign.repository.create_campaign", new_callable=AsyncMock, return_value=campaign), \
         patch("app.modules.auth.audit.audit_service.record_audit", new_callable=AsyncMock):
        result = await service.create_campaign(
            db, CampaignCreate(name="Spring"), actor_id="user-1"
        )
    assert result.id == "camp-1"


# ── get_campaign not found ────────────────────────────────────────────────────

@pytest.mark.asyncio
async def test_get_campaign_not_found():
    db = AsyncMock()
    with patch("app.modules.campaign.repository.get_campaign", new_callable=AsyncMock, return_value=None):
        with pytest.raises(NotFoundError):
            await service.get_campaign(db, "missing")


@pytest.mark.asyncio
async def test_get_campaign_soft_deleted():
    db = AsyncMock()
    camp = _mock_campaign(deletedAt=datetime.now(timezone.utc))
    with patch("app.modules.campaign.repository.get_campaign", new_callable=AsyncMock, return_value=camp):
        with pytest.raises(NotFoundError):
            await service.get_campaign(db, "camp-1")


# ── update_campaign ───────────────────────────────────────────────────────────

@pytest.mark.asyncio
async def test_update_campaign():
    db = AsyncMock()
    camp = _mock_campaign()
    updated = _mock_campaign(name="Updated")
    with patch("app.modules.campaign.repository.get_campaign", new_callable=AsyncMock, return_value=camp), \
         patch("app.modules.campaign.repository.update_campaign", new_callable=AsyncMock, return_value=updated), \
         patch("app.modules.auth.audit.audit_service.record_audit", new_callable=AsyncMock):
        result = await service.update_campaign(
            db, "camp-1", CampaignUpdate(name="Updated"), actor_id="user-1"
        )
    assert result.name == "Updated"


# ── segment resolution ────────────────────────────────────────────────────────

@pytest.mark.asyncio
async def test_create_segment_resolves_members():
    db = AsyncMock()
    camp = _mock_campaign()
    seg = MagicMock()
    seg.id = "seg-1"
    with patch("app.modules.campaign.repository.get_campaign", new_callable=AsyncMock, return_value=camp), \
         patch("app.modules.campaign.repository.resolve_segment_members", new_callable=AsyncMock, return_value=42), \
         patch("app.modules.campaign.repository.create_segment", new_callable=AsyncMock, return_value=seg), \
         patch("app.modules.auth.audit.audit_service.record_audit", new_callable=AsyncMock):
        result = await service.create_segment(
            db, "camp-1",
            AudienceSegmentCreate(name="IT leads", criteria={"industry": "IT"}),
            actor_id="user-1",
        )
    assert result.id == "seg-1"


# ── metric ingest and rate calc ───────────────────────────────────────────────

@pytest.mark.asyncio
async def test_ingest_metric():
    db = AsyncMock()
    camp = _mock_campaign()
    metric = MagicMock()
    metric.id = "metric-1"
    with patch("app.modules.campaign.repository.get_campaign", new_callable=AsyncMock, return_value=camp), \
         patch("app.modules.campaign.repository.create_metric", new_callable=AsyncMock, return_value=metric), \
         patch("app.modules.auth.audit.audit_service.record_audit", new_callable=AsyncMock):
        result = await service.ingest_metric(
            db,
            CampaignMetricCreate(campaignId="camp-1", sent=500, opened=100, clicked=25, conversions=5),
            actor_id="user-1",
        )
    assert result.id == "metric-1"


@pytest.mark.asyncio
async def test_get_performance_rates():
    db = AsyncMock()
    camp = _mock_campaign()
    agg = {
        "sent": 1000, "delivered": 950, "opened": 300, "clicked": 100,
        "bounced": 50, "unsubscribed": 10, "conversions": 20,
        "revenue": Decimal("150000"),
        "openRate": 30.0, "clickRate": 10.0, "conversionRate": 2.0,
    }
    with patch("app.modules.campaign.repository.get_campaign", new_callable=AsyncMock, return_value=camp), \
         patch("app.modules.campaign.repository.get_aggregate_metrics", new_callable=AsyncMock, return_value=agg):
        result = await service.get_performance(db, "camp-1")
    assert result["openRate"] == 30.0
    assert result["clickRate"] == 10.0


# ── drip step scheduling ──────────────────────────────────────────────────────

@pytest.mark.asyncio
async def test_schedule_drip_step_trigger_branch():
    db = AsyncMock()
    camp = _mock_campaign()
    with patch("app.modules.campaign.repository.get_campaign", new_callable=AsyncMock, return_value=camp), \
         patch("app.modules.auth.audit.audit_service.record_audit", new_callable=AsyncMock):
        result_always = await service.schedule_drip_step(
            db, "camp-1", step_order=1, delay_days=3, trigger_condition=None, actor_id="user-1"
        )
        result_clicked = await service.schedule_drip_step(
            db, "camp-1", step_order=2, delay_days=7, trigger_condition="clicked", actor_id="user-1"
        )
    assert result_always["triggerCondition"] is None
    assert result_clicked["triggerCondition"] == "clicked"
    assert result_clicked["stepOrder"] == 2


# ── event management ──────────────────────────────────────────────────────────

@pytest.mark.asyncio
async def test_create_event():
    db = AsyncMock()
    ev = MagicMock()
    ev.id = "evt-1"
    with patch("app.modules.campaign.repository.create_event", new_callable=AsyncMock, return_value=ev), \
         patch("app.modules.auth.audit.audit_service.record_audit", new_callable=AsyncMock):
        result = await service.create_event(
            db,
            EventCreate(name="Tech Summit", startDate=datetime(2026, 8, 1, tzinfo=timezone.utc), maxAttendees=200),
            actor_id="user-1",
        )
    assert result.id == "evt-1"


@pytest.mark.asyncio
async def test_create_event_invalid_dates():
    db = AsyncMock()
    with pytest.raises(DomainError):
        await service.create_event(
            db,
            EventCreate(
                name="Bad Event",
                startDate=datetime(2026, 8, 10, tzinfo=timezone.utc),
                endDate=datetime(2026, 8, 1, tzinfo=timezone.utc),
            ),
            actor_id="user-1",
        )


@pytest.mark.asyncio
async def test_event_capacity():
    db = AsyncMock()
    ev = MagicMock()
    ev.maxAttendees = 100
    with patch("app.modules.campaign.repository.get_event", new_callable=AsyncMock, return_value=ev):
        cap = await service.get_event_capacity(db, "evt-1")
    assert cap["maxAttendees"] == 100
    assert cap["registered"] == 0


# ── ROI attribution ───────────────────────────────────────────────────────────

@pytest.mark.asyncio
async def test_get_roi_calculation():
    db = AsyncMock()
    camp = _mock_campaign(budget=Decimal("100000"))
    agg = {
        "sent": 1000, "opened": 300, "clicked": 100, "conversions": 20,
        "revenue": Decimal("150000"),
        "openRate": 30.0, "clickRate": 10.0, "conversionRate": 2.0,
    }
    counts = {"leads": 5, "opportunities": 2}
    with patch("app.modules.campaign.repository.get_campaign", new_callable=AsyncMock, return_value=camp), \
         patch("app.modules.campaign.repository.get_aggregate_metrics", new_callable=AsyncMock, return_value=agg), \
         patch("app.modules.campaign.repository.count_attributions", new_callable=AsyncMock, return_value=counts):
        roi = await service.get_roi(db, "camp-1")
    assert roi["roi"] == 50.0  # (150000 - 100000) / 100000 * 100
    assert roi["leads"] == 5
    assert roi["opportunities"] == 2


@pytest.mark.asyncio
async def test_get_roi_zero_budget():
    db = AsyncMock()
    camp = _mock_campaign(budget=None)
    agg = {"revenue": Decimal("50000"), "sent": 0, "opened": 0, "clicked": 0, "conversions": 0}
    counts = {"leads": 0, "opportunities": 0}
    with patch("app.modules.campaign.repository.get_campaign", new_callable=AsyncMock, return_value=camp), \
         patch("app.modules.campaign.repository.get_aggregate_metrics", new_callable=AsyncMock, return_value=agg), \
         patch("app.modules.campaign.repository.count_attributions", new_callable=AsyncMock, return_value=counts):
        roi = await service.get_roi(db, "camp-1")
    assert roi["roi"] == 0.0
