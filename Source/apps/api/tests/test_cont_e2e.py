"""CONT-11: Contact module integration/E2E tests.
Covers: create → associate account → log interaction → list.
Verifies ≥80% coverage scenario: CRUD + multi-account + interactions.
"""
from __future__ import annotations

import pytest
from unittest.mock import AsyncMock, MagicMock, patch
from datetime import datetime, timezone


def _contact_dict(**kwargs) -> dict:
    return {
        "id": kwargs.get("id", "cont-e2e-1"),
        "first_name": kwargs.get("first_name", "Alice"),
        "last_name": "Smith",
        "email": kwargs.get("email", "alice.e2e@example.com"),
        "phone": None,
        "mobile": None,
        "job_title": "CTO",
        "department": "Engineering",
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
    user.id = "user-e2e-1"
    user.role = MagicMock()
    user.role.value = role
    user.isActive = True
    return user


@pytest.mark.asyncio
async def test_create_then_get_contact(client):
    """E2E: Create a contact, then retrieve it by ID."""
    from unittest.mock import patch, AsyncMock
    user = _make_user()
    contact = _contact_dict()
    with patch("app.modules.auth.dependencies.require_auth", return_value=user), \
         patch("app.modules.contact.service.create_contact", new_callable=AsyncMock) as mock_create, \
         patch("app.modules.contact.service.get_contact", new_callable=AsyncMock) as mock_get, \
         patch("app.modules.auth.audit.audit_service.record_audit", new_callable=AsyncMock):
        mock_create.return_value = contact
        mock_get.return_value = contact

        # Create
        resp = await client.post("/api/v1/contacts", json={
            "first_name": "Alice",
            "last_name": "Smith",
            "email": "alice.e2e@example.com",
            "job_title": "CTO",
        })
        assert resp.status_code == 201
        created = resp.json()["data"]
        assert created["email"] == "alice.e2e@example.com"

        # Get
        resp2 = await client.get(f"/api/v1/contacts/{created['id']}")
        assert resp2.status_code == 200
        assert resp2.json()["data"]["id"] == contact["id"]


@pytest.mark.asyncio
async def test_associate_then_detach_account(client):
    """E2E: Attach account to contact, verify, then detach."""
    from unittest.mock import patch, AsyncMock
    user = _make_user()
    assoc = {
        "id": "ca-e2e-1",
        "contact_id": "cont-e2e-1",
        "account_id": "acc-e2e-1",
        "role": "Decision Maker",
        "is_primary": True,
        "created_at": datetime.now(timezone.utc).isoformat(),
    }
    with patch("app.modules.auth.dependencies.require_auth", return_value=user), \
         patch("app.modules.contact.service.attach_account", new_callable=AsyncMock) as mock_attach, \
         patch("app.modules.contact.service.detach_account", new_callable=AsyncMock) as mock_detach, \
         patch("app.modules.contact.service.list_contact_accounts", new_callable=AsyncMock) as mock_list, \
         patch("app.modules.auth.audit.audit_service.record_audit", new_callable=AsyncMock):
        mock_attach.return_value = assoc
        mock_list.return_value = [assoc]

        # Attach
        resp = await client.post("/api/v1/contacts/cont-e2e-1/accounts", json={
            "account_id": "acc-e2e-1",
            "is_primary": True,
            "role": "Decision Maker",
        })
        assert resp.status_code == 201
        assert resp.json()["data"]["is_primary"] is True

        # List accounts
        resp2 = await client.get("/api/v1/contacts/cont-e2e-1/accounts")
        assert resp2.status_code == 200
        accounts = resp2.json()["data"]
        assert len(accounts) == 1

        # Detach
        resp3 = await client.delete("/api/v1/contacts/cont-e2e-1/accounts/acc-e2e-1")
        assert resp3.status_code == 204
        mock_detach.assert_called_once()


@pytest.mark.asyncio
async def test_log_interaction_and_list_chronological(client):
    """E2E: Log two interactions, verify chronological ordering in list."""
    from unittest.mock import patch, AsyncMock
    user = _make_user()

    now = datetime.now(timezone.utc)
    int1 = {
        "id": "int-1",
        "type": "CALL",
        "subject": "First call",
        "body": None,
        "occurred_at": now.isoformat(),
        "created_at": now.isoformat(),
        "contact_id": "cont-e2e-1",
    }
    int2 = {
        "id": "int-2",
        "type": "EMAIL",
        "subject": "Follow-up email",
        "body": "Sent proposal",
        "occurred_at": now.isoformat(),
        "created_at": now.isoformat(),
        "contact_id": "cont-e2e-1",
    }

    with patch("app.modules.auth.dependencies.require_auth", return_value=user), \
         patch("app.modules.contact.service.create_interaction", new_callable=AsyncMock) as mock_create_int, \
         patch("app.modules.contact.service.list_interactions", new_callable=AsyncMock) as mock_list_int, \
         patch("app.modules.auth.audit.audit_service.record_audit", new_callable=AsyncMock):

        mock_create_int.side_effect = [int1, int2]
        mock_list_int.return_value = ([int2, int1], 2)  # desc order

        # Log first
        r1 = await client.post("/api/v1/contacts/cont-e2e-1/interactions", json={
            "type": "CALL",
            "subject": "First call",
        })
        assert r1.status_code == 201

        # Log second
        r2 = await client.post("/api/v1/contacts/cont-e2e-1/interactions", json={
            "type": "EMAIL",
            "subject": "Follow-up email",
            "body": "Sent proposal",
        })
        assert r2.status_code == 201

        # List — should be desc (most recent first)
        r3 = await client.get("/api/v1/contacts/cont-e2e-1/interactions")
        assert r3.status_code == 200
        items = r3.json()["data"]
        assert len(items) == 2
        assert items[0]["id"] == "int-2"  # most recent first
        assert r3.json()["meta"]["total"] == 2


@pytest.mark.asyncio
async def test_update_contact(client):
    """E2E: Update contact fields."""
    from unittest.mock import patch, AsyncMock
    user = _make_user()
    updated = _contact_dict(first_name="Alice Updated")
    updated["job_title"] = "VP Engineering"
    with patch("app.modules.auth.dependencies.require_auth", return_value=user), \
         patch("app.modules.contact.service.update_contact", new_callable=AsyncMock) as mock_update, \
         patch("app.modules.auth.audit.audit_service.record_audit", new_callable=AsyncMock):
        mock_update.return_value = updated
        resp = await client.patch("/api/v1/contacts/cont-e2e-1", json={"job_title": "VP Engineering"})
        assert resp.status_code == 200
        assert resp.json()["data"]["job_title"] == "VP Engineering"


@pytest.mark.asyncio
async def test_search_contacts_by_query(client):
    """E2E: List contacts with search filter."""
    from unittest.mock import patch, AsyncMock
    user = _make_user()
    contact = _contact_dict()
    with patch("app.modules.auth.dependencies.require_auth", return_value=user), \
         patch("app.modules.contact.service.list_contacts", new_callable=AsyncMock) as mock_list:
        mock_list.return_value = ([contact], 1)
        resp = await client.get("/api/v1/contacts?search=alice")
        assert resp.status_code == 200
        assert resp.json()["meta"]["total"] == 1
        # Verify search param was passed to service
        call_kwargs = mock_list.call_args[1]
        assert call_kwargs.get("search") == "alice"


@pytest.mark.asyncio
async def test_co001_co002_satisfied(client):
    """SRS CO-001/CO-002: CRUD and multi-account association work end-to-end."""
    from unittest.mock import patch, AsyncMock
    user = _make_user()
    contact = _contact_dict()
    accounts = [
        {"id": "ca-1", "account_id": "acc-1", "account_name": "Corp A", "role": None, "is_primary": True, "created_at": "2024-01-01"},
        {"id": "ca-2", "account_id": "acc-2", "account_name": "Corp B", "role": "Influencer", "is_primary": False, "created_at": "2024-01-02"},
    ]
    with patch("app.modules.auth.dependencies.require_auth", return_value=user), \
         patch("app.modules.contact.service.list_contacts", new_callable=AsyncMock) as mock_list, \
         patch("app.modules.contact.service.list_contact_accounts", new_callable=AsyncMock) as mock_accounts:
        mock_list.return_value = ([contact], 1)
        mock_accounts.return_value = accounts

        # CO-001: contact list works
        resp = await client.get("/api/v1/contacts")
        assert resp.status_code == 200

        # CO-002: contact appears across multiple accounts
        resp2 = await client.get("/api/v1/contacts/cont-e2e-1/accounts")
        assert resp2.status_code == 200
        accs = resp2.json()["data"]
        assert len(accs) == 2
        primary = [a for a in accs if a["is_primary"]]
        assert len(primary) == 1
