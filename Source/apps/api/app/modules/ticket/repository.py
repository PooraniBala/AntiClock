"""Ticket module — data access layer (TICK-1, TICK-3, TICK-4, TICK-5)."""
from __future__ import annotations
from datetime import datetime, timezone
from typing import Optional, List
from prisma import Prisma
from prisma.models import Ticket, TicketNote


# ── Ticket CRUD ───────────────────────────────────────────────────────────────

async def create_ticket(
    db: Prisma,
    *,
    ticket_number: str,
    subject: str,
    description: Optional[str],
    status: str,
    priority: str,
    category: str,
    channel: str,
    assignee_id: Optional[str],
    account_id: Optional[str],
    contact_id: Optional[str],
    project_id: Optional[str],
) -> Ticket:
    data: dict = {
        "ticketNumber": ticket_number,
        "subject": subject,
        "status": status,
        "priority": priority,
        "category": category,
        "channel": channel,
    }
    if description is not None:
        data["description"] = description
    if assignee_id is not None:
        data["assigneeId"] = assignee_id
    if account_id is not None:
        data["accountId"] = account_id
    if contact_id is not None:
        data["contactId"] = contact_id
    if project_id is not None:
        data["projectId"] = project_id
    return await db.ticket.create(data=data)


async def get_ticket(db: Prisma, ticket_id: str) -> Optional[Ticket]:
    return await db.ticket.find_unique(
        where={"id": ticket_id},
        include={"notes": True},
    )


async def get_ticket_by_number(db: Prisma, ticket_number: str) -> Optional[Ticket]:
    return await db.ticket.find_unique(where={"ticketNumber": ticket_number})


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
    where: dict = {"deletedAt": None}
    if status:
        where["status"] = status
    if priority:
        where["priority"] = priority
    if category:
        where["category"] = category
    if assignee_id:
        where["assigneeId"] = assignee_id
    if account_id:
        where["accountId"] = account_id
    return await db.ticket.find_many(
        where=where,
        skip=skip,
        take=take,
        order={"createdAt": "desc"},
        include={"notes": True},
    )


async def update_ticket(
    db: Prisma,
    ticket_id: str,
    data: dict,
) -> Ticket:
    return await db.ticket.update(
        where={"id": ticket_id},
        data=data,
        include={"notes": True},
    )


async def soft_delete_ticket(db: Prisma, ticket_id: str) -> Ticket:
    return await db.ticket.update(
        where={"id": ticket_id},
        data={"deletedAt": datetime.now(timezone.utc)},
    )


# ── TicketNote CRUD ───────────────────────────────────────────────────────────

async def create_note(
    db: Prisma,
    ticket_id: str,
    body: str,
    is_internal: bool = False,
) -> TicketNote:
    return await db.ticketnote.create(
        data={"ticketId": ticket_id, "body": body, "isInternal": is_internal}
    )


async def list_notes(
    db: Prisma,
    ticket_id: str,
    include_internal: bool = True,
) -> List[TicketNote]:
    where: dict = {"ticketId": ticket_id}
    if not include_internal:
        where["isInternal"] = False
    return await db.ticketnote.find_many(
        where=where,
        order={"createdAt": "asc"},
    )


async def count_tickets(db: Prisma) -> int:
    return await db.ticket.count()
