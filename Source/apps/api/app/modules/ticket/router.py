"""Ticket module — FastAPI router (TICK-3, TICK-4, TICK-5)."""
from __future__ import annotations
from typing import Optional

from fastapi import APIRouter, Depends, Query, Request
from prisma.models import User

from app.db.client import get_db
from app.modules.auth.dependencies import require_auth
from .schemas import (
    TicketCreate,
    TicketUpdate,
    TicketOut,
    TicketWithNotesOut,
    TicketNoteCreate,
    TicketNoteOut,
)
from . import service

router = APIRouter(prefix="/api/v1/tickets", tags=["Tickets"])


def _envelope(data, meta: Optional[dict] = None) -> dict:
    return {"data": data, "error": None, "meta": meta or {}}


@router.post("", status_code=201)
async def create_ticket(
    payload: TicketCreate,
    request: Request,
    current_user: User = Depends(require_auth),
):
    db = get_db()
    ticket = await service.create_ticket(
        db, payload,
        actor_id=current_user.id,
        ip=request.client.host if request.client else None,
    )
    return _envelope(TicketOut.model_validate(ticket).model_dump(), {"created": True})


@router.get("", response_model=dict)
async def list_tickets(
    status: Optional[str] = Query(None),
    priority: Optional[str] = Query(None),
    category: Optional[str] = Query(None),
    assignee_id: Optional[str] = Query(None),
    account_id: Optional[str] = Query(None),
    skip: int = Query(0, ge=0),
    take: int = Query(50, ge=1, le=200),
    current_user: User = Depends(require_auth),
):
    db = get_db()
    tickets = await service.list_tickets(
        db,
        status=status,
        priority=priority,
        category=category,
        assignee_id=assignee_id,
        account_id=account_id,
        skip=skip,
        take=take,
    )
    return _envelope(
        [TicketOut.model_validate(t).model_dump() for t in tickets],
        {"total": len(tickets), "skip": skip, "take": take},
    )


@router.get("/{ticket_id}", response_model=dict)
async def get_ticket(
    ticket_id: str,
    current_user: User = Depends(require_auth),
):
    db = get_db()
    ticket = await service.get_ticket(db, ticket_id)
    return _envelope(TicketWithNotesOut.model_validate(ticket).model_dump())


@router.patch("/{ticket_id}", response_model=dict)
async def update_ticket(
    ticket_id: str,
    payload: TicketUpdate,
    request: Request,
    current_user: User = Depends(require_auth),
):
    db = get_db()
    ticket = await service.update_ticket(
        db, ticket_id, payload,
        actor_id=current_user.id,
        ip=request.client.host if request.client else None,
    )
    return _envelope(TicketWithNotesOut.model_validate(ticket).model_dump())


@router.delete("/{ticket_id}", status_code=204)
async def delete_ticket(
    ticket_id: str,
    request: Request,
    current_user: User = Depends(require_auth),
):
    db = get_db()
    await service.delete_ticket(
        db, ticket_id,
        actor_id=current_user.id,
        ip=request.client.host if request.client else None,
    )


# ── Notes endpoints ────────────────────────────────────────────────────────────

@router.post("/{ticket_id}/notes", status_code=201)
async def add_note(
    ticket_id: str,
    payload: TicketNoteCreate,
    request: Request,
    current_user: User = Depends(require_auth),
):
    db = get_db()
    note = await service.add_note(
        db, ticket_id, payload,
        actor_id=current_user.id,
        ip=request.client.host if request.client else None,
    )
    return _envelope(TicketNoteOut.model_validate(note).model_dump(), {"created": True})


@router.get("/{ticket_id}/notes", response_model=dict)
async def list_notes(
    ticket_id: str,
    include_internal: bool = Query(True),
    current_user: User = Depends(require_auth),
):
    db = get_db()
    notes = await service.list_notes(db, ticket_id, include_internal=include_internal)
    return _envelope(
        [TicketNoteOut.model_validate(n).model_dump() for n in notes],
        {"total": len(notes)},
    )
