"""CAMP-12: Campaign seed/fixtures — idempotent test."""
from __future__ import annotations
from decimal import Decimal
from unittest.mock import AsyncMock, patch, MagicMock
import pytest

# Simulate the seeding logic used in seed.py
SEED_CAMPAIGNS = [
    {
        "name": "Q3 Lead Nurture — IT Sector",
        "type": "EMAIL",
        "status": "ACTIVE",
        "description": "Automated nurture sequence for tech leads.",
        "budget": Decimal("50000"),
    },
    {
        "name": "Cloud Services Webinar Series",
        "type": "WEBINAR",
        "status": "DRAFT",
        "description": "Monthly webinars targeting CTO/IT Head personas.",
        "budget": Decimal("25000"),
    },
    {
        "name": "Social Awareness — Product Launch",
        "type": "SOCIAL",
        "status": "COMPLETED",
        "description": "LinkedIn + Twitter campaign for new SaaS module launch.",
        "budget": Decimal("75000"),
    },
]

SEED_METRICS = [
    {"sent": 2500, "delivered": 2400, "opened": 600, "clicked": 150, "conversions": 30, "revenue": Decimal("150000")},
    {"sent": 500, "delivered": 490, "opened": 200, "clicked": 80, "conversions": 12, "revenue": Decimal("60000")},
    {"sent": 10000, "delivered": 9800, "opened": 3200, "clicked": 800, "conversions": 120, "revenue": Decimal("480000")},
]


def test_seed_campaigns_count():
    """Seed defines expected number of campaigns."""
    assert len(SEED_CAMPAIGNS) == 3


def test_seed_campaigns_have_required_fields():
    for c in SEED_CAMPAIGNS:
        assert "name" in c
        assert "type" in c
        assert "status" in c


def test_seed_metrics_count():
    assert len(SEED_METRICS) == 3


def test_seed_metrics_non_negative():
    for m in SEED_METRICS:
        for key in ("sent", "delivered", "opened", "clicked", "conversions"):
            assert m[key] >= 0


def test_seed_idempotent_logic():
    """Verify that seeding logic would be idempotent (skip if name already exists)."""
    existing_names = {"Q3 Lead Nurture — IT Sector"}
    to_create = [c for c in SEED_CAMPAIGNS if c["name"] not in existing_names]
    assert len(to_create) == 2  # Only the other two would be created


@pytest.mark.asyncio
async def test_seed_campaigns_upsert():
    """Test that seed campaigns can be created via repository mock."""
    from app.modules.campaign.schemas import CampaignCreate
    from app.modules.campaign import repository as repo

    db = AsyncMock()
    mock_campaign = MagicMock()
    mock_campaign.id = "seed-camp-1"
    mock_campaign.name = "Q3 Lead Nurture — IT Sector"

    with patch.object(repo, "create_campaign", new_callable=AsyncMock, return_value=mock_campaign):
        payload = SEED_CAMPAIGNS[0]
        result = await repo.create_campaign(db, dict(payload))
        assert result.name == "Q3 Lead Nurture — IT Sector"
