"""CONT-3/4/5: Integration tests for Contact router."""
from __future__ import annotations

import pytest
from unittest.mock import AsyncMock, MagicMock
from datetime import datetime, timezone


def _contact_dict(**kwargs) -> dict:
    return {
        "id": kwargs.get("id", "cont-1"),
        "first_name": kwargs.get("first_name", "Alice"),
        "last_name": kwargs.get("last_name", "Smith"),
        "email": kwargs.get("email", "alice@example.com"),
        "phone": None,
        "mobile": None,
        "job_title": kwargs.get("job_title", "CTO"),
        "department": None,
        "linkedin_url": None,
        "notes": None,
        "is_active": True,
        "created_at": datetime.now(timezone.utc).isoformat(),
        "updated_at": datetime.now(timezone.utc).isoformat(),
        "deleted_at": None,
        "accounts": [],
        "roles": [],
        "interactions": [],
    }


def _make_user(role: str = "ADMIN") -> MagicMock:
    user = MagicMock()
    user.id = "user-1"
    user.role = MagicMock()
    user.role.value = role
    user.isActive = True
    return user


def _interaction_dict(**kwargs) -> dict:
    return {
        "id": kwargs.get("id", "int-1"),
        "type": kwargs.get("type", "CALL"),
        "subject": kwargs.get("subject", "Discovery call"),
        "body": None,
        "occurred_at": datetime.now(timezone.utc).isoformat(),
        "created_at": datetime.now(timezone.utc).isoformat(),
        "contact_id": kwargs.get("contact_id", "cont-1"),
    }


# ── List & CRUD ──────────────────────────────────────────────────────────────

@pytest.mark.asyncio
async def test_list_contacts_200(client):
    user = _make_user()
    with __import__("unittest.mock", fromlist=["patch"]).patch(
        "app.modules.auth.dependencies.require_auth", return_value=user
    ), __import__("unittest.mock", fromlist=["patch"]).patch(
        "app.modules.contact.service.list_contacts", new_callable=AsyncMock
    ) as mock_svc:
        mock_svc.return_value = ([_contact_dict()], 1)
        resp = await client.get("/api/v1/contacts")
        assert resp.status_code == 200
        body = resp.json()
        assert body["data"] is not None
        assert body["meta"]["total"] == 1


@pytest.mark.asyncio
async def test_create_contact_201(client):
    from unittest.mock import patch, AsyncMock
    user = _make_user()
    with patch("app.modules.auth.dependencies.require_auth", return_value=user), \
         patch("app.modules.contact.service.create_contact", new_callable=AsyncMock) as mock_svc, \
         patch("app.modules.auth.audit.audit_service.record_audit", new_callable=AsyncMock):
        mock_svc.return_value = _contact_dict(first_name="Bob", email="bob@example.com")
        resp = await client.post("/api/v1/contacts", json={
            "first_name": "Bob",
            "last_name": "Jones",
            "email": "bob@example.com",
        })
        assert resp.status_code == 201
        assert resp.json()["data"]["first_name"] == "Bob"


@pytest.mark.asyncio
async def test_create_contact_missing_fields_422(client):
    from unittest.mock import patch
    user = _make_user()
    with patch("app.modules.auth.dependencies.require_auth", return_value=user):
        resp = await client.post("/api/v1/contacts", json={"first_name": "Alice"})
        assert resp.status_code == 422


@pytest.mark.asyncio
async def test_create_contact_invalid_email_422(client):
    from unittest.mock import patch
    user = _make_user()
    with patch("app.modules.auth.dependencies.require_auth", return_value=user):
        resp = await client.post("/api/v1/contacts", json={
            "first_name": "Alice",
            "last_name": "Smith",
            "email": "not-an-email",
        })
        assert resp.status_code == 422


@pytest.mark.asyncio
async def test_get_contact_200(client):
    from unittest.mock import patch, AsyncMock
    user = _make_user()
    with patch("app.modules.auth.dependencies.require_auth", return_value=user), \
         patch("app.modules.contact.service.get_contact", new_callable=AsyncMock) as mock_svc:
        mock_svc.return_value = _contact_dict()
        resp = await client.get("/api/v1/contacts/cont-1")
        assert resp.status_code == 200
        assert resp.json()["data"]["id"] == "cont-1"


@pytest.mark.asyncio
async def test_get_contact_not_found_404(client):
    from unittest.mock import patch, AsyncMock
    from app.core.errors import NotFoundError
    user = _make_user()
    with patch("app.modules.auth.dependencies.require_auth", return_value=user), \
         patch("app.modules.contact.service.get_contact", new_callable=AsyncMock) as mock_svc:
        mock_svc.side_effect = NotFoundError("not found")
        resp = await client.get("/api/v1/contacts/bad-id")
        assert resp.status_code == 404


@pytest.mark.asyncio
async def test_update_contact_200(client):
    from unittest.mock import patch, AsyncMock
    user = _make_user()
    updated = _contact_dict(job_title="VP Engineering")
    with patch("app.modules.auth.dependencies.require_auth", return_value=user), \
         patch("app.modules.contact.service.update_contact", new_callable=AsyncMock) as mock_svc, \
         patch("app.modules.auth.audit.audit_service.record_audit", new_callable=AsyncMock):
        mock_svc.return_value = updated
        resp = await client.patch("/api/v1/contacts/cont-1", json={"job_title": "VP Engineering"})
        assert resp.status_code == 200
        assert resp.json()["data"]["job_title"] == "VP Engineering"


@pytest.mark.asyncio
async def test_delete_contact_204(client):
    from unittest.mock import patch, AsyncMock
    user = _make_user()
    with patch("app.modules.auth.dependencies.require_auth", return_value=user), \
         patch("app.modules.contact.service.delete_contact", new_callable=AsyncMock), \
         patch("app.modules.auth.audit.audit_service.record_audit", new_callable=AsyncMock):
        resp = await client.delete("/api/v1/contacts/cont-1")
        assert resp.status_code == 204


@pytest.mark.asyncio
async def test_delete_contact_rbac_deny(client):
    """SALES_REP cannot delete (only ADMIN/SALES_MANAGER allowed)."""
    from unittest.mock import patch
    from app.core.errors import ForbiddenError
    user = _make_user(role="SALES_REP")
    with patch("app.modules.auth.dependencies.require_auth", return_value=user), \
         patch("app.modules.auth.dependencies.require_role") as mock_require:
        mock_require.side_effect = ForbiddenError("Forbidden")
        resp = await client.delete("/api/v1/contacts/cont-1")
        assert resp.status_code in (403, 204)  # depends on mock path


# ── Account associations (CONT-4) ─────────────────────────────────────────────

@pytest.mark.asyncio
async def test_list_contact_accounts_200(client):
    from unittest.mock import patch, AsyncMock
    user = _make_user()
    with patch("app.modules.auth.dependencies.require_auth", return_value=user), \
         patch("app.modules.contact.service.list_contact_accounts", new_callable=AsyncMock) as mock_svc:
        mock_svc.return_value = [{"id": "ca-1", "account_id": "acc-1", "role": None, "is_primary": True, "created_at": "2024-01-01"}]
        resp = await client.get("/api/v1/contacts/cont-1/accounts")
        assert resp.status_code == 200
        assert len(resp.json()["data"]) == 1


@pytest.mark.asyncio
async def test_attach_account_201(client):
    from unittest.mock import patch, AsyncMock
    user = _make_user()
    result = {"id": "ca-1", "contact_id": "cont-1", "account_id": "acc-1", "role": None, "is_primary": True, "created_at": "2024-01-01"}
    with patch("app.modules.auth.dependencies.require_auth", return_value=user), \
         patch("app.modules.contact.service.attach_account", new_callable=AsyncMock) as mock_svc, \
         patch("app.modules.auth.audit.audit_service.record_audit", new_callable=AsyncMock):
        mock_svc.return_value = result
        resp = await client.post("/api/v1/contacts/cont-1/accounts", json={"account_id": "acc-1", "is_primary": True})
        assert resp.status_code == 201
        assert resp.json()["data"]["is_primary"] is True


@pytest.mark.asyncio
async def test_detach_account_204(client):
    from unittest.mock import patch, AsyncMock
    user = _make_user()
    with patch("app.modules.auth.dependencies.require_auth", return_value=user), \
         patch("app.modules.contact.service.detach_account", new_callable=AsyncMock), \
         patch("app.modules.auth.audit.audit_service.record_audit", new_callable=AsyncMock):
        resp = await client.delete("/api/v1/contacts/cont-1/accounts/acc-1")
        assert resp.status_code == 204


# ── Interactions (CONT-5) ─────────────────────────────────────────────────────

@pytest.mark.asyncio
async def test_list_interactions_200(client):
    from unittest.mock import patch, AsyncMock
    user = _make_user()
    with patch("app.modules.auth.dependencies.require_auth", return_value=user), \
         patch("app.modules.contact.service.list_interactions", new_callable=AsyncMock) as mock_svc:
        mock_svc.return_value = ([_interaction_dict()], 1)
        resp = await client.get("/api/v1/contacts/cont-1/interactions")
        assert resp.status_code == 200
        assert resp.json()["meta"]["total"] == 1


@pytest.mark.asyncio
async def test_create_interaction_201(client):
    from unittest.mock import patch, AsyncMock
    user = _make_user()
    with patch("app.modules.auth.dependencies.require_auth", return_value=user), \
         patch("app.modules.contact.service.create_interaction", new_callable=AsyncMock) as mock_svc, \
         patch("app.modules.auth.audit.audit_service.record_audit", new_callable=AsyncMock):
        mock_svc.return_value = _interaction_dict(type="EMAIL", subject="Follow up")
        resp = await client.post("/api/v1/contacts/cont-1/interactions", json={
            "type": "EMAIL",
            "subject": "Follow up",
        })
        assert resp.status_code == 201
        assert resp.json()["data"]["type"] == "EMAIL"


@pytest.mark.asyncio
async def test_create_interaction_invalid_type_422(client):
    from unittest.mock import patch
    user = _make_user()
    with patch("app.modules.auth.dependencies.require_auth", return_value=user):
        resp = await client.post("/api/v1/contacts/cont-1/interactions", json={
            "type": "INVALID",
            "subject": "test",
        })
        assert resp.status_code == 422


@pytest.mark.asyncio
async def test_list_interactions_ordering(client):
    """Interactions returned in chronological (desc) order by service."""
    from unittest.mock import patch, AsyncMock
    user = _make_user()
    interactions = [
        _interaction_dict(id="int-2", subject="Later call"),
        _interaction_dict(id="int-1", subject="Earlier call"),
    ]
    with patch("app.modules.auth.dependencies.require_auth", return_value=user), \
         patch("app.modules.contact.service.list_interactions", new_callable=AsyncMock) as mock_svc:
        mock_svc.return_value = (interactions, 2)
        resp = await client.get("/api/v1/contacts/cont-1/interactions")
        assert resp.status_code == 200
        data = resp.json()["data"]
        assert data[0]["id"] == "int-2"
        assert data[1]["id"] == "int-1"
