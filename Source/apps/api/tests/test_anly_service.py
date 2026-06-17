"""Unit tests for analytics service (ANLY-1 through ANLY-6, ANLY-13)."""
from __future__ import annotations
from unittest.mock import AsyncMock, MagicMock, patch
import pytest

from app.modules.analytics.service import (
    get_dashboard,
    get_prebuilt_report,
    run_custom_report,
    create_scheduled_report,
    list_scheduled_reports,
    delete_scheduled_report,
    export_csv,
    export_excel,
    export_pdf,
    PREBUILT_REPORTS,
    ROLE_WIDGET_MAP,
    _cache_get,
    _cache_set,
    _SCHEDULED_REPORTS,
)
from app.modules.analytics.schemas import (
    ReportDefinition,
    ReportFilter,
    ReportMetric,
    AggFunc,
    ReportResult,
    ScheduledReportCreate,
    ScheduleFrequency,
)
from app.core.errors import DomainError


# ── ANLY-1: Data model views (test shape via repo mocks) ─────────────────────

@pytest.mark.asyncio
async def test_get_pipeline_summary_shape():
    from app.modules.analytics import repository as repo
    mock_db = MagicMock()
    mock_db.opportunity.find_many = AsyncMock(return_value=[
        MagicMock(stage=MagicMock(name="PROPOSAL"), value=500000, deletedAt=None),
        MagicMock(stage=MagicMock(name="PROPOSAL"), value=300000, deletedAt=None),
        MagicMock(stage=MagicMock(name="CLOSED_WON"), value=200000, deletedAt=None),
    ])
    result = await repo.get_pipeline_summary(mock_db)
    assert "total_deals" in result
    assert result["total_deals"] == 3
    assert "total_value" in result
    assert "by_stage" in result
    assert isinstance(result["by_stage"], list)


@pytest.mark.asyncio
async def test_get_lead_funnel_shape():
    from app.modules.analytics import repository as repo
    mock_db = MagicMock()
    leads = [
        MagicMock(status=MagicMock(value="NEW"), deletedAt=None),
        MagicMock(status=MagicMock(value="CONVERTED"), deletedAt=None),
        MagicMock(status=MagicMock(value="CONVERTED"), deletedAt=None),
    ]
    mock_db.lead.find_many = AsyncMock(return_value=leads)
    result = await repo.get_lead_funnel(mock_db)
    assert "conversion_rate" in result
    assert result["conversion_rate"] == pytest.approx(66.67, abs=0.1)
    assert "stages" in result


@pytest.mark.asyncio
async def test_get_revenue_forecast_shape():
    from app.modules.analytics import repository as repo
    from datetime import datetime, timezone
    mock_db = MagicMock()
    mock_db.opportunity.find_many = AsyncMock(return_value=[
        MagicMock(
            value=1000000,
            probability=50,
            closeDate=datetime(2026, 7, 1, tzinfo=timezone.utc),
            status=MagicMock(value="OPEN"),
            deletedAt=None,
        )
    ])
    result = await repo.get_revenue_forecast(mock_db)
    assert "total_weighted" in result
    assert result["total_weighted"] == pytest.approx(500000.0)


@pytest.mark.asyncio
async def test_get_rep_performance_shape():
    from app.modules.analytics import repository as repo
    mock_db = MagicMock()
    mock_db.opportunity.find_many = AsyncMock(return_value=[
        MagicMock(
            accountId="acct1",
            account=MagicMock(name="Acme Corp"),
            value=100000,
            status=MagicMock(value="WON"),
            deletedAt=None,
        )
    ])
    result = await repo.get_rep_performance(mock_db)
    assert "reps" in result
    assert result["reps"][0]["won_deals"] == 1


@pytest.mark.asyncio
async def test_get_account_health_shape():
    from app.modules.analytics import repository as repo
    mock_db = MagicMock()
    mock_db.account.find_many = AsyncMock(return_value=[
        MagicMock(id="a1", name="Acme", healthScore=85.0, tier=MagicMock(value="GOLD"), deletedAt=None),
        MagicMock(id="a2", name="Globex", healthScore=60.0, tier=MagicMock(value="SILVER"), deletedAt=None),
    ])
    result = await repo.get_account_health(mock_db)
    assert result["avg_health_score"] == pytest.approx(72.5)


@pytest.mark.asyncio
async def test_get_sla_compliance_shape():
    from app.modules.analytics import repository as repo
    mock_db = MagicMock()
    from datetime import datetime, timezone
    mock_db.slatracker.find_many = AsyncMock(return_value=[
        MagicMock(breachedAt=None, ticket=MagicMock(priority=MagicMock(value="HIGH"))),
        MagicMock(breachedAt=datetime.now(timezone.utc), ticket=MagicMock(priority=MagicMock(value="HIGH"))),
        MagicMock(breachedAt=None, ticket=MagicMock(priority=MagicMock(value="LOW"))),
    ])
    result = await repo.get_sla_compliance(mock_db)
    assert result["total_tickets"] == 3
    assert result["breached"] == 1
    assert result["compliance_rate"] == pytest.approx(66.67, abs=0.1)


@pytest.mark.asyncio
async def test_get_ticket_volume_shape():
    from app.modules.analytics import repository as repo
    mock_db = MagicMock()
    mock_db.ticket.find_many = AsyncMock(return_value=[
        MagicMock(status=MagicMock(value="OPEN"), category=MagicMock(name="Bug"), deletedAt=None),
        MagicMock(status=MagicMock(value="OPEN"), category=MagicMock(name="Bug"), deletedAt=None),
        MagicMock(status=MagicMock(value="RESOLVED"), category=MagicMock(name="Feature"), deletedAt=None),
    ])
    result = await repo.get_ticket_volume(mock_db)
    assert result["total"] == 3
    assert len(result["by_status"]) == 2


@pytest.mark.asyncio
async def test_get_campaign_roi_shape():
    from app.modules.analytics import repository as repo
    mock_db = MagicMock()
    mock_db.campaign.find_many = AsyncMock(return_value=[
        MagicMock(
            name="Summer Campaign",
            budget=100000,
            metrics=[MagicMock(revenue=200000)],
            deletedAt=None,
        )
    ])
    result = await repo.get_campaign_roi(mock_db)
    assert result["campaigns"][0]["roi_pct"] == pytest.approx(100.0)


@pytest.mark.asyncio
async def test_get_contract_renewal_pipeline_shape():
    from app.modules.analytics import repository as repo
    from datetime import datetime, timezone, timedelta
    mock_db = MagicMock()
    mock_db.contract.find_many = AsyncMock(return_value=[
        MagicMock(
            id="c1",
            title="Support Contract",
            account=MagicMock(name="Acme"),
            endDate=datetime.now(timezone.utc) + timedelta(days=30),
            value=500000,
            deletedAt=None,
        )
    ])
    result = await repo.get_contract_renewal_pipeline(mock_db)
    assert len(result["renewing_soon"]) == 1
    assert result["total_value"] == pytest.approx(500000.0)


@pytest.mark.asyncio
async def test_get_invoice_aging_shape():
    from app.modules.analytics import repository as repo
    from datetime import datetime, timezone, timedelta
    mock_db = MagicMock()
    overdue_date = datetime.now(timezone.utc) - timedelta(days=45)
    mock_db.invoice.find_many = AsyncMock(return_value=[
        MagicMock(dueDate=overdue_date, totalAmount=50000, status="OVERDUE", deletedAt=None),
    ])
    result = await repo.get_invoice_aging(mock_db)
    assert result["total_overdue"] == pytest.approx(50000.0)
    assert any(b["count"] > 0 for b in result["buckets"])


# ── ANLY-2: Role-based dashboard ─────────────────────────────────────────────

@pytest.mark.asyncio
async def test_dashboard_sales_rep_widgets():
    mock_db = MagicMock()
    mock_db.opportunity.find_many = AsyncMock(return_value=[])
    mock_db.lead.find_many = AsyncMock(return_value=[])
    result = await get_dashboard(mock_db, "SALES_REP", "user1")
    widget_ids = [w["id"] for w in result["widgets"]]
    assert "pipeline_summary" in widget_ids


@pytest.mark.asyncio
async def test_dashboard_finance_widgets():
    mock_db = MagicMock()
    mock_db.invoice.find_many = AsyncMock(return_value=[])
    mock_db.opportunity.find_many = AsyncMock(return_value=[])
    mock_db.contract.find_many = AsyncMock(return_value=[])
    result = await get_dashboard(mock_db, "FINANCE", "user2")
    widget_ids = [w["id"] for w in result["widgets"]]
    assert "invoice_aging" in widget_ids


def test_role_widget_map_all_roles():
    """Every known role has an entry in ROLE_WIDGET_MAP."""
    assert "SALES_REP" in ROLE_WIDGET_MAP
    assert "FINANCE" in ROLE_WIDGET_MAP
    assert "MARKETING" in ROLE_WIDGET_MAP


# ── ANLY-3: Pre-built reports ─────────────────────────────────────────────────

def test_prebuilt_reports_count():
    assert len(PREBUILT_REPORTS) == 10


@pytest.mark.asyncio
async def test_get_prebuilt_report_unknown():
    mock_db = MagicMock()
    with pytest.raises(DomainError):
        await get_prebuilt_report(mock_db, "not_a_report")


@pytest.mark.asyncio
async def test_get_prebuilt_report_pipeline_summary():
    mock_db = MagicMock()
    mock_db.opportunity.find_many = AsyncMock(return_value=[])
    result = await get_prebuilt_report(mock_db, "pipeline_summary")
    assert "total_deals" in result


# ── ANLY-4: Custom report builder ─────────────────────────────────────────────

@pytest.mark.asyncio
async def test_run_custom_report_basic():
    mock_db = MagicMock()
    mock_db.lead.find_many = AsyncMock(return_value=[
        MagicMock(id="l1", status=MagicMock(value="NEW"), score=80, deletedAt=None),
        MagicMock(id="l2", status=MagicMock(value="CONVERTED"), score=90, deletedAt=None),
    ])
    defn = ReportDefinition(entity="lead", fields=["id", "status"])
    result = await run_custom_report(mock_db, defn)
    assert result.total == 2
    assert "id" in result.columns


@pytest.mark.asyncio
async def test_run_custom_report_disallowed_field():
    mock_db = MagicMock()
    defn = ReportDefinition(entity="lead", fields=["id", "password"])  # 'password' not in allowlist
    with pytest.raises(DomainError):
        await run_custom_report(mock_db, defn)


@pytest.mark.asyncio
async def test_run_custom_report_disallowed_entity():
    mock_db = MagicMock()
    defn = ReportDefinition(entity="user", fields=["id"])
    with pytest.raises(DomainError):
        await run_custom_report(mock_db, defn)


@pytest.mark.asyncio
async def test_run_custom_report_disallowed_operator():
    mock_db = MagicMock()
    defn = ReportDefinition(
        entity="lead",
        fields=["id"],
        filters=[ReportFilter(field="status", operator="LIKE", value="N%")],
    )
    with pytest.raises(DomainError):
        await run_custom_report(mock_db, defn)


@pytest.mark.asyncio
async def test_run_custom_report_with_grouping():
    mock_db = MagicMock()
    mock_db.lead.find_many = AsyncMock(return_value=[
        MagicMock(id="l1", status=MagicMock(value="NEW"), score=80, deletedAt=None),
        MagicMock(id="l2", status=MagicMock(value="NEW"), score=70, deletedAt=None),
        MagicMock(id="l3", status=MagicMock(value="CONVERTED"), score=90, deletedAt=None),
    ])
    defn = ReportDefinition(
        entity="lead",
        fields=["id", "status", "score"],
        group_by=["status"],
        metrics=[ReportMetric(field="score", func=AggFunc.AVG)],
    )
    result = await run_custom_report(mock_db, defn)
    assert result.total == 2  # 2 unique statuses
    assert any("avg_score" in row for row in result.rows)


# ── ANLY-5: Scheduled reports ─────────────────────────────────────────────────

def test_create_scheduled_report():
    _SCHEDULED_REPORTS.clear()
    payload = ScheduledReportCreate(
        report_name="Weekly Pipeline",
        definition=ReportDefinition(entity="deal", fields=["id", "value"]),
        frequency=ScheduleFrequency.WEEKLY,
        recipients=["manager@example.com"],
    )
    entry = create_scheduled_report(payload, "user1")
    assert entry["report_name"] == "Weekly Pipeline"
    assert entry["frequency"] == "weekly"
    assert "next_run" in entry
    _SCHEDULED_REPORTS.clear()


def test_list_scheduled_reports():
    _SCHEDULED_REPORTS.clear()
    payload = ScheduledReportCreate(
        report_name="Daily Leads",
        definition=ReportDefinition(entity="lead", fields=["id", "status"]),
        frequency=ScheduleFrequency.DAILY,
        recipients=["rep@example.com"],
    )
    create_scheduled_report(payload, "user1")
    items = list_scheduled_reports("user1")
    assert len(items) == 1
    _SCHEDULED_REPORTS.clear()


def test_delete_scheduled_report():
    _SCHEDULED_REPORTS.clear()
    payload = ScheduledReportCreate(
        report_name="Monthly",
        definition=ReportDefinition(entity="invoice", fields=["id", "status"]),
        frequency=ScheduleFrequency.MONTHLY,
        recipients=["cfo@example.com"],
    )
    entry = create_scheduled_report(payload, "user1")
    delete_scheduled_report(entry["id"])
    assert len(_SCHEDULED_REPORTS) == 0


def test_delete_nonexistent_schedule():
    with pytest.raises(DomainError):
        delete_scheduled_report("nonexistent-id")


# ── ANLY-6: Export ────────────────────────────────────────────────────────────

def _sample_result() -> ReportResult:
    return ReportResult(
        columns=["id", "status"],
        rows=[{"id": "1", "status": "NEW"}, {"id": "2", "status": "CONVERTED"}],
        total=2,
    )


def test_export_csv_rows():
    content = export_csv(_sample_result())
    text = content.decode("utf-8")
    assert "id,status" in text
    assert "NEW" in text
    assert "CONVERTED" in text


def test_export_excel_bytes():
    content = export_excel(_sample_result())
    assert len(content) > 0


def test_export_pdf_bytes():
    content = export_pdf(_sample_result())
    assert len(content) > 0


# ── ANLY-13: Cache ────────────────────────────────────────────────────────────

def test_cache_hit():
    _cache_set("test_key", {"result": 42}, ttl=60)
    hit = _cache_get("test_key")
    assert hit == {"result": 42}


def test_cache_miss_after_expiry():
    import time
    _cache_set("expire_key", "data", ttl=0)
    time.sleep(0.01)
    miss = _cache_get("expire_key")
    assert miss is None
