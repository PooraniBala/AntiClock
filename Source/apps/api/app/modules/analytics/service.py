"""Analytics service layer (ANLY-1…6, ANLY-13)."""
from __future__ import annotations
import asyncio
import csv
import io
import json
import time
from datetime import datetime, timezone, timedelta
from typing import Any, Dict, List, Optional

from prisma import Prisma

from app.core.errors import DomainError
from . import repository as repo
from .schemas import (
    ReportDefinition,
    ScheduledReportCreate,
    ReportResult,
)

# ── Simple in-process cache (ANLY-13) ────────────────────────────────────────
# Maps cache_key → (result, expires_at_epoch)
_CACHE: Dict[str, tuple[Any, float]] = {}
CACHE_TTL_SECONDS = 120  # 2 minutes


def _cache_get(key: str) -> Optional[Any]:
    entry = _CACHE.get(key)
    if entry and entry[1] > time.monotonic():
        return entry[0]
    return None


def _cache_set(key: str, value: Any, ttl: int = CACHE_TTL_SECONDS) -> None:
    _CACHE[key] = (value, time.monotonic() + ttl)


# ── In-memory scheduled reports store (ANLY-5) ───────────────────────────────
_SCHEDULED_REPORTS: Dict[str, Dict[str, Any]] = {}
import uuid as _uuid


# ── Dashboard aggregation (ANLY-2) ───────────────────────────────────────────

ROLE_WIDGET_MAP: Dict[str, List[str]] = {
    "SALES_REP": ["my_tasks", "my_leads", "my_deals", "pipeline_summary"],
    "SALES_MANAGER": ["pipeline_summary", "rep_performance", "revenue_forecast", "lead_funnel"],
    "SUPPORT_AGENT": ["my_tasks", "ticket_volume", "sla_compliance"],
    "SUPPORT_MANAGER": ["ticket_volume", "sla_compliance", "account_health"],
    "PROJECT_MANAGER": ["my_tasks", "account_health"],
    "FINANCE": ["revenue_forecast", "invoice_aging", "contract_renewal"],
    "MARKETING": ["campaign_roi", "lead_funnel"],
    "ADMIN": ["pipeline_summary", "lead_funnel", "revenue_forecast", "ticket_volume"],
    "SUPER_ADMIN": ["pipeline_summary", "lead_funnel", "revenue_forecast", "ticket_volume"],
    "VIEWER": ["pipeline_summary"],
}


async def get_dashboard(db: Prisma, role: str, user_id: str) -> Dict[str, Any]:
    """Return role-appropriate dashboard widgets."""
    cache_key = f"dashboard:{role}"
    cached = _cache_get(cache_key)
    if cached:
        return cached

    widget_ids = ROLE_WIDGET_MAP.get(role, ROLE_WIDGET_MAP["VIEWER"])
    widgets = []

    for wid in widget_ids:
        data = await _get_widget_data(db, wid)
        widgets.append({"id": wid, "title": _widget_title(wid), "type": "kpi", "data": data})

    result = {"role": role, "widgets": widgets}
    _cache_set(cache_key, result, ttl=60)
    return result


def _widget_title(wid: str) -> str:
    titles = {
        "pipeline_summary": "Pipeline Summary",
        "lead_funnel": "Lead Conversion Funnel",
        "revenue_forecast": "Revenue Forecast",
        "rep_performance": "Rep Performance",
        "account_health": "Account Health",
        "sla_compliance": "SLA Compliance",
        "ticket_volume": "Ticket Volume",
        "campaign_roi": "Campaign ROI",
        "contract_renewal": "Contract Renewal Pipeline",
        "invoice_aging": "Invoice Aging",
        "my_tasks": "My Tasks",
        "my_leads": "My Leads",
        "my_deals": "My Deals",
    }
    return titles.get(wid, wid.replace("_", " ").title())


async def _get_widget_data(db: Prisma, wid: str) -> Any:
    try:
        if wid == "pipeline_summary":
            return await repo.get_pipeline_summary(db)
        if wid == "lead_funnel":
            return await repo.get_lead_funnel(db)
        if wid == "revenue_forecast":
            return await repo.get_revenue_forecast(db)
        if wid == "rep_performance":
            return await repo.get_rep_performance(db)
        if wid == "account_health":
            return await repo.get_account_health(db)
        if wid == "sla_compliance":
            return await repo.get_sla_compliance(db)
        if wid == "ticket_volume":
            return await repo.get_ticket_volume(db)
        if wid == "campaign_roi":
            return await repo.get_campaign_roi(db)
        if wid == "contract_renewal":
            return await repo.get_contract_renewal_pipeline(db)
        if wid == "invoice_aging":
            return await repo.get_invoice_aging(db)
        return {}
    except Exception:
        return {}


# ── Pre-built reports (ANLY-3) ───────────────────────────────────────────────

PREBUILT_REPORTS = {
    "pipeline_summary",
    "lead_funnel",
    "revenue_forecast",
    "rep_performance",
    "account_health",
    "sla_compliance",
    "ticket_volume",
    "campaign_roi",
    "contract_renewal",
    "invoice_aging",
}


async def get_prebuilt_report(db: Prisma, report_name: str) -> Dict[str, Any]:
    if report_name not in PREBUILT_REPORTS:
        raise DomainError(f"Unknown report: {report_name}")

    cache_key = f"report:{report_name}"
    cached = _cache_get(cache_key)
    if cached:
        return cached

    fetchers = {
        "pipeline_summary": repo.get_pipeline_summary,
        "lead_funnel": repo.get_lead_funnel,
        "revenue_forecast": repo.get_revenue_forecast,
        "rep_performance": repo.get_rep_performance,
        "account_health": repo.get_account_health,
        "sla_compliance": repo.get_sla_compliance,
        "ticket_volume": repo.get_ticket_volume,
        "campaign_roi": repo.get_campaign_roi,
        "contract_renewal": repo.get_contract_renewal_pipeline,
        "invoice_aging": repo.get_invoice_aging,
    }
    result = await fetchers[report_name](db)
    _cache_set(cache_key, result)
    return result


# ── Custom report builder (ANLY-4) ───────────────────────────────────────────

# Allowlist of safe entity→field mappings
ALLOWED_FIELDS: Dict[str, set[str]] = {
    "lead": {"id", "status", "score", "source", "createdAt", "ownerId", "teamId"},
    "deal": {"id", "status", "value", "probability", "closeDate", "stageId", "accountId", "title"},
    "invoice": {"id", "status", "total", "subtotal", "gstAmount", "dueDate", "issueDate", "accountId"},
    "ticket": {"id", "status", "priority", "createdAt", "resolvedAt", "category", "assigneeId", "accountId"},
    "account": {"id", "name", "tier", "healthScore", "industry", "createdAt"},
    "contact": {"id", "firstName", "lastName", "email", "accountId", "createdAt"},
    "activity": {"id", "type", "subject", "createdAt", "createdById", "relatedToType"},
    "contract": {"id", "status", "value", "startDate", "endDate", "accountId"},
}

ALLOWED_OPERATORS = {"eq", "ne", "gt", "lt", "gte", "lte", "in", "contains"}


def _validate_definition(definition: ReportDefinition) -> None:
    entity = definition.entity
    allowed = ALLOWED_FIELDS.get(entity)
    if allowed is None:
        raise DomainError(f"Entity '{entity}' is not allowed in custom reports")

    for field in definition.fields:
        if field not in allowed:
            raise DomainError(f"Field '{field}' is not allowed for entity '{entity}'")

    for f in definition.filters:
        if f.field not in allowed:
            raise DomainError(f"Filter field '{f.field}' is not allowed for entity '{entity}'")
        if f.operator not in ALLOWED_OPERATORS:
            raise DomainError(f"Operator '{f.operator}' is not allowed")

    for gb in definition.group_by:
        if gb not in allowed:
            raise DomainError(f"Group-by field '{gb}' is not allowed for entity '{entity}'")

    for m in definition.metrics:
        if m.field not in allowed and m.field != "*":
            raise DomainError(f"Metric field '{m.field}' is not allowed")


async def run_custom_report(db: Prisma, definition: ReportDefinition) -> ReportResult:
    """Execute a validated custom report definition."""
    _validate_definition(definition)

    entity = definition.entity
    model = _get_model(db, entity)
    if model is None:
        raise DomainError(f"Entity '{entity}' not supported")

    # Build where clause from filters
    where: Dict[str, Any] = {"deletedAt": None}
    for f in definition.filters:
        where[f.field] = _build_filter_value(f.operator, f.value)

    records = await model.find_many(where=where, take=definition.limit)

    # Extract requested fields
    columns = list(definition.fields)
    rows: List[Dict[str, Any]] = []
    for r in records:
        row: Dict[str, Any] = {}
        for col in columns:
            val = getattr(r, col, None)
            if hasattr(val, "value"):
                val = val.value
            elif hasattr(val, "isoformat"):
                val = val.isoformat()
            row[col] = val
        rows.append(row)

    # Apply grouping + metrics
    if definition.group_by:
        rows = _apply_grouping(rows, definition.group_by, definition.metrics)
        columns = definition.group_by + [f"{m.func.value}_{m.field}" for m in definition.metrics]

    return ReportResult(columns=columns, rows=rows, total=len(rows))


def _get_model(db: Prisma, entity: str) -> Any:
    mapping = {
        "lead": db.lead,
        "deal": db.opportunity,
        "invoice": db.invoice,
        "ticket": db.ticket,
        "account": db.account,
        "contact": db.contact,
        "activity": db.activity,
        "contract": db.contract,
    }
    return mapping.get(entity)


def _build_filter_value(operator: str, value: Any) -> Any:
    if operator == "eq":
        return value
    if operator == "ne":
        return {"not": value}
    if operator == "gt":
        return {"gt": value}
    if operator == "lt":
        return {"lt": value}
    if operator == "gte":
        return {"gte": value}
    if operator == "lte":
        return {"lte": value}
    if operator == "in":
        return {"in": value}
    if operator == "contains":
        return {"contains": value}
    return value


def _apply_grouping(
    rows: List[Dict[str, Any]],
    group_by: List[str],
    metrics: List[Any],
) -> List[Dict[str, Any]]:
    from collections import defaultdict
    groups: Dict[tuple, List[Dict[str, Any]]] = defaultdict(list)
    for row in rows:
        key = tuple(row.get(g) for g in group_by)
        groups[key].append(row)

    result = []
    for key, group_rows in groups.items():
        agg_row: Dict[str, Any] = {g: v for g, v in zip(group_by, key)}
        for m in metrics:
            values = [float(r.get(m.field) or 0) for r in group_rows]
            func = m.func.value
            if func == "count":
                agg_row[f"count_{m.field}"] = len(values)
            elif func == "sum":
                agg_row[f"sum_{m.field}"] = sum(values)
            elif func == "avg":
                agg_row[f"avg_{m.field}"] = sum(values) / len(values) if values else 0.0
            elif func == "min":
                agg_row[f"min_{m.field}"] = min(values) if values else 0.0
            elif func == "max":
                agg_row[f"max_{m.field}"] = max(values) if values else 0.0
        result.append(agg_row)
    return result


# ── Scheduled reports (ANLY-5) ───────────────────────────────────────────────

def _next_run(frequency: str) -> str:
    now = datetime.now(timezone.utc)
    if frequency == "daily":
        nxt = now + timedelta(days=1)
    elif frequency == "weekly":
        nxt = now + timedelta(weeks=1)
    else:  # monthly
        nxt = now + timedelta(days=30)
    return nxt.isoformat()


def create_scheduled_report(payload: ScheduledReportCreate, user_id: str) -> Dict[str, Any]:
    report_id = str(_uuid.uuid4())
    entry = {
        "id": report_id,
        "report_name": payload.report_name,
        "definition": payload.definition.model_dump(),
        "frequency": payload.frequency.value,
        "recipients": payload.recipients,
        "next_run": _next_run(payload.frequency.value),
        "created_by": user_id,
    }
    _SCHEDULED_REPORTS[report_id] = entry
    return entry


def list_scheduled_reports(user_id: str) -> List[Dict[str, Any]]:
    return list(_SCHEDULED_REPORTS.values())


def delete_scheduled_report(report_id: str) -> None:
    if report_id not in _SCHEDULED_REPORTS:
        raise DomainError(f"Scheduled report '{report_id}' not found")
    del _SCHEDULED_REPORTS[report_id]


# ── Export (ANLY-6) ──────────────────────────────────────────────────────────

def export_csv(result: ReportResult) -> bytes:
    buf = io.StringIO()
    writer = csv.DictWriter(buf, fieldnames=result.columns)
    writer.writeheader()
    writer.writerows(result.rows)
    return buf.getvalue().encode("utf-8")


def export_excel(result: ReportResult) -> bytes:
    """Export to Excel (XLSX). Uses openpyxl if available, else CSV bytes."""
    try:
        import openpyxl  # type: ignore[import]
        wb = openpyxl.Workbook()
        ws = wb.active
        ws.append(result.columns)
        for row in result.rows:
            ws.append([row.get(c) for c in result.columns])
        buf = io.BytesIO()
        wb.save(buf)
        return buf.getvalue()
    except ImportError:
        # Fallback: return CSV bytes
        return export_csv(result)


def export_pdf(result: ReportResult) -> bytes:
    """Export to PDF. Uses reportlab if available, else plain-text bytes."""
    try:
        from reportlab.lib.pagesizes import A4  # type: ignore[import]
        from reportlab.platypus import SimpleDocTemplate, Table, TableStyle  # type: ignore[import]
        from reportlab.lib import colors  # type: ignore[import]

        buf = io.BytesIO()
        doc = SimpleDocTemplate(buf, pagesize=A4)
        table_data = [result.columns] + [[str(row.get(c, "")) for c in result.columns] for row in result.rows]
        t = Table(table_data)
        t.setStyle(
            TableStyle([
                ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#507d2a")),
                ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
                ("GRID", (0, 0), (-1, -1), 0.25, colors.grey),
            ])
        )
        doc.build([t])
        return buf.getvalue()
    except ImportError:
        # Fallback: return UTF-8 text as bytes
        lines = [",".join(result.columns)]
        for row in result.rows:
            lines.append(",".join(str(row.get(c, "")) for c in result.columns))
        return "\n".join(lines).encode("utf-8")
