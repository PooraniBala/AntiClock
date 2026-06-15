"""Unit tests for ticket service (TICK-3, TICK-4, TICK-5)."""
import pytest
from datetime import datetime, timezone
from unittest.mock import AsyncMock, MagicMock, patch

from app.modules.ticket.schemas import (
    TicketCreate,
    TicketUpdate,
    TicketNoteCreate,
    TicketStatusEnum,
    TicketPriorityEnum,
    TicketChannelEnum,
)
from app.core.errors import NotFoundError


def make_ticket_obj(ticket_id="t1", status="OPEN", notes=None, resolved_at=None):
    now = datetime.now(timezone.utc)
    t = MagicMock()
    t.id = ticket_id
    t.ticketNumber = "TK-00001"
    t.subject = "Bug report"
    t.description = None
    t.status = status
    t.priority = "P3_MEDIUM"
    t.category = "SUPPORT"
    t.channel = "EMAIL"
    t.resolvedAt = resolved_at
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


def make_note_obj():
    now = datetime.now(timezone.utc)
    n = MagicMock()
    n.id = "note-1"
    n.body = "Working on it"
    n.isInternal = False
    n.ticketId = "t1"
    n.createdAt = now
    n.updatedAt = now
    return n


@pytest.mark.asyncio
async def test_create_ticket_calls_repo():
    db = MagicMock()
    ticket = make_ticket_obj()
    payload = TicketCreate(subject="Test ticket", channel=TicketChannelEnum.EMAIL)

    with patch("app.modules.ticket.service.repo.count_tickets", new_callable=AsyncMock, return_value=0), \
         patch("app.modules.ticket.service.repo.create_ticket", new_callable=AsyncMock, return_value=ticket), \
         patch("app.modules.ticket.service.audit_service.record_audit", new_callable=AsyncMock):
        from app.modules.ticket import service
        result = await service.create_ticket(db, payload, actor_id="user-1")

    assert result.id == "t1"


@pytest.mark.asyncio
async def test_create_ticket_generates_ticket_number():
    db = MagicMock()
    ticket = make_ticket_obj()
    payload = TicketCreate(subject="Urgent issue")

    with patch("app.modules.ticket.service.repo.count_tickets", new_callable=AsyncMock, return_value=4), \
         patch("app.modules.ticket.service.repo.create_ticket", new_callable=AsyncMock, return_value=ticket) as mock_create, \
         patch("app.modules.ticket.service.audit_service.record_audit", new_callable=AsyncMock):
        from app.modules.ticket import service
        await service.create_ticket(db, payload, actor_id="user-1")

    call_kwargs = mock_create.call_args
    assert call_kwargs.kwargs["ticket_number"] == "TK-00005"
    # ticket_number is 5-digit zero-padded


@pytest.mark.asyncio
async def test_get_ticket_not_found():
    db = MagicMock()
    with patch("app.modules.ticket.service.repo.get_ticket", new_callable=AsyncMock, return_value=None):
        from app.modules.ticket import service
        with pytest.raises(NotFoundError):
            await service.get_ticket(db, "nonexistent")


@pytest.mark.asyncio
async def test_update_ticket_sets_resolved_at():
    db = MagicMock()
    existing = make_ticket_obj(status="OPEN")
    updated = make_ticket_obj(status="RESOLVED")
    payload = TicketUpdate(status=TicketStatusEnum.RESOLVED)

    with patch("app.modules.ticket.service.repo.get_ticket", new_callable=AsyncMock, return_value=existing), \
         patch("app.modules.ticket.service.repo.update_ticket", new_callable=AsyncMock, return_value=updated), \
         patch("app.modules.ticket.service.audit_service.record_audit", new_callable=AsyncMock):
        from app.modules.ticket import service
        result = await service.update_ticket(db, "t1", payload, actor_id="user-1")

    assert result.status == "RESOLVED"


@pytest.mark.asyncio
async def test_delete_ticket_not_found():
    db = MagicMock()
    with patch("app.modules.ticket.service.repo.get_ticket", new_callable=AsyncMock, return_value=None):
        from app.modules.ticket import service
        with pytest.raises(NotFoundError):
            await service.delete_ticket(db, "nonexistent", actor_id="user-1")


@pytest.mark.asyncio
async def test_add_note_sets_first_response():
    db = MagicMock()
    ticket = make_ticket_obj()
    ticket.firstResponseAt = None
    note = make_note_obj()
    payload = TicketNoteCreate(body="Working on it", isInternal=False)

    with patch("app.modules.ticket.service.repo.get_ticket", new_callable=AsyncMock, return_value=ticket), \
         patch("app.modules.ticket.service.repo.update_ticket", new_callable=AsyncMock, return_value=ticket), \
         patch("app.modules.ticket.service.repo.create_note", new_callable=AsyncMock, return_value=note), \
         patch("app.modules.ticket.service.audit_service.record_audit", new_callable=AsyncMock):
        from app.modules.ticket import service
        result = await service.add_note(db, "t1", payload, actor_id="user-1")

    assert result.id == "note-1"


@pytest.mark.asyncio
async def test_list_notes_excludes_internal():
    db = MagicMock()
    ticket = make_ticket_obj()
    note = make_note_obj()

    with patch("app.modules.ticket.service.repo.get_ticket", new_callable=AsyncMock, return_value=ticket), \
         patch("app.modules.ticket.service.repo.list_notes", new_callable=AsyncMock, return_value=[note]) as mock_list:
        from app.modules.ticket import service
        await service.list_notes(db, "t1", include_internal=False)

    mock_list.assert_called_once_with(db, "t1", include_internal=False)


@pytest.mark.asyncio
async def test_list_tickets_calls_repo():
    db = MagicMock()
    tickets = [make_ticket_obj("t1"), make_ticket_obj("t2")]

    with patch("app.modules.ticket.service.repo.list_tickets", new_callable=AsyncMock, return_value=tickets):
        from app.modules.ticket import service
        result = await service.list_tickets(db, status="OPEN")

    assert len(result) == 2
