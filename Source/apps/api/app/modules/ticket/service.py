"""Ticket module — service layer (TICK-3, TICK-4, TICK-5)."""
from __future__ import annotations
from datetime import datetime, timezone
from typing import Optional, List

from prisma import Prisma
from prisma.models import Ticket, TicketNote

from app.core.errors import NotFoundError
from app.modules.auth.audit import audit_service
from . import repository as repo
from .schemas import TicketCreate, TicketUpdate, TicketNoteCreate


async def _next_ticket_number(db: Prisma) -> str:
    count = await repo.count_tickets(db)
    return f"TK-{count + 1:05d}"


async def create_ticket(
    db: Prisma,
    payload: TicketCreate,
    actor_id: str,
    ip: Optional[str] = None,
) -> Ticket:
    ticket_number = await _next_ticket_number(db)
    ticket = await repo.create_ticket(
        db,
        ticket_number=ticket_number,
        subject=payload.subject,
        description=payload.description,
        status=payload.status.value if payload.status else "OPEN",
        priority=payload.priority.value if payload.priority else "MEDIUM",
        category=payload.category.value if payload.category else "SUPPORT",
        channel=payload.channel.value if payload.channel else "EMAIL",
        assignee_id=payload.assigneeId,
        account_id=payload.accountId,
        contact_id=payload.contactId,
        project_id=payload.projectId,
    )
    await audit_service.record_audit(
        db,
        actor_id=actor_id,
        action="CREATE",
        resource="Ticket",
        record_id=ticket.id,
        changes={"after": {"subject": ticket.subject, "status": ticket.status, "channel": ticket.channel}},
        ip_address=ip,
    )
    return ticket


async def get_ticket(db: Prisma, ticket_id: str) -> Ticket:
    ticket = await repo.get_ticket(db, ticket_id)
    if not ticket:
        raise NotFoundError(f"Ticket {ticket_id} not found")
    return ticket


async def list_tickets(
    db: Prisma,
    status: Optional[str] = None,
    priority: Optional[str] = None,
    category: Optional[str] = None,
    assignee_id: Optional[str] = None,
    account_id: Optional[str] = None,
    skip: int = 0,
    take: int = 50,
) -> List[Ticket]:
    return await repo.list_tickets(
        db,
        status=status,
        priority=priority,
        category=category,
        assignee_id=assignee_id,
        account_id=account_id,
        skip=skip,
        take=take,
    )


async def update_ticket(
    db: Prisma,
    ticket_id: str,
    payload: TicketUpdate,
    actor_id: str,
    ip: Optional[str] = None,
) -> Ticket:
    existing = await repo.get_ticket(db, ticket_id)
    if not existing:
        raise NotFoundError(f"Ticket {ticket_id} not found")

    data: dict = {}
    if payload.subject is not None:
        data["subject"] = payload.subject
    if payload.description is not None:
        data["description"] = payload.description
    if payload.status is not None:
        data["status"] = payload.status.value
        if payload.status.value == "RESOLVED" and not existing.resolvedAt:
            data["resolvedAt"] = datetime.now(timezone.utc)
        if payload.status.value == "CLOSED" and not existing.closedAt:
            data["closedAt"] = datetime.now(timezone.utc)
    if payload.priority is not None:
        data["priority"] = payload.priority.value
    if payload.category is not None:
        data["category"] = payload.category.value
    if payload.channel is not None:
        data["channel"] = payload.channel.value
    if payload.assigneeId is not None:
        data["assigneeId"] = payload.assigneeId
    if payload.accountId is not None:
        data["accountId"] = payload.accountId
    if payload.contactId is not None:
        data["contactId"] = payload.contactId
    if payload.projectId is not None:
        data["projectId"] = payload.projectId

    ticket = await repo.update_ticket(db, ticket_id, data)
    await audit_service.record_audit(
        db,
        actor_id=actor_id,
        action="UPDATE",
        resource="Ticket",
        record_id=ticket.id,
        changes={"after": data},
        ip_address=ip,
    )
    return ticket


async def delete_ticket(
    db: Prisma,
    ticket_id: str,
    actor_id: str,
    ip: Optional[str] = None,
) -> None:
    existing = await repo.get_ticket(db, ticket_id)
    if not existing:
        raise NotFoundError(f"Ticket {ticket_id} not found")
    await repo.soft_delete_ticket(db, ticket_id)
    await audit_service.record_audit(
        db,
        actor_id=actor_id,
        action="DELETE",
        resource="Ticket",
        record_id=ticket_id,
        changes={},
        ip_address=ip,
    )


# ── Notes ─────────────────────────────────────────────────────────────────────

async def add_note(
    db: Prisma,
    ticket_id: str,
    payload: TicketNoteCreate,
    actor_id: str,
    ip: Optional[str] = None,
) -> TicketNote:
    existing = await repo.get_ticket(db, ticket_id)
    if not existing:
        raise NotFoundError(f"Ticket {ticket_id} not found")

    # Set firstResponseAt if this is the first note and not internal
    if not existing.firstResponseAt and not payload.isInternal:
        await repo.update_ticket(db, ticket_id, {"firstResponseAt": datetime.now(timezone.utc)})

    note = await repo.create_note(db, ticket_id, payload.body, payload.isInternal or False)
    await audit_service.record_audit(
        db,
        actor_id=actor_id,
        action="CREATE",
        resource="TicketNote",
        record_id=note.id,
        changes={"after": {"ticketId": ticket_id, "isInternal": note.isInternal}},
        ip_address=ip,
    )
    return note


async def list_notes(
    db: Prisma,
    ticket_id: str,
    include_internal: bool = True,
) -> List[TicketNote]:
    existing = await repo.get_ticket(db, ticket_id)
    if not existing:
        raise NotFoundError(f"Ticket {ticket_id} not found")
    return await repo.list_notes(db, ticket_id, include_internal=include_internal)
