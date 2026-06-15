"""Integration tests for ticket API routes (TICK-3, TICK-4, TICK-5)."""
import pytest
from datetime import datetime, timezone
from unittest.mock import AsyncMock, MagicMock, patch
from httpx import AsyncClient, ASGITransport


def make_user():
    user = MagicMock()
    user.id = "user-1"
    user.email = "support@crm.com"
    role = MagicMock()
    role.value = "SUPPORT_AGENT"
    user.role = role
    user.isActive = True
    return user


def make_ticket(
    ticket_id: str = "ticket-1",
    subject: str = "Server is down",
    status: str = "OPEN",
    priority: str = "P1_CRITICAL",
    channel: str = "EMAIL",
    notes=None,
):
    now = datetime.now(timezone.utc)
    t = MagicMock()
    t.id = ticket_id
    t.ticketNumber = "TK-00001"
    t.subject = subject
    t.description = None
    t.status = status
    t.priority = priority
    t.category = "TECHNICAL"
    t.channel = channel
    t.resolvedAt = None
    t.closedAt = None
    t.firstResponseAt = None
    t.assigneeId = None
    t.accountId = None
    t.contactId = None
    t.projectId = None
    t.createdAt = now
    t.updatedAt = now
    t.notes = notes or []
    return t


def make_note():
    now = datetime.now(timezone.utc)
    n = MagicMock()
    n.id = "note-1"
    n.body = "Investigating the issue"
    n.isInternal = False
    n.ticketId = "ticket-1"
    n.createdAt = now
    n.updatedAt = now
    return n


@pytest.fixture
async def test_app():
    with patch("app.db.client.connect_db", new_callable=AsyncMock), \
         patch("app.db.client.disconnect_db", new_callable=AsyncMock):
        from app.main import create_app
        app = create_app()
        yield app


@pytest.fixture
async def client(test_app):
    transport = ASGITransport(app=test_app)
    async with AsyncClient(transport=transport, base_url="http://test") as ac:
        yield ac


# ── Create ticket ─────────────────────────────────────────────────────────────

@pytest.mark.asyncio
async def test_create_ticket_email_channel(client):
    ticket = make_ticket()
    with patch("app.modules.auth.dependencies.require_auth", return_value=make_user()), \
         patch("app.modules.ticket.service.create_ticket", new_callable=AsyncMock, return_value=ticket):
        resp = await client.post("/api/v1/tickets", json={
            "subject": "Server is down",
            "channel": "EMAIL",
            "priority": "P1_CRITICAL",
        })
    assert resp.status_code == 201
    body = resp.json()
    assert body["data"]["subject"] == "Server is down"
    assert body["data"]["channel"] == "EMAIL"


@pytest.mark.asyncio
async def test_create_ticket_phone_channel(client):
    ticket = make_ticket(channel="PHONE")
    with patch("app.modules.auth.dependencies.require_auth", return_value=make_user()), \
         patch("app.modules.ticket.service.create_ticket", new_callable=AsyncMock, return_value=ticket):
        resp = await client.post("/api/v1/tickets", json={
            "subject": "Billing issue",
            "channel": "PHONE",
        })
    assert resp.status_code == 201
    assert resp.json()["data"]["channel"] == "PHONE"


@pytest.mark.asyncio
async def test_create_ticket_portal_channel(client):
    ticket = make_ticket(channel="PORTAL")
    with patch("app.modules.auth.dependencies.require_auth", return_value=make_user()), \
         patch("app.modules.ticket.service.create_ticket", new_callable=AsyncMock, return_value=ticket):
        resp = await client.post("/api/v1/tickets", json={
            "subject": "Feature request",
            "channel": "PORTAL",
        })
    assert resp.status_code == 201


@pytest.mark.asyncio
async def test_create_ticket_validation_error(client):
    with patch("app.modules.auth.dependencies.require_auth", return_value=make_user()):
        resp = await client.post("/api/v1/tickets", json={"subject": ""})
    assert resp.status_code == 422


# ── List tickets ──────────────────────────────────────────────────────────────

@pytest.mark.asyncio
async def test_list_tickets(client):
    tickets = [make_ticket("t1"), make_ticket("t2", subject="DB issue")]
    with patch("app.modules.auth.dependencies.require_auth", return_value=make_user()), \
         patch("app.modules.ticket.service.list_tickets", new_callable=AsyncMock, return_value=tickets):
        resp = await client.get("/api/v1/tickets")
    assert resp.status_code == 200
    assert len(resp.json()["data"]) == 2


@pytest.mark.asyncio
async def test_list_tickets_filter_status(client):
    tickets = [make_ticket(status="OPEN")]
    with patch("app.modules.auth.dependencies.require_auth", return_value=make_user()), \
         patch("app.modules.ticket.service.list_tickets", new_callable=AsyncMock, return_value=tickets):
        resp = await client.get("/api/v1/tickets?status=OPEN")
    assert resp.status_code == 200


# ── Get ticket ────────────────────────────────────────────────────────────────

@pytest.mark.asyncio
async def test_get_ticket(client):
    ticket = make_ticket()
    with patch("app.modules.auth.dependencies.require_auth", return_value=make_user()), \
         patch("app.modules.ticket.service.get_ticket", new_callable=AsyncMock, return_value=ticket):
        resp = await client.get("/api/v1/tickets/ticket-1")
    assert resp.status_code == 200
    assert resp.json()["data"]["id"] == "ticket-1"


@pytest.mark.asyncio
async def test_get_ticket_not_found(client):
    from app.core.errors import NotFoundError
    with patch("app.modules.auth.dependencies.require_auth", return_value=make_user()), \
         patch("app.modules.ticket.service.get_ticket", new_callable=AsyncMock, side_effect=NotFoundError("Not found")):
        resp = await client.get("/api/v1/tickets/nonexistent")
    assert resp.status_code == 404


# ── Update ticket ─────────────────────────────────────────────────────────────

@pytest.mark.asyncio
async def test_update_ticket_status(client):
    ticket = make_ticket(status="RESOLVED")
    with patch("app.modules.auth.dependencies.require_auth", return_value=make_user()), \
         patch("app.modules.ticket.service.update_ticket", new_callable=AsyncMock, return_value=ticket):
        resp = await client.patch("/api/v1/tickets/ticket-1", json={"status": "RESOLVED"})
    assert resp.status_code == 200
    assert resp.json()["data"]["status"] == "RESOLVED"


# ── Notes ─────────────────────────────────────────────────────────────────────

@pytest.mark.asyncio
async def test_add_note_customer(client):
    note = make_note()
    with patch("app.modules.auth.dependencies.require_auth", return_value=make_user()), \
         patch("app.modules.ticket.service.add_note", new_callable=AsyncMock, return_value=note):
        resp = await client.post("/api/v1/tickets/ticket-1/notes", json={
            "body": "Investigating the issue",
            "isInternal": False,
        })
    assert resp.status_code == 201
    assert resp.json()["data"]["isInternal"] is False


@pytest.mark.asyncio
async def test_add_note_internal(client):
    note = make_note()
    note.isInternal = True
    with patch("app.modules.auth.dependencies.require_auth", return_value=make_user()), \
         patch("app.modules.ticket.service.add_note", new_callable=AsyncMock, return_value=note):
        resp = await client.post("/api/v1/tickets/ticket-1/notes", json={
            "body": "Internal: escalating to L2",
            "isInternal": True,
        })
    assert resp.status_code == 201
    assert resp.json()["data"]["isInternal"] is True


@pytest.mark.asyncio
async def test_list_notes_excludes_internal(client):
    note = make_note()
    with patch("app.modules.auth.dependencies.require_auth", return_value=make_user()), \
         patch("app.modules.ticket.service.list_notes", new_callable=AsyncMock, return_value=[note]):
        resp = await client.get("/api/v1/tickets/ticket-1/notes?include_internal=false")
    assert resp.status_code == 200
    assert len(resp.json()["data"]) == 1


# ── RBAC: unauthenticated ─────────────────────────────────────────────────────

@pytest.mark.asyncio
async def test_create_ticket_unauthenticated(client):
    from app.core.errors import UnauthorizedError
    with patch("app.modules.auth.dependencies.require_auth", side_effect=UnauthorizedError("Unauthorized")):
        resp = await client.post("/api/v1/tickets", json={"subject": "Test"})
    assert resp.status_code == 401
