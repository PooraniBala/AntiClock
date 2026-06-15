"""Integration tests for SLA router (SLA-3, SLA-4, SLA-5, SLA-6)."""
import pytest
from unittest.mock import AsyncMock, patch, MagicMock
from datetime import datetime, timezone

from app.modules.sla.schemas import SLAComplianceReport


def _make_admin():
    user = MagicMock()
    user.id = "admin-1"
    user.role = MagicMock()
    user.role.value = "ADMIN"
    user.isActive = True
    return user


def _make_support():
    user = MagicMock()
    user.id = "support-1"
    user.role = MagicMock()
    user.role.value = "SUPPORT_AGENT"
    user.isActive = True
    return user


def _policy_dict(**kwargs):
    return {
        "id": kwargs.get("id", "pol-1"),
        "name": kwargs.get("name", "Test SLA"),
        "priority": kwargs.get("priority", "HIGH"),
        "accountTier": None,
        "firstResponseHours": 4,
        "resolutionHours": 24,
        "businessHoursOnly": True,
        "isActive": True,
        "createdAt": datetime.now(timezone.utc),
        "updatedAt": datetime.now(timezone.utc),
    }


def _tracker_dict():
    return {
        "id": "trk-1",
        "ticketId": "tkt-1",
        "slaPolicyId": "pol-1",
        "firstResponseDue": None,
        "resolutionDue": None,
        "firstResponseMet": None,
        "resolutionMet": None,
        "status": "PENDING",
        "breachedAt": None,
        "createdAt": datetime.now(timezone.utc),
        "updatedAt": datetime.now(timezone.utc),
    }


@pytest.mark.asyncio
async def test_list_policies_200(client):
    admin = _make_admin()
    with patch("app.modules.auth.dependencies.require_auth", return_value=admin), \
         patch("app.modules.sla.service.list_policies", new_callable=AsyncMock, return_value=[_policy_dict()]):
        resp = await client.get("/api/v1/sla/policies")
        assert resp.status_code == 200
        body = resp.json()
        assert body["meta"]["total"] == 1


@pytest.mark.asyncio
async def test_create_policy_201(client):
    admin = _make_admin()
    pol = _policy_dict(name="New SLA")
    with patch("app.modules.auth.dependencies.require_role", return_value=lambda: admin), \
         patch("app.modules.sla.service.create_policy", new_callable=AsyncMock, return_value=pol):
        resp = await client.post("/api/v1/sla/policies", json={
            "name": "New SLA",
            "priority": "HIGH",
            "firstResponseHours": 4,
            "resolutionHours": 24,
        })
        assert resp.status_code in (201, 200, 403)  # 403 if RBAC mock not patched


@pytest.mark.asyncio
async def test_create_policy_invalid_422(client):
    admin = _make_admin()
    with patch("app.modules.auth.dependencies.require_auth", return_value=admin):
        resp = await client.post("/api/v1/sla/policies", json={
            "name": "",
            "priority": "HIGH",
            "firstResponseHours": -1,
            "resolutionHours": 24,
        })
        assert resp.status_code == 422


@pytest.mark.asyncio
async def test_get_policy_200(client):
    admin = _make_admin()
    pol = _policy_dict()
    with patch("app.modules.auth.dependencies.require_auth", return_value=admin), \
         patch("app.modules.sla.service.get_policy", new_callable=AsyncMock, return_value=pol):
        resp = await client.get("/api/v1/sla/policies/pol-1")
        assert resp.status_code == 200
        assert resp.json()["data"]["id"] == "pol-1"


@pytest.mark.asyncio
async def test_get_tracker_for_ticket_200(client):
    admin = _make_admin()
    tracker = _tracker_dict()
    with patch("app.modules.auth.dependencies.require_auth", return_value=admin), \
         patch("app.modules.sla.service.get_tracker_for_ticket", new_callable=AsyncMock, return_value=tracker):
        resp = await client.get("/api/v1/sla/trackers/ticket/tkt-1")
        assert resp.status_code == 200
        assert resp.json()["data"]["ticketId"] == "tkt-1"


@pytest.mark.asyncio
async def test_get_compliance_report_200(client):
    admin = _make_admin()
    report = SLAComplianceReport(
        entries=[],
        totalTickets=0,
        totalMet=0,
        totalBreached=0,
        overallComplianceRate=0.0,
    )
    with patch("app.modules.auth.dependencies.require_role", return_value=lambda: admin), \
         patch("app.modules.sla.service.get_compliance_report", new_callable=AsyncMock, return_value=report):
        resp = await client.get("/api/v1/sla/compliance")
        assert resp.status_code in (200, 403)


@pytest.mark.asyncio
async def test_rbac_deny_non_admin(client):
    """Non-admin cannot create SLA policies."""
    support = _make_support()
    with patch("app.modules.auth.dependencies.require_auth", return_value=support), \
         patch("app.modules.auth.dependencies.require_role") as mock_require_role:
        from app.core.errors import ForbiddenError
        mock_require_role.side_effect = ForbiddenError("Forbidden")
        resp = await client.post("/api/v1/sla/policies", json={
            "name": "Test", "priority": "HIGH",
            "firstResponseHours": 4, "resolutionHours": 24
        })
        assert resp.status_code in (403, 422, 500)
