"""Invoice module — service layer (INV-3, INV-4, INV-5, INV-6)."""
from __future__ import annotations
from datetime import datetime, timezone
from decimal import Decimal
from typing import Dict, List, Optional

from prisma import Prisma
from prisma.models import Invoice, Payment

from app.core.errors import NotFoundError, DomainError
from app.modules.auth.audit import audit_service
from . import repository as repo
from .schemas import InvoiceCreate, InvoiceUpdate, PaymentCreate


# ── Helpers ───────────────────────────────────────────────────────────────────

def _compute_line_total(
    quantity: Decimal,
    unit_price: Decimal,
    discount: Decimal,
) -> Decimal:
    """Compute line total = qty * unitPrice * (1 - discount%)."""
    return quantity * unit_price * (1 - discount / Decimal("100"))


def _compute_totals(
    line_items: list,
    tax_rate: Decimal,
) -> tuple[Decimal, Decimal, Decimal]:
    """Return (subtotal, gst_amount, total)."""
    subtotal = sum(
        (_compute_line_total(li.quantity, li.unitPrice, li.discount) for li in line_items),
        Decimal("0"),
    )
    gst_amount = subtotal * tax_rate / Decimal("100")
    total = subtotal + gst_amount
    return subtotal.quantize(Decimal("0.01")), gst_amount.quantize(Decimal("0.01")), total.quantize(Decimal("0.01"))


async def _next_invoice_number(db: Prisma) -> str:
    count = await repo.count_invoices(db)
    return f"INV-{count + 1:05d}"


# ── CRUD ──────────────────────────────────────────────────────────────────────

async def create_invoice(
    db: Prisma,
    payload: InvoiceCreate,
    actor_id: str,
    ip: Optional[str] = None,
) -> Invoice:
    invoice_number = payload.invoiceNumber or await _next_invoice_number(db)
    issue_date = payload.issueDate or datetime.now(timezone.utc)
    tax_rate = payload.taxRate or Decimal("18")

    subtotal, gst_amount, total = _compute_totals(payload.lineItems, tax_rate)

    invoice = await repo.create_invoice(
        db,
        invoice_number=invoice_number,
        account_id=payload.accountId,
        contract_id=payload.contractId,
        deal_id=payload.dealId,
        issue_date=issue_date,
        due_date=payload.dueDate,
        currency=payload.currency,
        notes=payload.notes,
        subtotal=subtotal,
        gst_amount=gst_amount,
        total=total,
    )

    for li in payload.lineItems:
        line_total = _compute_line_total(li.quantity, li.unitPrice, li.discount)
        await repo.create_line_item(
            db,
            invoice_id=invoice.id,
            description=li.description,
            quantity=li.quantity,
            unit_price=li.unitPrice,
            discount=li.discount,
            gst_rate=li.gstRate,
            total_price=line_total.quantize(Decimal("0.01")),
            product_id=li.productId,
        )

    await audit_service.record_audit(
        db,
        actor_id=actor_id,
        action="CREATE",
        resource="Invoice",
        record_id=invoice.id,
        changes={"after": {"invoiceNumber": invoice_number, "total": str(total)}},
        ip_address=ip,
    )
    return await repo.get_invoice(db, invoice.id)  # type: ignore[return-value]


async def get_invoice(db: Prisma, invoice_id: str) -> Invoice:
    inv = await repo.get_invoice(db, invoice_id)
    if not inv:
        raise NotFoundError(f"Invoice {invoice_id} not found")
    return inv


async def list_invoices(
    db: Prisma,
    *,
    status: Optional[str] = None,
    account_id: Optional[str] = None,
    skip: int = 0,
    take: int = 50,
) -> List[Invoice]:
    return await repo.list_invoices(db, status=status, account_id=account_id, skip=skip, take=take)


async def update_invoice(
    db: Prisma,
    invoice_id: str,
    payload: InvoiceUpdate,
    actor_id: str,
    ip: Optional[str] = None,
) -> Invoice:
    inv = await repo.get_invoice(db, invoice_id)
    if not inv:
        raise NotFoundError(f"Invoice {invoice_id} not found")

    update_data: dict = {}
    if payload.status:
        update_data["status"] = payload.status.value
    if payload.dueDate is not None:
        update_data["dueDate"] = payload.dueDate
    if payload.notes is not None:
        update_data["notes"] = payload.notes

    if payload.lineItems is not None:
        tax_rate = payload.taxRate or Decimal("18")
        subtotal, gst_amount, total = _compute_totals(payload.lineItems, tax_rate)
        update_data["subtotal"] = subtotal
        update_data["gstAmount"] = gst_amount
        update_data["total"] = total
        await repo.delete_line_items_for_invoice(db, invoice_id)
        for li in payload.lineItems:
            line_total = _compute_line_total(li.quantity, li.unitPrice, li.discount)
            await repo.create_line_item(
                db,
                invoice_id=invoice_id,
                description=li.description,
                quantity=li.quantity,
                unit_price=li.unitPrice,
                discount=li.discount,
                gst_rate=li.gstRate,
                total_price=line_total.quantize(Decimal("0.01")),
                product_id=li.productId,
            )

    await repo.update_invoice(db, invoice_id, update_data)
    await audit_service.record_audit(
        db,
        actor_id=actor_id,
        action="UPDATE",
        resource="Invoice",
        record_id=invoice_id,
        changes={"after": update_data},
        ip_address=ip,
    )
    return await repo.get_invoice(db, invoice_id)  # type: ignore[return-value]


async def delete_invoice(
    db: Prisma,
    invoice_id: str,
    actor_id: str,
    ip: Optional[str] = None,
) -> Invoice:
    inv = await repo.get_invoice(db, invoice_id)
    if not inv:
        raise NotFoundError(f"Invoice {invoice_id} not found")
    result = await repo.delete_invoice(db, invoice_id)
    await audit_service.record_audit(
        db,
        actor_id=actor_id,
        action="DELETE",
        resource="Invoice",
        record_id=invoice_id,
        changes={"before": {"status": inv.status}},
        ip_address=ip,
    )
    return result


# ── Payment status transitions (INV-4) ────────────────────────────────────────

_VALID_TRANSITIONS: Dict[str, List[str]] = {
    "DRAFT": ["SENT", "CANCELLED"],
    "SENT": ["PARTIALLY_PAID", "PAID", "OVERDUE", "CANCELLED"],
    "PARTIALLY_PAID": ["PAID", "OVERDUE", "CANCELLED"],
    "OVERDUE": ["PAID", "CANCELLED"],
    "PAID": [],
    "CANCELLED": [],
    "VOID": [],
}


def validate_status_transition(current: str, next_status: str) -> None:
    allowed = _VALID_TRANSITIONS.get(current, [])
    if next_status not in allowed:
        raise DomainError(f"Cannot transition invoice from {current} to {next_status}")


async def record_payment(
    db: Prisma,
    payload: PaymentCreate,
    actor_id: str,
    ip: Optional[str] = None,
) -> Payment:
    inv = await repo.get_invoice(db, payload.invoiceId)
    if not inv:
        raise NotFoundError(f"Invoice {payload.invoiceId} not found")

    payment = await repo.create_payment(
        db,
        invoice_id=payload.invoiceId,
        amount=payload.amount,
        method=payload.method.value,
        reference=payload.reference,
        paid_at=payload.paidAt or datetime.now(timezone.utc),
        notes=payload.notes,
    )

    paid_total = await repo.sum_paid_amount(db, payload.invoiceId)
    if paid_total >= inv.total:
        new_status = "PAID"
    else:
        new_status = "PARTIALLY_PAID"

    await repo.update_invoice(db, payload.invoiceId, {"paidAmount": paid_total, "status": new_status})

    await audit_service.record_audit(
        db,
        actor_id=actor_id,
        action="CREATE",
        resource="Payment",
        record_id=payment.id,
        changes={"after": {"invoiceId": payload.invoiceId, "amount": str(payload.amount)}},
        ip_address=ip,
    )
    return payment


async def flag_overdue_invoices(db: Prisma, now: Optional[datetime] = None) -> int:
    """Scheduler-called: mark SENT invoices past due as OVERDUE."""
    return await repo.mark_overdue_invoices(db, now=now)


# ── Revenue recognition (INV-5) ───────────────────────────────────────────────

def _period_key(dt: datetime, grouping: str) -> str:
    if grouping == "month":
        return dt.strftime("%Y-%m")
    elif grouping == "quarter":
        q = (dt.month - 1) // 3 + 1
        return f"{dt.year}-Q{q}"
    else:
        return str(dt.year)


async def revenue_summary(
    db: Prisma,
    grouping: str = "month",
    from_date: Optional[datetime] = None,
    to_date: Optional[datetime] = None,
    currency: str = "INR",
    fx_rate: Decimal = Decimal("1"),
) -> List[Dict]:
    """Aggregate paid invoice revenue by period. FX conversion applied."""
    invoices = await repo.list_paid_invoices(db, from_date=from_date, to_date=to_date)
    buckets: Dict[str, Dict] = {}
    for inv in invoices:
        key = _period_key(inv.issueDate, grouping)
        converted = inv.total * fx_rate
        if key not in buckets:
            buckets[key] = {"period": key, "revenue": Decimal("0"), "invoiceCount": 0}
        buckets[key]["revenue"] += converted
        buckets[key]["invoiceCount"] += 1
    return sorted(buckets.values(), key=lambda x: x["period"])


# ── Aging report (INV-11) ─────────────────────────────────────────────────────

AGING_BUCKETS = [
    ("0-30", 0, 30),
    ("31-60", 31, 60),
    ("61-90", 61, 90),
    ("91+", 91, None),
]


async def invoice_aging(db: Prisma) -> List[Dict]:
    """Return count + total per aging bucket (days overdue)."""
    invoices = await repo.list_outstanding_invoices(db)
    now = datetime.now(timezone.utc)
    result = [
        {"bucket": label, "count": 0, "total": Decimal("0")}
        for label, _, _ in AGING_BUCKETS
    ]
    for inv in invoices:
        if not inv.dueDate:
            continue
        due = inv.dueDate
        if due.tzinfo is None:
            due = due.replace(tzinfo=timezone.utc)
        days_overdue = (now - due).days
        if days_overdue < 0:
            days_overdue = 0
        for i, (_, low, high) in enumerate(AGING_BUCKETS):
            if high is None and days_overdue >= low:
                result[i]["count"] += 1
                result[i]["total"] += inv.total - inv.paidAmount
                break
            elif high is not None and low <= days_overdue <= high:
                result[i]["count"] += 1
                result[i]["total"] += inv.total - inv.paidAmount
                break
    return result


# ── Accounting sync (INV-6) ───────────────────────────────────────────────────

async def sync_to_accounting(
    db: Prisma,
    invoice_id: str,
    provider: str,
    actor_id: str,
    ip: Optional[str] = None,
) -> Dict:
    """Push invoice to Zoho/QuickBooks via integration connector (mock)."""
    inv = await repo.get_invoice(db, invoice_id)
    if not inv:
        raise NotFoundError(f"Invoice {invoice_id} not found")

    # Build sync payload
    payload = {
        "invoiceId": inv.id,
        "invoiceNumber": inv.invoiceNumber,
        "total": str(inv.total),
        "currency": inv.currency,
        "status": inv.status,
        "provider": provider,
    }

    # In production this would call the integration connector service.
    # Here we record the audit and return the payload as the "external" response.
    await audit_service.record_audit(
        db,
        actor_id=actor_id,
        action="SYNC",
        resource="Invoice",
        record_id=invoice_id,
        changes={"after": {"provider": provider, "status": inv.status}},
        ip_address=ip,
    )
    return {"invoiceId": invoice_id, "externalId": f"{provider.upper()}-{inv.invoiceNumber}", "provider": provider, "status": "synced"}
