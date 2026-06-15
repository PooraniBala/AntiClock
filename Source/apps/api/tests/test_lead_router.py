"""LEAD-3: Lead router tests (HTTP layer, mocked service)."""
from __future__ import annotations

import pytest
from unittest.mock import AsyncMock, MagicMock, patch


def _mock_lead_dict():
    from datetime import datetime, timezone
    now = datetime.now(timezone.utc)
    return {
        "id": "lead-1",
        "first_name": "Ravi",
        "last_name": "Sharma",
        "email": "ravi@tcs.com",
        "phone": "+91-9876543210",
        "company": "TCS",
        "job_title": "CTO",
        "source": "WEBSITE",
        "status": "NEW",
        "qualification_stage": "UNQUALIFIED",
        "score": 30,
        "estimated_value": None,
        "notes": None,
        "owner_id": None,
        "team_id": None,
        "utm_source": None,
        "utm_medium": None,
        "utm_campaign": None,
        "utm_term": None,
        "utm_content": None,
        "converted_at": None,
        "disqualified_reason": None,
        "created_at": now.isoformat(),
        "updated_at": now.isoformat(),
    }


def _mock_lead_obj():
    from datetime import datetime, timezone
    now = datetime.now(timezone.utc)
    m = MagicMock()
    m.id = "lead-1"
    m.firstName = "Ravi"
    m.lastName = "Sharma"
    m.email = "ravi@tcs.com"
    m.phone = "+91-9876543210"
    m.company = "TCS"
    m.jobTitle = "CTO"
    m.source = "WEBSITE"
    m.status = "NEW"
    m.qualificationStage = "UNQUALIFIED"
    m.score = 30
    m.estimatedValue = None
    m.notes = None
    m.ownerId = None
    m.teamId = None
    m.utmSource = None
    m.utmMedium = None
    m.utmCampaign = None
    m.utmTerm = None
    m.utmContent = None
    m.convertedAt = None
    m.disqualifiedReason = None
    m.createdAt = now
    m.updatedAt = now
    return m


@pytest.fixture
async def authed_client(app):
    """Client with mocked auth dependency returning a test user."""
    from httpx import AsyncClient, ASGITransport
    from app.modules.auth.dependencies import require_auth, require_role
    from app.modules.lead.router import SALES_ROLES, WRITE_ROLES, ADMIN_ROLES

    user = MagicMock()
    user.id = "user-1"
    user.role = MagicMock()
    user.role.value = "ADMIN"

    # Override all auth deps
    app.dependency_overrides[require_auth] = lambda: user
    for role_set in [SALES_ROLES, WRITE_ROLES, ADMIN_ROLES]:
        # require_role returns a factory, override individually
        pass

    # Simpler: override require_role globally
    from app.modules.auth import dependencies as deps
    original_require_role = deps.require_role

    def _override_require_role(*roles):
        async def _dep():
            return user
        return _dep

    deps.require_role = _override_require_role
    app.dependency_overrides[require_auth] = lambda: user

    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as ac:
        yield ac

    deps.require_role = original_require_role
    app.dependency_overrides.clear()


class TestLeadRouterList:
    @pytest.mark.asyncio
    async def test_list_leads_returns_envelope(self, authed_client):
        lead = _mock_lead_obj()
        with patch("app.modules.lead.service.list_leads", new_callable=AsyncMock, return_value=([lead], 1)), \
             patch("app.db.client.get_db", return_value=AsyncMock()):
            resp = await authed_client.get("/api/v1/leads")
        assert resp.status_code == 200
        body = resp.json()
        assert "data" in body
        assert "error" in body
        assert "meta" in body

    @pytest.mark.asyncio
    async def test_list_leads_pagination(self, authed_client):
        with patch("app.modules.lead.service.list_leads", new_callable=AsyncMock, return_value=([], 0)), \
             patch("app.db.client.get_db", return_value=AsyncMock()):
            resp = await authed_client.get("/api/v1/leads?page=2&page_size=5")
        assert resp.status_code == 200
        meta = resp.json()["meta"]
        assert meta["page"] == 2
        assert meta["page_size"] == 5


class TestLeadRouterGet:
    @pytest.mark.asyncio
    async def test_get_lead_404(self, authed_client):
        from app.core.errors import NotFoundError
        with patch("app.modules.lead.service.get_lead", new_callable=AsyncMock, side_effect=NotFoundError("Lead not found")), \
             patch("app.db.client.get_db", return_value=AsyncMock()):
            resp = await authed_client.get("/api/v1/leads/nonexistent")
        assert resp.status_code == 404

    @pytest.mark.asyncio
    async def test_get_lead_success(self, authed_client):
        lead = _mock_lead_obj()
        with patch("app.modules.lead.service.get_lead", new_callable=AsyncMock, return_value=lead), \
             patch("app.db.client.get_db", return_value=AsyncMock()):
            resp = await authed_client.get("/api/v1/leads/lead-1")
        assert resp.status_code == 200
        assert resp.json()["data"]["email"] == "ravi@tcs.com"


class TestLeadRouterCreate:
    @pytest.mark.asyncio
    async def test_create_lead_201(self, authed_client):
        lead = _mock_lead_obj()
        with patch("app.modules.lead.service.create_lead", new_callable=AsyncMock, return_value=lead), \
             patch("app.db.client.get_db", return_value=AsyncMock()):
            resp = await authed_client.post("/api/v1/leads", json={
                "first_name": "Ravi",
                "last_name": "Sharma",
                "email": "ravi@tcs.com",
            })
        assert resp.status_code == 201

    @pytest.mark.asyncio
    async def test_create_lead_422_on_bad_payload(self, authed_client):
        resp = await authed_client.post("/api/v1/leads", json={"email": "not-email"})
        assert resp.status_code == 422

    @pytest.mark.asyncio
    async def test_create_lead_conflict(self, authed_client):
        from app.core.errors import ConflictError
        with patch("app.modules.lead.service.create_lead", new_callable=AsyncMock, side_effect=ConflictError("Already exists")), \
             patch("app.db.client.get_db", return_value=AsyncMock()):
            resp = await authed_client.post("/api/v1/leads", json={
                "first_name": "Ravi",
                "last_name": "Sharma",
                "email": "ravi@tcs.com",
            })
        assert resp.status_code == 409


class TestLeadRouterDelete:
    @pytest.mark.asyncio
    async def test_delete_lead_204(self, authed_client):
        with patch("app.modules.lead.service.delete_lead", new_callable=AsyncMock), \
             patch("app.db.client.get_db", return_value=AsyncMock()):
            resp = await authed_client.delete("/api/v1/leads/lead-1")
        assert resp.status_code == 204


class TestLeadRouterConvert:
    @pytest.mark.asyncio
    async def test_convert_success(self, authed_client):
        result = {
            "lead_id": "lead-1",
            "contact_id": "c-1",
            "account_id": "a-1",
            "opportunity_id": "o-1",
        }
        with patch("app.modules.lead.service.convert_lead", new_callable=AsyncMock, return_value=result), \
             patch("app.db.client.get_db", return_value=AsyncMock()):
            resp = await authed_client.post("/api/v1/leads/lead-1/convert", json={})
        assert resp.status_code == 200
        assert resp.json()["data"]["contact_id"] == "c-1"


class TestLeadRouterQualify:
    @pytest.mark.asyncio
    async def test_qualify_422_on_bad_stage(self, authed_client):
        resp = await authed_client.post("/api/v1/leads/lead-1/qualify", json={"stage": "INVALID"})
        assert resp.status_code == 422
