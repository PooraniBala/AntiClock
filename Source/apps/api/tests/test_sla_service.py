"""Unit tests for SLA service layer (SLA-3, SLA-4, SLA-5, SLA-6)."""
import pytest
from datetime import datetime, timezone, timedelta
from unittest.mock import AsyncMock, MagicMock, patch

from app.modules.sla import service as sla_service
from app.modules.sla.schemas import SLAPolicyCreate, SLAPolicyUpdate
from app.core.errors import NotFoundError


def _make_db():
    return MagicMock()


def _policy_dict(**kwargs):
    return {
        "id": kwargs.get("id", "pol-1"),
        "name": kwargs.get("name", "Test SLA"),
        "priority": kwargs.get("priority", "HIGH"),
        "accountTier": kwargs.get("accountTier", None),
        "firstResponseHours": kwargs.get("firstResponseHours", 4),
        "resolutionHours": kwargs.get("resolutionHours", 24),
        "businessHoursOnly": kwargs.get("businessHoursOnly", False),
        "isActive": kwargs.get("isActive", True),
        "createdAt": datetime.now(timezone.utc),
        "updatedAt": datetime.now(timezone.utc),
    }


def _tracker_dict(**kwargs):
    return {
        "id": kwargs.get("id", "trk-1"),
        "ticketId": kwargs.get("ticketId", "tkt-1"),
        "slaPolicyId": kwargs.get("slaPolicyId", "pol-1"),
        "firstResponseDue": kwargs.get("firstResponseDue"),
        "resolutionDue": kwargs.get("resolutionDue"),
        "firstResponseMet": kwargs.get("firstResponseMet"),
        "resolutionMet": kwargs.get("resolutionMet"),
        "status": kwargs.get("status", "PENDING"),
        "breachedAt": kwargs.get("breachedAt"),
        "createdAt": datetime.now(timezone.utc),
        "updatedAt": datetime.now(timezone.utc),
    }


# ── Due calculation tests (SLA-4) ─────────────────────────────────────────────

def test_compute_due_no_business_hours():
    now = datetime(2024, 1, 15, 10, 0, tzinfo=timezone.utc)
    result = sla_service._compute_due(4, now, business_hours_only=False)
    assert result == now + timedelta(hours=4)


def test_compute_due_business_hours():
    # A weekday at 10:00 IST (04:30 UTC) + 4 hours should be 14:00 IST
    ist_offset = timedelta(hours=5, minutes=30)
    # 10:00 IST = 04:30 UTC
    now_utc = datetime(2024, 1, 15, 4, 30, tzinfo=timezone.utc)
    result = sla_service._compute_due(4, now_utc, business_hours_only=True)
    result_ist = result + ist_offset
    assert result_ist.hour == 14


def test_compute_due_zero_hours():
    now = datetime(2024, 1, 15, 10, 0, tzinfo=timezone.utc)
    result = sla_service._compute_due(0, now, business_hours_only=False)
    assert result == now


# ── Policy CRUD tests (SLA-3) ─────────────────────────────────────────────────

@pytest.mark.asyncio
async def test_create_policy():
    db = _make_db()
    payload = SLAPolicyCreate(
        name="Critical", priority="CRITICAL",
        firstResponseHours=1, resolutionHours=4
    )
    pol = _policy_dict(name="Critical", priority="CRITICAL")
    with patch("app.modules.sla.repository.create_sla_policy", new_callable=AsyncMock, return_value=pol), \
         patch("app.modules.auth.audit.audit_service.record_audit", new_callable=AsyncMock):
        result = await sla_service.create_policy(db, payload, actor_id="usr-1")
        assert result["name"] == "Critical"


@pytest.mark.asyncio
async def test_get_policy_not_found():
    db = _make_db()
    with patch("app.modules.sla.repository.get_sla_policy", new_callable=AsyncMock, return_value=None):
        with pytest.raises(NotFoundError):
            await sla_service.get_policy(db, "nonexistent")


@pytest.mark.asyncio
async def test_update_policy():
    db = _make_db()
    existing = _policy_dict()
    updated = {**existing, "firstResponseHours": 2}
    payload = SLAPolicyUpdate(firstResponseHours=2)
    with patch("app.modules.sla.repository.get_sla_policy", new_callable=AsyncMock, return_value=existing), \
         patch("app.modules.sla.repository.update_sla_policy", new_callable=AsyncMock, return_value=updated), \
         patch("app.modules.auth.audit.audit_service.record_audit", new_callable=AsyncMock):
        result = await sla_service.update_policy(db, "pol-1", payload, actor_id="usr-1")
        assert result["firstResponseHours"] == 2


@pytest.mark.asyncio
async def test_delete_policy_not_found():
    db = _make_db()
    with patch("app.modules.sla.repository.get_sla_policy", new_callable=AsyncMock, return_value=None):
        with pytest.raises(NotFoundError):
            await sla_service.delete_policy(db, "no-id", actor_id="usr-1")


# ── Tracker tests (SLA-4) ─────────────────────────────────────────────────────

@pytest.mark.asyncio
async def test_create_tracker_with_policy():
    db = _make_db()
    pol = _policy_dict(resolutionHours=4, firstResponseHours=1, businessHoursOnly=False)
    tracker = _tracker_dict()
    with patch("app.modules.sla.repository.get_policy_for_ticket", new_callable=AsyncMock, return_value=pol), \
         patch("app.modules.sla.repository.create_sla_tracker", new_callable=AsyncMock, return_value=tracker):
        result = await sla_service.create_tracker_for_ticket(db, "tkt-1", "HIGH")
        assert result["ticketId"] == "tkt-1"


@pytest.mark.asyncio
async def test_create_tracker_no_policy():
    db = _make_db()
    tracker = _tracker_dict(slaPolicyId=None, firstResponseDue=None, resolutionDue=None)
    with patch("app.modules.sla.repository.get_policy_for_ticket", new_callable=AsyncMock, return_value=None), \
         patch("app.modules.sla.repository.create_sla_tracker", new_callable=AsyncMock, return_value=tracker):
        result = await sla_service.create_tracker_for_ticket(db, "tkt-1", "LOW")
        assert result["slaPolicyId"] is None


@pytest.mark.asyncio
async def test_mark_first_response_met():
    db = _make_db()
    future = datetime.now(timezone.utc) + timedelta(hours=1)
    tracker = _tracker_dict(firstResponseDue=future)
    updated = {**tracker, "firstResponseMet": True}
    with patch("app.modules.sla.repository.get_tracker_by_ticket", new_callable=AsyncMock, return_value=tracker), \
         patch("app.modules.sla.repository.update_sla_tracker", new_callable=AsyncMock, return_value=updated):
        result = await sla_service.mark_first_response(db, "tkt-1")
        assert result["firstResponseMet"] is True


@pytest.mark.asyncio
async def test_mark_first_response_breached():
    db = _make_db()
    past = datetime.now(timezone.utc) - timedelta(hours=1)
    tracker = _tracker_dict(firstResponseDue=past)
    updated = {**tracker, "firstResponseMet": False, "status": "BREACHED"}
    with patch("app.modules.sla.repository.get_tracker_by_ticket", new_callable=AsyncMock, return_value=tracker), \
         patch("app.modules.sla.repository.update_sla_tracker", new_callable=AsyncMock, return_value=updated):
        result = await sla_service.mark_first_response(db, "tkt-1")
        assert result["firstResponseMet"] is False
        assert result["status"] == "BREACHED"


@pytest.mark.asyncio
async def test_mark_resolved_met():
    db = _make_db()
    future = datetime.now(timezone.utc) + timedelta(hours=2)
    tracker = _tracker_dict(resolutionDue=future)
    updated = {**tracker, "resolutionMet": True, "status": "MET"}
    with patch("app.modules.sla.repository.get_tracker_by_ticket", new_callable=AsyncMock, return_value=tracker), \
         patch("app.modules.sla.repository.update_sla_tracker", new_callable=AsyncMock, return_value=updated):
        result = await sla_service.mark_resolved(db, "tkt-1")
        assert result["resolutionMet"] is True


@pytest.mark.asyncio
async def test_mark_resolved_breached():
    db = _make_db()
    past = datetime.now(timezone.utc) - timedelta(hours=1)
    tracker = _tracker_dict(resolutionDue=past)
    updated = {**tracker, "resolutionMet": False, "status": "BREACHED"}
    with patch("app.modules.sla.repository.get_tracker_by_ticket", new_callable=AsyncMock, return_value=tracker), \
         patch("app.modules.sla.repository.update_sla_tracker", new_callable=AsyncMock, return_value=updated):
        result = await sla_service.mark_resolved(db, "tkt-1")
        assert result["resolutionMet"] is False


# ── Escalation tests (SLA-5) ──────────────────────────────────────────────────

@pytest.mark.asyncio
async def test_escalation_approaching():
    db = _make_db()
    sla_service.reset_escalation_state()
    approaching = [_tracker_dict(id="trk-approach", ticketId="tkt-2")]
    with patch("app.modules.sla.repository.list_approaching_breach", new_callable=AsyncMock, return_value=approaching), \
         patch("app.modules.sla.repository.list_breached", new_callable=AsyncMock, return_value=[]):
        events = await sla_service.run_escalation_scan(db, threshold_minutes=60)
        assert len(events) == 1
        assert events[0].trackerId == "trk-approach"


@pytest.mark.asyncio
async def test_no_double_escalate():
    db = _make_db()
    sla_service.reset_escalation_state()
    approaching = [_tracker_dict(id="trk-dedup", ticketId="tkt-3")]
    with patch("app.modules.sla.repository.list_approaching_breach", new_callable=AsyncMock, return_value=approaching), \
         patch("app.modules.sla.repository.list_breached", new_callable=AsyncMock, return_value=[]):
        events1 = await sla_service.run_escalation_scan(db, threshold_minutes=60)
        events2 = await sla_service.run_escalation_scan(db, threshold_minutes=60)
        assert len(events1) == 1
        assert len(events2) == 0  # no double-escalation


@pytest.mark.asyncio
async def test_escalation_breached():
    db = _make_db()
    sla_service.reset_escalation_state()
    breached = [_tracker_dict(id="trk-breach", ticketId="tkt-4")]
    updated = {**breached[0], "status": "BREACHED"}
    with patch("app.modules.sla.repository.list_approaching_breach", new_callable=AsyncMock, return_value=[]), \
         patch("app.modules.sla.repository.list_breached", new_callable=AsyncMock, return_value=breached), \
         patch("app.modules.sla.repository.update_sla_tracker", new_callable=AsyncMock, return_value=updated):
        events = await sla_service.run_escalation_scan(db, threshold_minutes=60)
        assert len(events) == 1
        assert "exceeded" in events[0].reason


# ── Compliance report tests (SLA-6) ──────────────────────────────────────────

@pytest.mark.asyncio
async def test_compliance_report_empty():
    db = _make_db()
    with patch("app.modules.sla.repository.get_compliance_data", new_callable=AsyncMock, return_value=[]):
        report = await sla_service.get_compliance_report(db)
        assert report.totalTickets == 0
        assert report.overallComplianceRate == 0.0
