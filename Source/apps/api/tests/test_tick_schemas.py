"""TICK-2: Pydantic schema parse tests."""
import pytest
from app.modules.ticket.schemas import (
    TicketCreate,
    TicketUpdate,
    TicketNoteCreate,
    TicketOut,
    TicketNoteOut,
    TicketStatusEnum,
    TicketPriorityEnum,
    TicketCategoryEnum,
    TicketChannelEnum,
)
from pydantic import ValidationError


def test_ticket_create_minimal():
    t = TicketCreate(subject="Server down")
    assert t.subject == "Server down"
    assert t.status == TicketStatusEnum.OPEN
    assert t.priority == TicketPriorityEnum.MEDIUM
    assert t.channel == TicketChannelEnum.EMAIL


def test_ticket_create_all_channels():
    for ch in TicketChannelEnum:
        t = TicketCreate(subject="Test", channel=ch)
        assert t.channel == ch


def test_ticket_create_all_priorities():
    for p in TicketPriorityEnum:
        t = TicketCreate(subject="Test", priority=p)
        assert t.priority == p


def test_ticket_create_all_categories():
    for c in TicketCategoryEnum:
        t = TicketCreate(subject="Test", category=c)
        assert t.category == c


def test_ticket_create_missing_subject():
    with pytest.raises(ValidationError):
        TicketCreate(subject="")


def test_ticket_update_partial():
    u = TicketUpdate(status=TicketStatusEnum.RESOLVED)
    assert u.status == TicketStatusEnum.RESOLVED
    assert u.subject is None


def test_ticket_note_create():
    n = TicketNoteCreate(body="Looking into the issue", isInternal=True)
    assert n.isInternal is True


def test_ticket_note_create_empty_body():
    with pytest.raises(ValidationError):
        TicketNoteCreate(body="")


def test_ticket_out_from_attributes():
    from datetime import datetime, timezone
    now = datetime.now(timezone.utc)
    data = {
        "id": "t1",
        "ticketNumber": "TKT-0001",
        "subject": "Bug",
        "description": None,
        "status": "OPEN",
        "priority": "MEDIUM",
        "category": "SUPPORT",
        "channel": "EMAIL",
        "resolvedAt": None,
        "closedAt": None,
        "firstResponseAt": None,
        "assigneeId": None,
        "accountId": None,
        "contactId": None,
        "projectId": None,
        "createdAt": now,
        "updatedAt": now,
    }

    class FakeTicket:
        pass

    obj = FakeTicket()
    for k, v in data.items():
        setattr(obj, k, v)

    out = TicketOut.model_validate(obj)
    assert out.ticketNumber == "TKT-0001"


def test_priority_enum_values():
    assert TicketPriorityEnum.CRITICAL.value == "CRITICAL"
    assert TicketPriorityEnum.HIGH.value == "HIGH"
    assert TicketPriorityEnum.MEDIUM.value == "MEDIUM"
    assert TicketPriorityEnum.LOW.value == "LOW"


def test_status_enum_values():
    assert TicketStatusEnum.OPEN.value == "OPEN"
    assert TicketStatusEnum.RESOLVED.value == "RESOLVED"
    assert TicketStatusEnum.CLOSED.value == "CLOSED"
