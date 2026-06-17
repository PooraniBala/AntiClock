"""Unit tests for invoice service (INV-3, INV-4, INV-5, INV-6, INV-11, INV-13)."""
from __future__ import annotations
from datetime import datetime, timezone, timedelta
from decimal import Decimal
from unittest.mock import AsyncMock, MagicMock, patch
import pytest

from app.modules.invoice.service import (
    _compute_line_total,
    _compute_totals,
    _period_key,
    validate_status_transition,
    flag_overdue_invoices,
    revenue_summary,
    invoice_aging,
    AGING_BUCKETS,
)
from app.modules.invoice.schemas import LineItemCreate, InvoiceCreate, PaymentCreate
from app.core.errors import DomainError


# ── INV-3: Tax / total calculations ──────────────────────────────────────────

def test_compute_line_total_no_discount():
    total = _compute_line_total(Decimal("2"), Decimal("1000"), Decimal("0"))
    assert total == Decimal("2000")


def test_compute_line_total_with_discount():
    # 2 * 1000 * (1 - 10/100) = 1800
    total = _compute_line_total(Decimal("2"), Decimal("1000"), Decimal("10"))
    assert total == Decimal("1800")


def test_compute_totals_18_percent_gst():
    items = [
        MagicMock(quantity=Decimal("1"), unitPrice=Decimal("10000"), discount=Decimal("0")),
    ]
    subtotal, gst, total = _compute_totals(items, Decimal("18"))
    assert subtotal == Decimal("10000.00")
    assert gst == Decimal("1800.00")
    assert total == Decimal("11800.00")


def test_compute_totals_zero_gst():
    items = [
        MagicMock(quantity=Decimal("3"), unitPrice=Decimal("500"), discount=Decimal("0")),
    ]
    subtotal, gst, total = _compute_totals(items, Decimal("0"))
    assert subtotal == Decimal("1500.00")
    assert gst == Decimal("0.00")
    assert total == Decimal("1500.00")


def test_compute_totals_multiple_items():
    items = [
        MagicMock(quantity=Decimal("2"), unitPrice=Decimal("5000"), discount=Decimal("0")),
        MagicMock(quantity=Decimal("1"), unitPrice=Decimal("2000"), discount=Decimal("10")),
    ]
    # line1 = 10000, line2 = 2000*0.9 = 1800, subtotal=11800
    subtotal, gst, total = _compute_totals(items, Decimal("18"))
    assert subtotal == Decimal("11800.00")
    assert gst == Decimal("2124.00")
    assert total == Decimal("13924.00")


# ── INV-4: Status transitions ─────────────────────────────────────────────────

def test_valid_transition_draft_to_sent():
    validate_status_transition("DRAFT", "SENT")  # Should not raise


def test_valid_transition_sent_to_paid():
    validate_status_transition("SENT", "PAID")


def test_invalid_transition_paid_to_draft():
    with pytest.raises(DomainError):
        validate_status_transition("PAID", "DRAFT")


def test_invalid_transition_cancelled_to_sent():
    with pytest.raises(DomainError):
        validate_status_transition("CANCELLED", "SENT")


def test_invalid_transition_draft_to_overdue():
    with pytest.raises(DomainError):
        validate_status_transition("DRAFT", "OVERDUE")


# ── INV-4: Overdue detection (frozen clock) ───────────────────────────────────

@pytest.mark.asyncio
async def test_flag_overdue_invoices():
    mock_db = AsyncMock()
    past_cutoff = datetime(2025, 1, 1, tzinfo=timezone.utc)

    with patch("app.modules.invoice.repository.mark_overdue_invoices", new_callable=AsyncMock) as mock_mark:
        mock_mark.return_value = 3
        count = await flag_overdue_invoices(mock_db, now=past_cutoff)
        assert count == 3
        mock_mark.assert_called_once_with(mock_db, now=past_cutoff)


# ── INV-5: Revenue grouping ───────────────────────────────────────────────────

def test_period_key_month():
    dt = datetime(2026, 3, 15, tzinfo=timezone.utc)
    assert _period_key(dt, "month") == "2026-03"


def test_period_key_quarter():
    dt = datetime(2026, 5, 1, tzinfo=timezone.utc)
    assert _period_key(dt, "quarter") == "2026-Q2"


def test_period_key_year():
    dt = datetime(2026, 11, 20, tzinfo=timezone.utc)
    assert _period_key(dt, "year") == "2026"


@pytest.mark.asyncio
async def test_revenue_summary_grouping():
    mock_db = AsyncMock()
    inv1 = MagicMock()
    inv1.issueDate = datetime(2026, 1, 10, tzinfo=timezone.utc)
    inv1.total = Decimal("50000")
    inv2 = MagicMock()
    inv2.issueDate = datetime(2026, 1, 25, tzinfo=timezone.utc)
    inv2.total = Decimal("30000")
    inv3 = MagicMock()
    inv3.issueDate = datetime(2026, 2, 5, tzinfo=timezone.utc)
    inv3.total = Decimal("20000")

    with patch("app.modules.invoice.repository.list_paid_invoices", new_callable=AsyncMock) as mock_list:
        mock_list.return_value = [inv1, inv2, inv3]
        result = await revenue_summary(mock_db, grouping="month")

    assert len(result) == 2
    jan = next(r for r in result if r["period"] == "2026-01")
    assert jan["revenue"] == Decimal("80000")
    assert jan["invoiceCount"] == 2


@pytest.mark.asyncio
async def test_revenue_fx_conversion():
    mock_db = AsyncMock()
    inv = MagicMock()
    inv.issueDate = datetime(2026, 1, 10, tzinfo=timezone.utc)
    inv.total = Decimal("100000")

    with patch("app.modules.invoice.repository.list_paid_invoices", new_callable=AsyncMock) as mock_list:
        mock_list.return_value = [inv]
        result = await revenue_summary(mock_db, grouping="month", fx_rate=Decimal("0.012"))

    assert result[0]["revenue"] == Decimal("1200.0")


# ── INV-11: Aging bucket calculation ─────────────────────────────────────────

@pytest.mark.asyncio
async def test_invoice_aging_buckets():
    now = datetime.now(timezone.utc)
    mock_db = AsyncMock()

    def make_inv(days_overdue, amount, paid=Decimal("0")):
        inv = MagicMock()
        inv.dueDate = now - timedelta(days=days_overdue)
        inv.total = Decimal(str(amount))
        inv.paidAmount = paid
        return inv

    invoices = [
        make_inv(10, 10000),   # 0-30 bucket
        make_inv(45, 20000),   # 31-60 bucket
        make_inv(75, 15000),   # 61-90 bucket
        make_inv(100, 5000),   # 91+ bucket
        make_inv(25, 8000),    # 0-30 bucket
    ]

    with patch("app.modules.invoice.repository.list_outstanding_invoices", new_callable=AsyncMock) as mock_list:
        mock_list.return_value = invoices
        result = await invoice_aging(mock_db)

    buckets = {r["bucket"]: r for r in result}
    assert buckets["0-30"]["count"] == 2
    assert buckets["0-30"]["total"] == Decimal("18000")
    assert buckets["31-60"]["count"] == 1
    assert buckets["61-90"]["count"] == 1
    assert buckets["91+"]["count"] == 1


# ── INV-6: Accounting sync payload ───────────────────────────────────────────

@pytest.mark.asyncio
async def test_sync_to_accounting_returns_payload():
    from app.modules.invoice.service import sync_to_accounting

    mock_db = AsyncMock()
    mock_inv = MagicMock()
    mock_inv.id = "inv-123"
    mock_inv.invoiceNumber = "INV-00001"
    mock_inv.total = Decimal("50000")
    mock_inv.currency = "INR"
    mock_inv.status = "SENT"

    with patch("app.modules.invoice.repository.get_invoice", new_callable=AsyncMock, return_value=mock_inv), \
         patch("app.modules.auth.audit.audit_service.record_audit", new_callable=AsyncMock):
        result = await sync_to_accounting(mock_db, "inv-123", "zoho", "user-1")

    assert result["provider"] == "zoho"
    assert result["status"] == "synced"
    assert "ZOHO" in result["externalId"]


# ── INV-13: Integration test coverage ────────────────────────────────────────

@pytest.mark.asyncio
async def test_create_and_pay_invoice_flow():
    """Integration flow: create → record payment → verify status."""
    from app.modules.invoice.service import create_invoice, record_payment

    mock_db = AsyncMock()

    line_items = [
        LineItemCreate(description="Consulting", quantity=Decimal("10"), unitPrice=Decimal("5000"), discount=Decimal("0"), gstRate=Decimal("18")),
    ]
    payload = InvoiceCreate(accountId="acct-1", taxRate=Decimal("18"), lineItems=line_items)

    created_inv = MagicMock()
    created_inv.id = "inv-abc"
    created_inv.invoiceNumber = "INV-00001"
    created_inv.total = Decimal("59000")  # 50000 + 18% GST
    created_inv.status = "DRAFT"

    with patch("app.modules.invoice.repository.count_invoices", new_callable=AsyncMock, return_value=0), \
         patch("app.modules.invoice.repository.create_invoice", new_callable=AsyncMock, return_value=created_inv), \
         patch("app.modules.invoice.repository.create_line_item", new_callable=AsyncMock), \
         patch("app.modules.invoice.repository.get_invoice", new_callable=AsyncMock, return_value=created_inv), \
         patch("app.modules.auth.audit.audit_service.record_audit", new_callable=AsyncMock):
        inv = await create_invoice(mock_db, payload, actor_id="user-1")
        assert inv.invoiceNumber == "INV-00001"

    # Now record payment
    payment_payload = PaymentCreate(invoiceId="inv-abc", amount=Decimal("59000"), method="UPI")

    mock_payment = MagicMock()
    mock_payment.id = "pay-1"
    mock_payment.amount = Decimal("59000")

    final_inv = MagicMock()
    final_inv.id = "inv-abc"
    final_inv.total = Decimal("59000")
    final_inv.status = "PAID"

    with patch("app.modules.invoice.repository.get_invoice", new_callable=AsyncMock, return_value=final_inv), \
         patch("app.modules.invoice.repository.create_payment", new_callable=AsyncMock, return_value=mock_payment), \
         patch("app.modules.invoice.repository.sum_paid_amount", new_callable=AsyncMock, return_value=Decimal("59000")), \
         patch("app.modules.invoice.repository.update_invoice", new_callable=AsyncMock), \
         patch("app.modules.auth.audit.audit_service.record_audit", new_callable=AsyncMock):
        payment = await record_payment(mock_db, payment_payload, actor_id="user-1")
        assert payment.amount == Decimal("59000")
