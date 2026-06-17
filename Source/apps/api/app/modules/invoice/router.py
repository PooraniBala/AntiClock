"""Invoice module — FastAPI router (INV-3, INV-4, INV-5, INV-6)."""
from __future__ import annotations
from decimal import Decimal
from typing import Optional

from fastapi import APIRouter, Depends, Query, Request
from prisma.models import User

from app.db.client import get_db
from app.modules.auth.dependencies import require_auth, require_role
from .schemas import (
    InvoiceCreate,
    InvoiceUpdate,
    InvoiceOut,
    InvoiceWithItemsOut,
    PaymentCreate,
    PaymentOut,
)
from . import service

router = APIRouter(prefix="/api/v1/invoices", tags=["Invoices"])


def _ok(data=None, meta=None) -> dict:
    return {"data": data, "error": None, "meta": meta or {}}


# ── Invoice CRUD ──────────────────────────────────────────────────────────────

@router.post("", status_code=201)
async def create_invoice(
    payload: InvoiceCreate,
    request: Request,
    current_user: User = Depends(require_role("Finance", "Admin", "Sales Manager", "super_admin")),
):
    db = get_db()
    inv = await service.create_invoice(
        db, payload,
        actor_id=current_user.id,
        ip=request.client.host if request.client else None,
    )
    return _ok(InvoiceWithItemsOut.model_validate(inv).model_dump(), {"created": True})


@router.get("", response_model=dict)
async def list_invoices(
    status: Optional[str] = Query(None),
    account_id: Optional[str] = Query(None),
    skip: int = Query(0, ge=0),
    take: int = Query(50, ge=1, le=200),
    current_user: User = Depends(require_auth),
):
    db = get_db()
    invoices = await service.list_invoices(db, status=status, account_id=account_id, skip=skip, take=take)
    return _ok([InvoiceWithItemsOut.model_validate(i).model_dump() for i in invoices], {"total": len(invoices)})


@router.get("/{invoice_id}", response_model=dict)
async def get_invoice(
    invoice_id: str,
    current_user: User = Depends(require_auth),
):
    db = get_db()
    inv = await service.get_invoice(db, invoice_id)
    return _ok(InvoiceWithItemsOut.model_validate(inv).model_dump())


@router.patch("/{invoice_id}", response_model=dict)
async def update_invoice(
    invoice_id: str,
    payload: InvoiceUpdate,
    request: Request,
    current_user: User = Depends(require_role("Finance", "Admin", "Sales Manager", "super_admin")),
):
    db = get_db()
    inv = await service.update_invoice(
        db, invoice_id, payload,
        actor_id=current_user.id,
        ip=request.client.host if request.client else None,
    )
    return _ok(InvoiceWithItemsOut.model_validate(inv).model_dump())


@router.delete("/{invoice_id}", response_model=dict)
async def delete_invoice(
    invoice_id: str,
    request: Request,
    current_user: User = Depends(require_role("Finance", "Admin", "super_admin")),
):
    db = get_db()
    await service.delete_invoice(
        db, invoice_id,
        actor_id=current_user.id,
        ip=request.client.host if request.client else None,
    )
    return _ok({"deleted": True})


# ── Payments ──────────────────────────────────────────────────────────────────

@router.post("/payments", status_code=201)
async def record_payment(
    payload: PaymentCreate,
    request: Request,
    current_user: User = Depends(require_role("Finance", "Admin", "super_admin")),
):
    db = get_db()
    payment = await service.record_payment(
        db, payload,
        actor_id=current_user.id,
        ip=request.client.host if request.client else None,
    )
    return _ok(PaymentOut.model_validate(payment).model_dump(), {"created": True})


# ── Status / overdue ──────────────────────────────────────────────────────────

@router.post("/{invoice_id}/send", response_model=dict)
async def send_invoice(
    invoice_id: str,
    request: Request,
    current_user: User = Depends(require_role("Finance", "Admin", "Sales Manager", "super_admin")),
):
    """Transition invoice from DRAFT → SENT."""
    db = get_db()
    inv = await service.get_invoice(db, invoice_id)
    service.validate_status_transition(inv.status, "SENT")
    updated = await service.update_invoice(
        db, invoice_id,
        payload=InvoiceUpdate(status="SENT"),  # type: ignore[arg-type]
        actor_id=current_user.id,
        ip=request.client.host if request.client else None,
    )
    return _ok(InvoiceOut.model_validate(updated).model_dump())


@router.post("/run-overdue-check", response_model=dict)
async def run_overdue_check(
    current_user: User = Depends(require_role("Finance", "Admin", "super_admin")),
):
    db = get_db()
    count = await service.flag_overdue_invoices(db)
    return _ok({"flagged": count})


# ── Revenue report ────────────────────────────────────────────────────────────

@router.get("/reports/revenue", response_model=dict)
async def revenue_report(
    grouping: str = Query("month", regex="^(month|quarter|year)$"),
    currency: str = Query("INR"),
    fx_rate: Decimal = Query(Decimal("1")),
    current_user: User = Depends(require_auth),
):
    db = get_db()
    data = await service.revenue_summary(db, grouping=grouping, currency=currency, fx_rate=fx_rate)
    return _ok(data)


# ── Aging report ──────────────────────────────────────────────────────────────

@router.get("/reports/aging", response_model=dict)
async def aging_report(
    current_user: User = Depends(require_auth),
):
    db = get_db()
    data = await service.invoice_aging(db)
    return _ok(data)


# ── Accounting sync ───────────────────────────────────────────────────────────

@router.post("/{invoice_id}/sync-accounting", response_model=dict)
async def sync_accounting(
    invoice_id: str,
    provider: str = Query("zoho", regex="^(zoho|quickbooks)$"),
    request: Request = None,
    current_user: User = Depends(require_role("Finance", "Admin", "super_admin")),
):
    db = get_db()
    result = await service.sync_to_accounting(
        db, invoice_id, provider,
        actor_id=current_user.id,
        ip=request.client.host if request.client else None,
    )
    return _ok(result)
