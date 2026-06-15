"""Integration tests for account router (ACCT-3, ACCT-4, ACCT-5)."""
import pytest
from unittest.mock import AsyncMock, patch, MagicMock
from datetime import datetime, timezone


def _account_dict(**kwargs):
    return {
        "id": kwargs.get("id", "acc-1"),
        "name": kwargs.get("name", "Test Corp"),
        "industry": kwargs.get("industry", None),
        "website": None,
        "phone": None,
        "email": None,
        "address": None,
        "tier": kwargs.get("tier", "SMB"),
        "annualRevenue": None,
        "employeeCount": None,
        "healthScore": 50,
        "notes": None,
        "parentId": kwargs.get("parentId", None),
        "createdAt": datetime.now(timezone.utc),
        "updatedAt": datetime.now(timezone.utc),
    }


def _make_user():
    user = MagicMock()
    user.id = "user-1"
    user.role = MagicMock()
    user.role.value = "ADMIN"
    user.isActive = True
    return user


@pytest.mark.asyncio
async def test_list_accounts_200(client):
    user = _make_user()
    with patch("app.modules.auth.dependencies.require_auth", return_value=user), \
         patch("app.modules.account.service.list_accounts", new_callable=AsyncMock) as mock_svc:
        mock_svc.return_value = ([_account_dict()], 1)
        resp = await client.get("/api/v1/accounts")
        assert resp.status_code == 200
        body = resp.json()
        assert body["data"] is not None
        assert body["meta"]["total"] == 1


@pytest.mark.asyncio
async def test_create_account_201(client):
    user = _make_user()
    acc = _account_dict(name="New Corp")
    with patch("app.modules.auth.dependencies.require_auth", return_value=user), \
         patch("app.modules.account.service.create_account", new_callable=AsyncMock) as mock_svc, \
         patch("app.modules.auth.audit.audit_service.record_audit", new_callable=AsyncMock):
        mock_svc.return_value = acc
        resp = await client.post("/api/v1/accounts", json={"name": "New Corp", "tier": "SMB"})
        assert resp.status_code == 201
        assert resp.json()["data"]["name"] == "New Corp"


@pytest.mark.asyncio
async def test_create_account_invalid_tier_422(client):
    user = _make_user()
    with patch("app.modules.auth.dependencies.require_auth", return_value=user):
        resp = await client.post("/api/v1/accounts", json={"name": "X", "tier": "INVALID"})
        assert resp.status_code == 422


@pytest.mark.asyncio
async def test_get_account_200(client):
    user = _make_user()
    acc = _account_dict()
    with patch("app.modules.auth.dependencies.require_auth", return_value=user), \
         patch("app.modules.account.service.get_account", new_callable=AsyncMock) as mock_svc:
        mock_svc.return_value = acc
        resp = await client.get("/api/v1/accounts/acc-1")
        assert resp.status_code == 200


@pytest.mark.asyncio
async def test_get_account_not_found_404(client):
    user = _make_user()
    with patch("app.modules.auth.dependencies.require_auth", return_value=user), \
         patch("app.modules.account.service.get_account", new_callable=AsyncMock) as mock_svc:
        from app.core.errors import NotFoundError
        mock_svc.side_effect = NotFoundError("not found")
        resp = await client.get("/api/v1/accounts/bad-id")
        assert resp.status_code == 404


@pytest.mark.asyncio
async def test_set_tier_valid(client):
    user = _make_user()
    acc = _account_dict(tier="STRATEGIC")
    with patch("app.modules.auth.dependencies.require_auth", return_value=user), \
         patch("app.modules.account.service.set_tier", new_callable=AsyncMock) as mock_svc, \
         patch("app.modules.auth.audit.audit_service.record_audit", new_callable=AsyncMock):
        mock_svc.return_value = acc
        resp = await client.patch("/api/v1/accounts/acc-1/tier", json={"tier": "STRATEGIC"})
        assert resp.status_code == 200
        assert resp.json()["data"]["tier"] == "STRATEGIC"


@pytest.mark.asyncio
async def test_set_tier_invalid_422(client):
    user = _make_user()
    with patch("app.modules.auth.dependencies.require_auth", return_value=user):
        resp = await client.patch("/api/v1/accounts/acc-1/tier", json={"tier": "BOGUS"})
        assert resp.status_code == 422


@pytest.mark.asyncio
async def test_get_hierarchy(client):
    user = _make_user()
    tree = {**_account_dict(), "children": []}
    with patch("app.modules.auth.dependencies.require_auth", return_value=user), \
         patch("app.modules.account.service.get_hierarchy_tree", new_callable=AsyncMock) as mock_svc:
        mock_svc.return_value = tree
        resp = await client.get("/api/v1/accounts/acc-1/hierarchy")
        assert resp.status_code == 200
        data = resp.json()["data"]
        assert "children" in data


@pytest.mark.asyncio
async def test_get_360(client):
    user = _make_user()
    payload = {
        "account": _account_dict(),
        "contacts": [],
        "deals": [],
        "tickets": [],
        "contracts": [],
        "activities": [],
    }
    with patch("app.modules.auth.dependencies.require_auth", return_value=user), \
         patch("app.modules.account.service.get_account_360", new_callable=AsyncMock) as mock_svc:
        mock_svc.return_value = payload
        resp = await client.get("/api/v1/accounts/acc-1/360")
        assert resp.status_code == 200
        data = resp.json()["data"]
        assert "account" in data
        assert "contacts" in data


@pytest.mark.asyncio
async def test_delete_account(client):
    user = _make_user()
    with patch("app.modules.auth.dependencies.require_auth", return_value=user), \
         patch("app.modules.account.service.delete_account", new_callable=AsyncMock) as mock_svc, \
         patch("app.modules.auth.audit.audit_service.record_audit", new_callable=AsyncMock):
        mock_svc.return_value = {"id": "acc-1"}
        resp = await client.delete("/api/v1/accounts/acc-1")
        assert resp.status_code == 200


@pytest.mark.asyncio
async def test_health_score_recompute(client):
    user = _make_user()
    acc = _account_dict()
    acc["healthScore"] = 75
    with patch("app.modules.auth.dependencies.require_auth", return_value=user), \
         patch("app.modules.account.service.update_health_score", new_callable=AsyncMock) as mock_svc:
        mock_svc.return_value = acc
        resp = await client.post("/api/v1/accounts/acc-1/health-score/recompute")
        assert resp.status_code == 200
        assert resp.json()["data"]["healthScore"] == 75
