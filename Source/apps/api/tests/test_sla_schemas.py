"""Tests for SLA Pydantic schemas (SLA-2)."""
import pytest
from pydantic import ValidationError

from app.modules.sla.schemas import (
    SLAPolicyCreate,
    SLAPolicyUpdate,
    SLAComplianceEntry,
    SLAComplianceReport,
)


def test_sla_policy_create_valid():
    payload = SLAPolicyCreate(
        name="Critical SLA",
        priority="CRITICAL",
        firstResponseHours=1,
        resolutionHours=4,
        businessHoursOnly=True,
        isActive=True,
    )
    assert payload.name == "Critical SLA"
    assert payload.priority == "CRITICAL"
    assert payload.firstResponseHours == 1


def test_sla_policy_create_with_account_tier():
    payload = SLAPolicyCreate(
        name="Enterprise SLA",
        priority="HIGH",
        accountTier="ENTERPRISE",
        firstResponseHours=2,
        resolutionHours=8,
    )
    assert payload.accountTier == "ENTERPRISE"


def test_sla_policy_create_missing_name():
    with pytest.raises(ValidationError):
        SLAPolicyCreate(
            priority="HIGH",
            firstResponseHours=2,
            resolutionHours=8,
        )


def test_sla_policy_create_negative_hours():
    with pytest.raises(ValidationError):
        SLAPolicyCreate(
            name="Bad",
            priority="MEDIUM",
            firstResponseHours=-1,
            resolutionHours=8,
        )


def test_sla_policy_update_partial():
    payload = SLAPolicyUpdate(isActive=False)
    assert payload.isActive is False
    assert payload.name is None


def test_sla_compliance_entry():
    entry = SLAComplianceEntry(
        priority="HIGH",
        accountTier="ENTERPRISE",
        total=10,
        met=8,
        breached=2,
        pending=0,
        complianceRate=80.0,
    )
    assert entry.complianceRate == 80.0


def test_sla_compliance_report():
    entries = [
        SLAComplianceEntry(
            priority="HIGH", accountTier=None, total=5,
            met=4, breached=1, pending=0, complianceRate=80.0
        )
    ]
    report = SLAComplianceReport(
        entries=entries,
        totalTickets=5,
        totalMet=4,
        totalBreached=1,
        overallComplianceRate=80.0,
    )
    assert report.totalTickets == 5
    assert len(report.entries) == 1
