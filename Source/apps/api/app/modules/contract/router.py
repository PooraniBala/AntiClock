"""Contract module — FastAPI router (CONTR-3, CONTR-4, CONTR-5, CONTR-6)."""
from __future__ import annotations
from typing import Optional

from fastapi import APIRouter, Depends, Query, Request
from prisma.models import User

from app.db.client import get_db
from app.modules.auth.dependencies import require_auth
from .schemas import (
    ContractCreate,
    ContractUpdate,
    ContractOut,
    ContractWithDetailsOut,
    AmendmentCreate,
    AmendmentOut,
    SignatureCreate,
    SignatureCallbackUpdate,
    SignatureOut,
)
from . import service

router = APIRouter(prefix="/api/v1/contracts", tags=["Contracts"])


def _envelope(data, meta: Optional[dict] = None) -> dict:
    return {"data": data, "error": None, "meta": meta or {}}


# ── Contract CRUD ─────────────────────────────────────────────────────────────

@router.post("", status_code=201)
async def create_contract(
    payload: ContractCreate,
    request: Request,
    current_user: User = Depends(require_auth),
):
    db = get_db()
    contract = await service.create_contract(
        db, payload,
        actor_id=current_user.id,
        ip=request.client.host if request.client else None,
    )
    return _envelope(ContractOut.model_validate(contract).model_dump(), {"created": True})


@router.get("", response_model=dict)
async def list_contracts(
    status: Optional[str] = Query(None),
    account_id: Optional[str] = Query(None),
    auto_renew: Optional[bool] = Query(None),
    skip: int = Query(0, ge=0),
    take: int = Query(50, ge=1, le=200),
    current_user: User = Depends(require_auth),
):
    db = get_db()
    contracts = await service.list_contracts(
        db,
        status=status,
        account_id=account_id,
        auto_renew=auto_renew,
        skip=skip,
        take=take,
    )
    return _envelope(
        [ContractOut.model_validate(c).model_dump() for c in contracts],
        {"total": len(contracts), "skip": skip, "take": take},
    )


@router.get("/renewals", response_model=dict)
async def renewal_pipeline(
    current_user: User = Depends(require_auth),
):
    """Get contracts grouped by expiry buckets: 30/60/90 days."""
    db = get_db()
    pipeline = await service.get_renewal_pipeline(db)
    return _envelope({
        "within_30": [ContractOut.model_validate(c).model_dump() for c in pipeline["within_30"]],
        "within_60": [ContractOut.model_validate(c).model_dump() for c in pipeline["within_60"]],
        "within_90": [ContractOut.model_validate(c).model_dump() for c in pipeline["within_90"]],
    })


@router.get("/{contract_id}", response_model=dict)
async def get_contract(
    contract_id: str,
    current_user: User = Depends(require_auth),
):
    db = get_db()
    contract = await service.get_contract(db, contract_id)
    return _envelope(ContractWithDetailsOut.model_validate(contract).model_dump())


@router.patch("/{contract_id}", response_model=dict)
async def update_contract(
    contract_id: str,
    payload: ContractUpdate,
    request: Request,
    current_user: User = Depends(require_auth),
):
    db = get_db()
    contract = await service.update_contract(
        db, contract_id, payload,
        actor_id=current_user.id,
        ip=request.client.host if request.client else None,
    )
    return _envelope(ContractWithDetailsOut.model_validate(contract).model_dump())


@router.delete("/{contract_id}", status_code=204)
async def delete_contract(
    contract_id: str,
    request: Request,
    current_user: User = Depends(require_auth),
):
    db = get_db()
    await service.delete_contract(
        db, contract_id,
        actor_id=current_user.id,
        ip=request.client.host if request.client else None,
    )


# ── Amendments ────────────────────────────────────────────────────────────────

@router.post("/{contract_id}/amendments", status_code=201)
async def create_amendment(
    contract_id: str,
    payload: AmendmentCreate,
    request: Request,
    current_user: User = Depends(require_auth),
):
    db = get_db()
    amendment = await service.create_amendment(
        db, contract_id, payload,
        actor_id=current_user.id,
        ip=request.client.host if request.client else None,
    )
    return _envelope(AmendmentOut.model_validate(amendment).model_dump(), {"created": True})


@router.get("/{contract_id}/amendments", response_model=dict)
async def list_amendments(
    contract_id: str,
    current_user: User = Depends(require_auth),
):
    db = get_db()
    amendments = await service.list_amendments(db, contract_id)
    return _envelope(
        [AmendmentOut.model_validate(a).model_dump() for a in amendments],
        {"total": len(amendments)},
    )


# ── Signatures / eSign ────────────────────────────────────────────────────────

@router.post("/{contract_id}/signatures", status_code=201)
async def create_signature_request(
    contract_id: str,
    payload: SignatureCreate,
    request: Request,
    current_user: User = Depends(require_auth),
):
    db = get_db()
    signature = await service.create_signature_request(
        db, contract_id, payload,
        actor_id=current_user.id,
        ip=request.client.host if request.client else None,
    )
    return _envelope(SignatureOut.model_validate(signature).model_dump(), {"created": True})


@router.patch("/{contract_id}/signatures/{signature_id}/callback", response_model=dict)
async def signature_callback(
    contract_id: str,
    signature_id: str,
    payload: SignatureCallbackUpdate,
    request: Request,
    current_user: User = Depends(require_auth),
):
    """Handle eSign provider callback — update signature status."""
    db = get_db()
    signature = await service.apply_signature_callback(
        db, signature_id, payload,
        actor_id=current_user.id,
        ip=request.client.host if request.client else None,
    )
    return _envelope(SignatureOut.model_validate(signature).model_dump())
