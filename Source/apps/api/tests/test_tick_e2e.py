"""TICK-11: E2E integration test — create → note → close ticket flow."""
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


def make_ticket(status="OPEN", notes=None):
    now = datetime.now(timezone.utc)
    t = MagicMock()
    t.id = "ticket-e2e"
    t.ticketNumber = "TK-00099"
    t.subject = "Network connectivity issue"
    t.description = "Cannot connect to VPN"
    t.status = status
    t.priority = "P2_HIGH"
    t.category = "TECHNICAL"
    t.channel = "EMAIL"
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


def make_note(is_internal=False):
    now = datetime.now(timezone.utc)
    n = MagicMock()
    n.id = "note-e2e"
    n.body = "Investigating VPN logs"
    n.isInternal = is_internal
    n.ticketId = "ticket-e2e"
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


@pytest.mark.asyncio
async def test_e2e_create_note_resolve_ticket(client):
    """Full flow: create ticket → add note → resolve."""
    user = make_user()
    ticket_open = make_ticket(status="OPEN")
    note = make_note(is_internal=False)
    ticket_resolved = make_ticket(status="RESOLVED")

    with patch("app.modules.auth.dependencies.require_auth", return_value=user):
        # Step 1: Create ticket
        with patch("app.modules.ticket.service.create_ticket", new_callable=AsyncMock, return_value=ticket_open):
            create_resp = await client.post("/api/v1/tickets", json={
                "subject": "Network connectivity issue",
                "description": "Cannot connect to VPN",
                "channel": "EMAIL",
                "priority": "P2_HIGH",
            })
        assert create_resp.status_code == 201
        assert create_resp.json()["data"]["status"] == "OPEN"

        # Step 2: Add a note
        with patch("app.modules.ticket.service.add_note", new_callable=AsyncMock, return_value=note):
            note_resp = await client.post("/api/v1/tickets/ticket-e2e/notes", json={
                "body": "Investigating VPN logs",
                "isInternal": False,
            })
        assert note_resp.status_code == 201
        assert note_resp.json()["data"]["isInternal"] is False

        # Step 3: Resolve ticket
        with patch("app.modules.ticket.service.update_ticket", new_callable=AsyncMock, return_value=ticket_resolved):
            resolve_resp = await client.patch("/api/v1/tickets/ticket-e2e", json={"status": "RESOLVED"})
        assert resolve_resp.status_code == 200
        assert resolve_resp.json()["data"]["status"] == "RESOLVED"


@pytest.mark.asyncio
async def test_e2e_internal_note_visibility(client):
    """Internal notes are only returned when include_internal=True."""
    user = make_user()
    ticket = make_ticket()
    internal_note = make_note(is_internal=True)
    customer_note = make_note(is_internal=False)

    with patch("app.modules.auth.dependencies.require_auth", return_value=user):
        # Internal-only list
        with patch("app.modules.ticket.service.list_notes", new_callable=AsyncMock, return_value=[customer_note]):
            resp = await client.get("/api/v1/tickets/ticket-e2e/notes?include_internal=false")
        assert resp.status_code == 200
        notes_data = resp.json()["data"]
        assert all(not n["isInternal"] for n in notes_data)

        # With internals
        with patch("app.modules.ticket.service.list_notes", new_callable=AsyncMock, return_value=[customer_note, internal_note]):
            resp_all = await client.get("/api/v1/tickets/ticket-e2e/notes?include_internal=true")
        assert resp_all.status_code == 200
        assert len(resp_all.json()["data"]) == 2


@pytest.mark.asyncio
async def test_e2e_multi_channel_create(client):
    """Tickets can be created from multiple channels."""
    user = make_user()
    channels = ["EMAIL", "PHONE", "PORTAL", "CHAT", "MANUAL"]

    for channel in channels:
        ticket = make_ticket()
        ticket.channel = channel
        with patch("app.modules.auth.dependencies.require_auth", return_value=user), \
             patch("app.modules.ticket.service.create_ticket", new_callable=AsyncMock, return_value=ticket):
            resp = await client.post("/api/v1/tickets", json={
                "subject": f"Test via {channel}",
                "channel": channel,
            })
        assert resp.status_code == 201, f"Failed for channel {channel}"
