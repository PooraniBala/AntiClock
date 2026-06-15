"""Account router — /api/v1/accounts endpoints."""
from typing import Optional
from fastapi import APIRouter, Depends, Request, Query
from prisma.models import User

from app.db.client import get_db
from app.modules.auth.dependencies import require_auth
from app.modules.auth.audit import audit_service

from .schemas import AccountCreate, AccountUpdate, AccountTierUpdate
from . import service

router = APIRouter(prefix="/api/v1/accounts", tags=["accounts"])


def _envelope(data=None, error=None, meta=None):
    return {"data": data, "error": error, "meta": meta}


@router.get("")
async def list_accounts(
    request: Request,
    skip: int = Query(0, ge=0),
    take: int = Query(50, ge=1, le=200),
    search: Optional[str] = Query(None),
    tier: Optional[str] = Query(None),
    current_user: User = Depends(require_auth),
):
    db = get_db()
    accounts, total = await service.list_accounts(db, skip=skip, take=take, search=search, tier=tier)
    return _envelope(data=accounts, meta={"total": total, "skip": skip, "take": take})


@router.post("", status_code=201)
async def create_account(
    request: Request,
    body: AccountCreate,
    current_user: User = Depends(require_auth),
):
    db = get_db()
    data = body.model_dump(exclude_none=True)
    account = await service.create_account(db, data)
    await audit_service.record_audit(
        db,
        actor_id=current_user.id,
        action="CREATE",
        resource="Account",
        record_id=account["id"],
        changes={"after": account},
        ip_address=request.client.host if request.client else None,
    )
    return _envelope(data=account)


@router.get("/{account_id}")
async def get_account(
    account_id: str,
    current_user: User = Depends(require_auth),
):
    db = get_db()
    account = await service.get_account(db, account_id)
    return _envelope(data=account)


@router.patch("/{account_id}")
async def update_account(
    account_id: str,
    request: Request,
    body: AccountUpdate,
    current_user: User = Depends(require_auth),
):
    db = get_db()
    old = await service.get_account(db, account_id)
    data = body.model_dump(exclude_none=True)
    account = await service.update_account(db, account_id, data)
    await audit_service.record_audit(
        db,
        actor_id=current_user.id,
        action="UPDATE",
        resource="Account",
        record_id=account_id,
        changes={"before": old, "after": account},
        ip_address=request.client.host if request.client else None,
    )
    return _envelope(data=account)


@router.delete("/{account_id}")
async def delete_account(
    account_id: str,
    request: Request,
    current_user: User = Depends(require_auth),
):
    db = get_db()
    result = await service.delete_account(db, account_id)
    await audit_service.record_audit(
        db,
        actor_id=current_user.id,
        action="DELETE",
        resource="Account",
        record_id=account_id,
        ip_address=request.client.host if request.client else None,
    )
    return _envelope(data=result)


@router.patch("/{account_id}/tier")
async def set_tier(
    account_id: str,
    request: Request,
    body: AccountTierUpdate,
    current_user: User = Depends(require_auth),
):
    db = get_db()
    account = await service.set_tier(db, account_id, body.tier)
    await audit_service.record_audit(
        db,
        actor_id=current_user.id,
        action="UPDATE",
        resource="Account",
        record_id=account_id,
        changes={"after": {"tier": body.tier}},
        ip_address=request.client.host if request.client else None,
    )
    return _envelope(data=account)


@router.get("/{account_id}/hierarchy")
async def get_hierarchy(
    account_id: str,
    current_user: User = Depends(require_auth),
):
    db = get_db()
    tree = await service.get_hierarchy_tree(db, account_id)
    return _envelope(data=tree)


@router.patch("/{account_id}/parent")
async def set_parent(
    account_id: str,
    request: Request,
    parent_id: Optional[str] = Query(None),
    current_user: User = Depends(require_auth),
):
    db = get_db()
    account = await service.set_parent(db, account_id, parent_id)
    await audit_service.record_audit(
        db,
        actor_id=current_user.id,
        action="UPDATE",
        resource="Account",
        record_id=account_id,
        changes={"after": {"parentId": parent_id}},
        ip_address=request.client.host if request.client else None,
    )
    return _envelope(data=account)


@router.post("/{account_id}/health-score/recompute")
async def recompute_health_score(
    account_id: str,
    current_user: User = Depends(require_auth),
):
    db = get_db()
    account = await service.update_health_score(db, account_id)
    return _envelope(data=account)


@router.get("/{account_id}/360")
async def get_account_360(
    account_id: str,
    current_user: User = Depends(require_auth),
):
    db = get_db()
    data = await service.get_account_360(db, account_id)
    return _envelope(data=data)
