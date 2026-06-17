"""Analytics & Reporting FastAPI router (ANLY-2…6)."""
from __future__ import annotations
from typing import Optional

from fastapi import APIRouter, Depends, Query
from fastapi.responses import Response
from prisma.models import User

from app.db.client import get_db
from app.modules.auth.dependencies import require_auth, require_role
from .schemas import (
    ReportRunRequest,
    ScheduledReportCreate,
)
from . import service

router = APIRouter(prefix="/api/v1/analytics", tags=["Analytics"])


def _ok(data=None, meta=None) -> dict:
    return {"data": data, "error": None, "meta": meta or {}}


# ── Dashboard (ANLY-2) ────────────────────────────────────────────────────────

@router.get("/dashboard", response_model=dict)
async def get_dashboard(
    role: Optional[str] = Query(None),
    current_user: User = Depends(require_auth),
):
    """Return role-based dashboard widgets."""
    db = get_db()
    effective_role = role or (
        current_user.role.value if hasattr(current_user.role, "value") else str(current_user.role)
    )
    data = await service.get_dashboard(db, effective_role, current_user.id)
    return _ok(data)


# ── Pre-built reports (ANLY-3) ────────────────────────────────────────────────

@router.get("/reports/{report_name}", response_model=dict)
async def get_prebuilt_report(
    report_name: str,
    current_user: User = Depends(require_auth),
):
    """Get one of the 10 pre-built reports by name."""
    db = get_db()
    data = await service.get_prebuilt_report(db, report_name)
    return _ok(data)


@router.get("/reports", response_model=dict)
async def list_reports(
    current_user: User = Depends(require_auth),
):
    """List available pre-built report names."""
    return _ok({"reports": sorted(service.PREBUILT_REPORTS)})


# ── Custom report builder (ANLY-4) ────────────────────────────────────────────

@router.post("/reports/run", response_model=dict)
async def run_custom_report(
    payload: ReportRunRequest,
    current_user: User = Depends(require_auth),
):
    """Execute a custom report definition."""
    db = get_db()
    result = await service.run_custom_report(db, payload.definition)
    return _ok(result.model_dump(), {"total": result.total})


# ── Scheduled reports (ANLY-5) ────────────────────────────────────────────────

@router.post("/schedules", status_code=201, response_model=dict)
async def create_schedule(
    payload: ScheduledReportCreate,
    current_user: User = Depends(require_auth),
):
    """Schedule a report for recurring email delivery."""
    entry = service.create_scheduled_report(payload, current_user.id)
    return _ok(entry, {"created": True})


@router.get("/schedules", response_model=dict)
async def list_schedules(
    current_user: User = Depends(require_auth),
):
    items = service.list_scheduled_reports(current_user.id)
    return _ok(items, {"total": len(items)})


@router.delete("/schedules/{report_id}", response_model=dict)
async def delete_schedule(
    report_id: str,
    current_user: User = Depends(require_auth),
):
    service.delete_scheduled_report(report_id)
    return _ok({"deleted": True})


# ── Export (ANLY-6) ───────────────────────────────────────────────────────────

@router.post("/reports/run/export", response_model=None)
async def export_report(
    payload: ReportRunRequest,
    fmt: str = Query("csv", regex="^(csv|excel|pdf)$"),
    current_user: User = Depends(require_auth),
):
    """Run a report definition and return the result in the requested format."""
    db = get_db()
    result = await service.run_custom_report(db, payload.definition)

    if fmt == "csv":
        content = service.export_csv(result)
        return Response(
            content=content,
            media_type="text/csv",
            headers={"Content-Disposition": "attachment; filename=report.csv"},
        )
    if fmt == "excel":
        content = service.export_excel(result)
        return Response(
            content=content,
            media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            headers={"Content-Disposition": "attachment; filename=report.xlsx"},
        )
    # pdf
    content = service.export_pdf(result)
    return Response(
        content=content,
        media_type="application/pdf",
        headers={"Content-Disposition": "attachment; filename=report.pdf"},
    )
