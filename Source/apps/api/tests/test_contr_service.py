"""Unit tests for contract service layer (CONTR-3, CONTR-4, CONTR-5, CONTR-6)."""
import pytest
from datetime import datetime, timezone, timedelta
from unittest.mock import AsyncMock, MagicMock, patch
from decimal import Decimal


def make_contract_mock(
    contract_id="contract-1",
    status="DRAFT",
    end_date=None,
    auto_renew=False,
):
    now = datetime.now(timezone.utc)
    c = MagicMock()
    c.id = contract_id
    c.contractNumber = "CT-00001"
    c.title = "Service Agreement"
    c.status = status
    c.startDate = now
    c.endDate = end_date or (now + timedelta(days=365))
    c.value = Decimal("500000")
    c.currency = "INR"
    c.terms = "NET 30"
    c.autoRenew = auto_renew
    c.renewalNoticeDays = 30
    c.accountId = "acct-1"
    c.dealId = None
    c.createdAt = now
    c.updatedAt = now
    c.deletedAt = None
    c.amendments = []
    c.signatures = []
    return c


# ── Renewal threshold detection (CONTR-4) ────────────────────────────────────

def test_get_days_until_expiry_future():
    from app.modules.contract.service import get_days_until_expiry
    future = datetime.now(timezone.utc) + timedelta(days=45)
    days = get_days_until_expiry(future)
    assert 44 <= days <= 45


def test_get_days_until_expiry_past():
    from app.modules.contract.service import get_days_until_expiry
    past = datetime.now(timezone.utc) - timedelta(days=5)
    days = get_days_until_expiry(past)
    assert days < 0


def test_should_send_reminder_90_day_threshold():
    from app.modules.contract.service import should_send_reminder
    # 89 days left → should trigger 90-day threshold
    result = should_send_reminder(89, [])
    assert result == 90


def test_should_send_reminder_60_day_threshold():
    from app.modules.contract.service import should_send_reminder
    # 59 days left, 90 already sent → should trigger 60-day
    result = should_send_reminder(59, [90])
    assert result == 60


def test_should_send_reminder_30_day_threshold():
    from app.modules.contract.service import should_send_reminder
    # 28 days left, 90 and 60 already sent → should trigger 30-day
    result = should_send_reminder(28, [90, 60])
    assert result == 30


def test_no_duplicate_reminder():
    from app.modules.contract.service import should_send_reminder
    # All thresholds already sent → no new reminder
    result = should_send_reminder(28, [90, 60, 30])
    assert result is None


def test_no_reminder_needed_far_future():
    from app.modules.contract.service import should_send_reminder
    # 120 days left → no threshold triggered
    result = should_send_reminder(120, [])
    assert result is None


# ── Renewal pipeline bucket grouping (CONTR-12) ──────────────────────────────

@pytest.mark.asyncio
async def test_get_renewal_pipeline_grouping():
    from app.modules.contract.service import get_renewal_pipeline

    now = datetime.now(timezone.utc)
    c_30 = make_contract_mock(end_date=now + timedelta(days=20))
    c_60 = make_contract_mock(end_date=now + timedelta(days=45))
    c_90 = make_contract_mock(end_date=now + timedelta(days=80))

    db = MagicMock()
    with patch("app.modules.contract.repository.list_contracts_expiring_within", new_callable=AsyncMock, return_value=[c_30, c_60, c_90]):
        result = await get_renewal_pipeline(db)

    assert len(result["within_30"]) == 1
    assert len(result["within_60"]) == 1
    assert len(result["within_90"]) == 1


@pytest.mark.asyncio
async def test_get_renewal_pipeline_empty():
    from app.modules.contract.service import get_renewal_pipeline

    db = MagicMock()
    with patch("app.modules.contract.repository.list_contracts_expiring_within", new_callable=AsyncMock, return_value=[]):
        result = await get_renewal_pipeline(db)

    assert result["within_30"] == []
    assert result["within_60"] == []
    assert result["within_90"] == []


# ── CONTR-4: Renewal reminders constants ─────────────────────────────────────

def test_renewal_thresholds_defined():
    from app.modules.contract.service import RENEWAL_THRESHOLDS
    assert 90 in RENEWAL_THRESHOLDS
    assert 60 in RENEWAL_THRESHOLDS
    assert 30 in RENEWAL_THRESHOLDS
