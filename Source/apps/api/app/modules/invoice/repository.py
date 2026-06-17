"""Invoice module — repository layer (INV-1, INV-3)."""
from __future__ import annotations
from datetime import datetime, timezone
from decimal import Decimal
from typing import List, Optional

from prisma import Prisma
from prisma.models import Invoice, InvoiceLineItem, Payment


# ── Invoice ───────────────────────────────────────────────────────────────────

async def create_invoice(
    db: Prisma,
    *,
    invoice_number: str,
    account_id: Optional[str],
    contract_id: Optional[str],
    deal_id: Optional[str],
    issue_date: datetime,
    due_date: Optional[datetime],
    currency: str,
    notes: Optional[str],
    subtotal: Decimal,
    gst_amount: Decimal,
    total: Decimal,
) -> Invoice:
    return await db.invoice.create(
        data={
            "invoiceNumber": invoice_number,
            "accountId": account_id,
            "contractId": contract_id,
            "dealId": deal_id,
            "issueDate": issue_date,
            "dueDate": due_date,
            "currency": currency,
            "notes": notes,
            "subtotal": subtotal,
            "gstAmount": gst_amount,
            "total": total,
            "status": "DRAFT",
        }
    )


async def get_invoice(db: Prisma, invoice_id: str) -> Optional[Invoice]:
    return await db.invoice.find_unique(
        where={"id": invoice_id},
        include={"lineItems": True, "payments": True},
    )


async def get_invoice_by_number(db: Prisma, number: str) -> Optional[Invoice]:
    return await db.invoice.find_unique(where={"invoiceNumber": number})


async def list_invoices(
    db: Prisma,
    *,
    status: Optional[str] = None,
    account_id: Optional[str] = None,
    skip: int = 0,
    take: int = 50,
) -> List[Invoice]:
    where: dict = {"deletedAt": None}
    if status:
        where["status"] = status
    if account_id:
        where["accountId"] = account_id
    return await db.invoice.find_many(
        where=where,
        skip=skip,
        take=take,
        include={"lineItems": True, "payments": True},
        order={"createdAt": "desc"},
    )


async def count_invoices(db: Prisma) -> int:
    return await db.invoice.count()


async def update_invoice(
    db: Prisma,
    invoice_id: str,
    data: dict,
) -> Invoice:
    return await db.invoice.update(where={"id": invoice_id}, data=data)


async def delete_invoice(db: Prisma, invoice_id: str) -> Invoice:
    return await db.invoice.update(
        where={"id": invoice_id},
        data={"deletedAt": datetime.now(timezone.utc), "status": "VOID"},
    )


# ── Line Items ────────────────────────────────────────────────────────────────

async def create_line_item(
    db: Prisma,
    *,
    invoice_id: str,
    description: str,
    quantity: Decimal,
    unit_price: Decimal,
    discount: Decimal,
    gst_rate: Decimal,
    total_price: Decimal,
    product_id: Optional[str] = None,
) -> InvoiceLineItem:
    return await db.invoicelineitem.create(
        data={
            "invoiceId": invoice_id,
            "description": description,
            "quantity": quantity,
            "unitPrice": unit_price,
            "discount": discount,
            "gstRate": gst_rate,
            "totalPrice": total_price,
            "productId": product_id,
        }
    )


async def delete_line_items_for_invoice(db: Prisma, invoice_id: str) -> None:
    await db.invoicelineitem.delete_many(where={"invoiceId": invoice_id})


# ── Payment ───────────────────────────────────────────────────────────────────

async def create_payment(
    db: Prisma,
    *,
    invoice_id: str,
    amount: Decimal,
    method: str,
    reference: Optional[str],
    paid_at: datetime,
    notes: Optional[str],
) -> Payment:
    return await db.payment.create(
        data={
            "invoiceId": invoice_id,
            "amount": amount,
            "method": method,
            "reference": reference,
            "paidAt": paid_at,
            "notes": notes,
        }
    )


async def list_payments(db: Prisma, invoice_id: str) -> List[Payment]:
    return await db.payment.find_many(where={"invoiceId": invoice_id})


async def sum_paid_amount(db: Prisma, invoice_id: str) -> Decimal:
    payments = await db.payment.find_many(where={"invoiceId": invoice_id})
    return sum((p.amount for p in payments), Decimal("0"))


# ── Overdue detection ─────────────────────────────────────────────────────────

async def mark_overdue_invoices(db: Prisma, now: Optional[datetime] = None) -> int:
    """Flag SENT invoices past due date as OVERDUE."""
    cutoff = now or datetime.now(timezone.utc)
    result = await db.invoice.update_many(
        where={
            "status": "SENT",
            "dueDate": {"lt": cutoff},
            "deletedAt": None,
        },
        data={"status": "OVERDUE"},
    )
    return result.count


# ── Revenue queries ───────────────────────────────────────────────────────────

async def list_paid_invoices(
    db: Prisma,
    *,
    from_date: Optional[datetime] = None,
    to_date: Optional[datetime] = None,
) -> List[Invoice]:
    where: dict = {
        "status": {"in": ["PAID", "PARTIALLY_PAID"]},
        "deletedAt": None,
    }
    if from_date:
        where.setdefault("issueDate", {})["gte"] = from_date
    if to_date:
        where.setdefault("issueDate", {})["lte"] = to_date
    return await db.invoice.find_many(where=where, order={"issueDate": "asc"})


async def list_outstanding_invoices(db: Prisma) -> List[Invoice]:
    """Return SENT + OVERDUE invoices for aging report."""
    return await db.invoice.find_many(
        where={
            "status": {"in": ["SENT", "OVERDUE"]},
            "deletedAt": None,
        },
        order={"dueDate": "asc"},
    )
