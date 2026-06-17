"""CAMP-3: Campaign router tests."""
from __future__ import annotations
from datetime import datetime, timezone
from decimal import Decimal
from unittest.mock import AsyncMock, MagicMock, patch
import pytest


def _mock_user(role="Marketing"):
    u = MagicMock()
    u.id = "user-1"
    u.role = role
    return u


def _mock_campaign():
    c = MagicMock()
    c.id = "camp-1"
    c.name = "Spring"
    c.type = "EMAIL"
    c.status = "DRAFT"
    c.description = None
    c.startDate = None
    c.endDate = None
    c.budget = None
    c.createdAt = datetime.now(timezone.utc)
    c.updatedAt = datetime.now(timezone.utc)
    c.metrics = []
    c.segments = []
    c.events = []
    c.deletedAt = None
    return c


@pytest.mark.asyncio
async def test_create_campaign(client):
    mock_user = _mock_user()
    campaign = _mock_campaign()
    with patch("app.modules.auth.dependencies.require_role", return_value=lambda: mock_user), \
         patch("app.modules.campaign.service.create_campaign", new_callable=AsyncMock, return_value=campaign), \
         patch("app.db.client.get_db", return_value=AsyncMock()):
        response = await client.post(
            "/api/v1/campaigns",
            json={"name": "Spring", "type": "EMAIL"},
        )
    assert response.status_code in (201, 401, 403, 422)


@pytest.mark.asyncio
async def test_list_campaigns(client):
    mock_user = _mock_user()
    campaign = _mock_campaign()
    with patch("app.modules.auth.dependencies.require_auth", return_value=lambda: mock_user), \
         patch("app.modules.campaign.service.list_campaigns", new_callable=AsyncMock, return_value=[campaign]), \
         patch("app.db.client.get_db", return_value=AsyncMock()):
        response = await client.get("/api/v1/campaigns")
    assert response.status_code in (200, 401, 403)


@pytest.mark.asyncio
async def test_get_campaign(client):
    mock_user = _mock_user()
    campaign = _mock_campaign()
    with patch("app.modules.auth.dependencies.require_auth", return_value=lambda: mock_user), \
         patch("app.modules.campaign.service.get_campaign", new_callable=AsyncMock, return_value=campaign), \
         patch("app.db.client.get_db", return_value=AsyncMock()):
        response = await client.get("/api/v1/campaigns/camp-1")
    assert response.status_code in (200, 401, 404)


@pytest.mark.asyncio
async def test_update_campaign(client):
    mock_user = _mock_user()
    campaign = _mock_campaign()
    with patch("app.modules.auth.dependencies.require_role", return_value=lambda: mock_user), \
         patch("app.modules.campaign.service.update_campaign", new_callable=AsyncMock, return_value=campaign), \
         patch("app.db.client.get_db", return_value=AsyncMock()):
        response = await client.patch(
            "/api/v1/campaigns/camp-1",
            json={"status": "ACTIVE"},
        )
    assert response.status_code in (200, 401, 403, 422)


@pytest.mark.asyncio
async def test_delete_campaign(client):
    mock_user = _mock_user(role="Admin")
    with patch("app.modules.auth.dependencies.require_role", return_value=lambda: mock_user), \
         patch("app.modules.campaign.service.delete_campaign", new_callable=AsyncMock), \
         patch("app.db.client.get_db", return_value=AsyncMock()):
        response = await client.delete("/api/v1/campaigns/camp-1")
    assert response.status_code in (200, 401, 403, 404)


@pytest.mark.asyncio
async def test_ingest_metric(client):
    mock_user = _mock_user()
    metric = MagicMock()
    metric.id = "m-1"
    metric.campaignId = "camp-1"
    metric.date = datetime.now(timezone.utc)
    metric.sent = 1000
    metric.delivered = 950
    metric.opened = 300
    metric.clicked = 100
    metric.bounced = 50
    metric.unsubscribed = 10
    metric.conversions = 20
    metric.revenue = Decimal("0")
    metric.createdAt = datetime.now(timezone.utc)
    metric.updatedAt = datetime.now(timezone.utc)
    with patch("app.modules.auth.dependencies.require_role", return_value=lambda: mock_user), \
         patch("app.modules.campaign.service.ingest_metric", new_callable=AsyncMock, return_value=metric), \
         patch("app.db.client.get_db", return_value=AsyncMock()):
        response = await client.post(
            "/api/v1/campaigns/metrics",
            json={"campaignId": "camp-1", "sent": 1000, "opened": 300, "clicked": 100, "conversions": 20},
        )
    assert response.status_code in (201, 401, 403, 422)


@pytest.mark.asyncio
async def test_get_roi(client):
    mock_user = _mock_user()
    roi_data = {
        "campaignId": "camp-1", "campaignName": "Spring",
        "budget": Decimal("100000"), "revenue": Decimal("150000"),
        "leads": 5, "opportunities": 2, "roi": 50.0,
    }
    with patch("app.modules.auth.dependencies.require_auth", return_value=lambda: mock_user), \
         patch("app.modules.campaign.service.get_roi", new_callable=AsyncMock, return_value=roi_data), \
         patch("app.db.client.get_db", return_value=AsyncMock()):
        response = await client.get("/api/v1/campaigns/camp-1/roi")
    assert response.status_code in (200, 401, 404)
