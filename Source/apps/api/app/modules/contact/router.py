"""Contact router — /api/v1/contacts endpoints (CONT-3, CONT-4, CONT-5)."""
from __future__ import annotations

from typing import Optional

from fastapi import APIRouter, Depends, Query, Request
from prisma.models import User

from app.db.client import get_db
from app.modules.auth.dependencies import require_auth, require_role
from .schemas import (
    ContactCreateRequest,
    ContactUpdateRequest,
    AttachAccountRequest,
    UpdateAccountAssociationRequest,
    AddRoleTagRequest,
    InteractionCreateRequest,
)
from . import service

router = APIRouter(prefix="/api/v1/contacts", tags=["contacts"])

READ_ROLES = ("ADMIN", "SUPER_ADMIN", "SALES_MANAGER", "SALES_REP", "SUPPORT_AGENT", "SUPPORT_MANAGER", "PROJECT_MANAGER")
WRITE_ROLES = ("ADMIN", "SUPER_ADMIN", "SALES_MANAGER", "SALES_REP")
ADMIN_ROLES = ("ADMIN", "SUPER_ADMIN", "SALES_MANAGER")


def _envelope(data=None, error=None, meta=None):
    return {"data": data, "error": error, "meta": meta}


# ── List & Create ─────────────────────────────────────────────────────────────

@router.get("")
async def list_contacts(
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    search: Optional[str] = Query(None),
    account_id: Optional[str] = Query(None),
    role_tag: Optional[str] = Query(None),
    current_user: User = Depends(require_role(*READ_ROLES)),
):
    db = get_db()
    items, total = await service.list_contacts(
        db, page=page, page_size=page_size,
        search=search, account_id=account_id, role_tag=role_tag,
    )
    return _envelope(
        data=items,
        meta={"total": total, "page": page, "page_size": page_size},
    )


@router.post("", status_code=201)
async def create_contact(
    body: ContactCreateRequest,
    request: Request,
    current_user: User = Depends(require_role(*WRITE_ROLES)),
):
    db = get_db()
    contact = await service.create_contact(
        db,
        body.model_dump(),
        actor_id=str(current_user.id),
        ip=request.client.host if request.client else None,
    )
    return _envelope(data=contact)


# ── Get / Update / Delete ──────────────────────────────────────────────────────

@router.get("/{contact_id}")
async def get_contact(
    contact_id: str,
    current_user: User = Depends(require_role(*READ_ROLES)),
):
    db = get_db()
    contact = await service.get_contact(db, contact_id)
    return _envelope(data=contact)


@router.patch("/{contact_id}")
async def update_contact(
    contact_id: str,
    body: ContactUpdateRequest,
    request: Request,
    current_user: User = Depends(require_role(*WRITE_ROLES)),
):
    db = get_db()
    contact = await service.update_contact(
        db,
        contact_id,
        body.model_dump(exclude_none=True),
        actor_id=str(current_user.id),
        ip=request.client.host if request.client else None,
    )
    return _envelope(data=contact)


@router.delete("/{contact_id}", status_code=204)
async def delete_contact(
    contact_id: str,
    request: Request,
    current_user: User = Depends(require_role(*ADMIN_ROLES)),
):
    db = get_db()
    await service.delete_contact(
        db,
        contact_id,
        actor_id=str(current_user.id),
        ip=request.client.host if request.client else None,
    )


# ── Account associations (CONT-4) ─────────────────────────────────────────────

@router.get("/{contact_id}/accounts")
async def list_contact_accounts(
    contact_id: str,
    current_user: User = Depends(require_role(*READ_ROLES)),
):
    db = get_db()
    accounts = await service.list_contact_accounts(db, contact_id)
    return _envelope(data=accounts)


@router.post("/{contact_id}/accounts", status_code=201)
async def attach_account(
    contact_id: str,
    body: AttachAccountRequest,
    request: Request,
    current_user: User = Depends(require_role(*WRITE_ROLES)),
):
    db = get_db()
    result = await service.attach_account(
        db, contact_id,
        body.account_id,
        role=body.role,
        is_primary=body.is_primary,
        actor_id=str(current_user.id),
        ip=request.client.host if request.client else None,
    )
    return _envelope(data=result)


@router.delete("/{contact_id}/accounts/{account_id}", status_code=204)
async def detach_account(
    contact_id: str,
    account_id: str,
    request: Request,
    current_user: User = Depends(require_role(*WRITE_ROLES)),
):
    db = get_db()
    await service.detach_account(
        db, contact_id, account_id,
        actor_id=str(current_user.id),
        ip=request.client.host if request.client else None,
    )


# ── Interactions (CONT-5) ─────────────────────────────────────────────────────

@router.get("/{contact_id}/interactions")
async def list_interactions(
    contact_id: str,
    page: int = Query(1, ge=1),
    page_size: int = Query(50, ge=1, le=200),
    current_user: User = Depends(require_role(*READ_ROLES)),
):
    db = get_db()
    items, total = await service.list_interactions(db, contact_id, page=page, page_size=page_size)
    return _envelope(data=items, meta={"total": total, "page": page, "page_size": page_size})


@router.post("/{contact_id}/interactions", status_code=201)
async def create_interaction(
    contact_id: str,
    body: InteractionCreateRequest,
    request: Request,
    current_user: User = Depends(require_role(*WRITE_ROLES)),
):
    db = get_db()
    interaction = await service.create_interaction(
        db, contact_id,
        body.model_dump(),
        actor_id=str(current_user.id),
        ip=request.client.host if request.client else None,
    )
    return _envelope(data=interaction)
