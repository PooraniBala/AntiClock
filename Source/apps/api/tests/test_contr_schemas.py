"""Unit tests for contract Pydantic schemas (CONTR-2)."""
import pytest
from decimal import Decimal
from datetime import datetime, timezone
from app.modules.contract.schemas import (
    ContractCreate,
    ContractUpdate,
    ContractOut,
    ContractStatusEnum,
    SignatureStatusEnum,
    AmendmentCreate,
    AmendmentOut,
    SignatureCreate,
    SignatureOut,
    SignatureCallbackUpdate,
)


def test_contract_create_minimal():
    c = ContractCreate(title="Test Contract")
    assert c.title == "Test Contract"
    assert c.status == ContractStatusEnum.DRAFT
    assert c.autoRenew is False
    assert c.currency == "INR"


def test_contract_create_full():
    c = ContractCreate(
        title="Enterprise Agreement",
        status=ContractStatusEnum.ACTIVE,
        value=Decimal("500000.00"),
        currency="INR",
        autoRenew=True,
        renewalNoticeDays=60,
        accountId="acct-1",
        dealId="deal-1",
    )
    assert c.autoRenew is True
    assert c.renewalNoticeDays == 60


def test_contract_create_missing_title_fails():
    with pytest.raises(Exception):
        ContractCreate(title="")


def test_contract_update_partial():
    u = ContractUpdate(status=ContractStatusEnum.EXPIRED)
    assert u.status == ContractStatusEnum.EXPIRED
    assert u.title is None


def test_contract_out_from_attributes():
    now = datetime.now(timezone.utc)
    c = ContractOut(
        id="ctr-1",
        contractNumber="CT-00001",
        title="Service Contract",
        status="ACTIVE",
        startDate=now,
        endDate=now,
        value=Decimal("100000"),
        currency="INR",
        terms="NET 30",
        autoRenew=True,
        renewalNoticeDays=30,
        accountId=None,
        dealId=None,
        createdAt=now,
        updatedAt=now,
    )
    assert c.contractNumber == "CT-00001"
    assert c.autoRenew is True


def test_amendment_create():
    a = AmendmentCreate(title="Scope Change", description="Added 2 more modules")
    assert a.title == "Scope Change"
    assert a.changeDetails is None


def test_signature_create():
    s = SignatureCreate(signerName="John Doe", signerEmail="john@example.com")
    assert str(s.signerEmail) == "john@example.com"


def test_signature_create_invalid_email():
    with pytest.raises(Exception):
        SignatureCreate(signerName="John", signerEmail="not-an-email")


def test_signature_callback_update():
    cb = SignatureCallbackUpdate(status=SignatureStatusEnum.SIGNED)
    assert cb.status == SignatureStatusEnum.SIGNED


def test_contract_status_enum_values():
    assert ContractStatusEnum.DRAFT.value == "DRAFT"
    assert ContractStatusEnum.ACTIVE.value == "ACTIVE"
    assert ContractStatusEnum.EXPIRED.value == "EXPIRED"
    assert ContractStatusEnum.PENDING_RENEWAL.value == "PENDING_RENEWAL"


def test_signature_status_enum_values():
    assert SignatureStatusEnum.PENDING.value == "PENDING"
    assert SignatureStatusEnum.SIGNED.value == "SIGNED"
    assert SignatureStatusEnum.DECLINED.value == "DECLINED"
