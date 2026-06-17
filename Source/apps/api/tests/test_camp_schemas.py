"""CAMP-2: Campaign Pydantic schemas — parse tests."""
from __future__ import annotations
from decimal import Decimal
import pytest

from app.modules.campaign.schemas import (
    CampaignCreate,
    CampaignUpdate,
    AudienceSegmentCreate,
    CampaignMetricCreate,
    EventCreate,
    AttributionCreate,
)


def test_campaign_create_valid():
    c = CampaignCreate(name="Spring Campaign", type="EMAIL", budget=Decimal("50000"))
    assert c.name == "Spring Campaign"
    assert c.budget == Decimal("50000")


def test_campaign_create_defaults():
    c = CampaignCreate(name="Test")
    assert c.type == "EMAIL"
    assert c.status == "DRAFT"
    assert c.budget is None


def test_campaign_create_name_required():
    with pytest.raises(Exception):
        CampaignCreate(name="")


def test_campaign_update_partial():
    u = CampaignUpdate(status="ACTIVE")
    assert u.status == "ACTIVE"
    assert u.name is None


def test_segment_create_valid():
    s = AudienceSegmentCreate(name="Tech leads", criteria={"industry": "IT"})
    assert s.name == "Tech leads"
    assert s.criteria == {"industry": "IT"}


def test_segment_create_defaults():
    s = AudienceSegmentCreate(name="All")
    assert s.memberCount == 0
    assert s.criteria == {}


def test_metric_create_valid():
    m = CampaignMetricCreate(campaignId="camp-1", sent=1000, opened=250, clicked=50, conversions=10)
    assert m.sent == 1000
    assert m.revenue == Decimal("0")


def test_metric_negative_rejected():
    with pytest.raises(Exception):
        CampaignMetricCreate(campaignId="camp-1", sent=-1)


def test_event_create_valid():
    from datetime import datetime, timezone
    e = EventCreate(name="Webinar", startDate=datetime(2026, 7, 1, tzinfo=timezone.utc))
    assert e.name == "Webinar"
    assert e.isVirtual is False


def test_attribution_create():
    a = AttributionCreate(campaignId="camp-1", leadId="lead-1")
    assert a.leadId == "lead-1"
    assert a.opportunityId is None
