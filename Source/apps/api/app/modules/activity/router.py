"""Activity module — FastAPI router (ACTV-3, ACTV-4, ACTV-5, ACTV-6)."""
from __future__ import annotations
from datetime import datetime
from typing import Optional, List

from fastapi import APIRouter, Depends, Request, Query
from prisma.models import User

from app.db.client import get_db
from app.modules.auth.dependencies import require_auth
from app.core.errors import NotFoundError
from .schemas import (
    ActivityCreate,
    ActivityUpdate,
    ActivityOut,
    TaskCreate,
    TaskUpdate,
    TaskOut,
    CalendarEventOut,
    OverdueSummary,
)
from . import service

router = APIRouter(prefix="/api/v1/activities", tags=["Activities"])
task_router = APIRouter(prefix="/api/v1/tasks", tags=["Tasks"])


def _envelope(data, meta: Optional[dict] = None):
    return {"data": data, "error": None, "meta": meta or {}}


# ── Activity endpoints ────────────────────────────────────────────────────────

@router.post("", status_code=201)
async def log_activity(
    payload: ActivityCreate,
    request: Request,
    current_user: User = Depends(require_auth),
):
    db = get_db()
    activity = await service.log_activity(
        db, payload, actor_id=current_user.id, ip=request.client.host if request.client else None
    )
    return _envelope(ActivityOut.model_validate(activity).model_dump(), {"created": True})


@router.get("", response_model=dict)
async def list_activities(
    related_to_type: Optional[str] = Query(None),
    related_to_id: Optional[str] = Query(None),
    lead_id: Optional[str] = Query(None),
    deal_id: Optional[str] = Query(None),
    skip: int = Query(0, ge=0),
    take: int = Query(50, ge=1, le=200),
    current_user: User = Depends(require_auth),
):
    db = get_db()
    activities = await service.list_activities(
        db,
        related_to_type=related_to_type,
        related_to_id=related_to_id,
        lead_id=lead_id,
        deal_id=deal_id,
        skip=skip,
        take=take,
    )
    return _envelope(
        [ActivityOut.model_validate(a).model_dump() for a in activities],
        {"total": len(activities), "skip": skip, "take": take},
    )


@router.get("/calendar", response_model=dict)
async def calendar_feed(
    start: datetime = Query(...),
    end: datetime = Query(...),
    current_user: User = Depends(require_auth),
):
    db = get_db()
    events = await service.get_calendar_feed(db, start=start, end=end)
    return _envelope([e.model_dump() for e in events], {"count": len(events)})


@router.get("/overdue", response_model=dict)
async def overdue_alerts(
    current_user: User = Depends(require_auth),
):
    db = get_db()
    summary = await service.get_overdue_summary(db)
    return _envelope(
        {"overdue_count": summary.overdue_count, "tasks": [t.model_dump() if hasattr(t, 'model_dump') else t for t in summary.tasks]},
    )


@router.get("/{activity_id}", response_model=dict)
async def get_activity(
    activity_id: str,
    current_user: User = Depends(require_auth),
):
    db = get_db()
    activity = await service.get_activity(db, activity_id)
    return _envelope(ActivityOut.model_validate(activity).model_dump())


@router.patch("/{activity_id}", response_model=dict)
async def update_activity(
    activity_id: str,
    payload: ActivityUpdate,
    request: Request,
    current_user: User = Depends(require_auth),
):
    db = get_db()
    activity = await service.update_activity(
        db, activity_id, payload,
        actor_id=current_user.id,
        ip=request.client.host if request.client else None,
    )
    return _envelope(ActivityOut.model_validate(activity).model_dump())


@router.delete("/{activity_id}", status_code=204)
async def delete_activity(
    activity_id: str,
    request: Request,
    current_user: User = Depends(require_auth),
):
    db = get_db()
    await service.delete_activity(
        db, activity_id,
        actor_id=current_user.id,
        ip=request.client.host if request.client else None,
    )


# ── Task endpoints ────────────────────────────────────────────────────────────

@task_router.post("", status_code=201)
async def create_task(
    payload: TaskCreate,
    request: Request,
    current_user: User = Depends(require_auth),
):
    db = get_db()
    task = await service.create_task(
        db, payload, actor_id=current_user.id,
        ip=request.client.host if request.client else None,
    )
    return _envelope(TaskOut.model_validate(task).model_dump(), {"created": True})


@task_router.get("", response_model=dict)
async def list_tasks(
    status: Optional[str] = Query(None),
    assignee_id: Optional[str] = Query(None),
    related_to_type: Optional[str] = Query(None),
    related_to_id: Optional[str] = Query(None),
    skip: int = Query(0, ge=0),
    take: int = Query(50, ge=1, le=200),
    current_user: User = Depends(require_auth),
):
    db = get_db()
    tasks = await service.list_tasks(
        db,
        status=status,
        assignee_id=assignee_id,
        related_to_type=related_to_type,
        related_to_id=related_to_id,
        skip=skip,
        take=take,
    )
    return _envelope(
        [TaskOut.model_validate(t).model_dump() for t in tasks],
        {"total": len(tasks), "skip": skip, "take": take},
    )


@task_router.get("/{task_id}", response_model=dict)
async def get_task(
    task_id: str,
    current_user: User = Depends(require_auth),
):
    db = get_db()
    task = await service.get_task(db, task_id)
    return _envelope(TaskOut.model_validate(task).model_dump())


@task_router.patch("/{task_id}", response_model=dict)
async def update_task(
    task_id: str,
    payload: TaskUpdate,
    request: Request,
    current_user: User = Depends(require_auth),
):
    db = get_db()
    task = await service.update_task(
        db, task_id, payload,
        actor_id=current_user.id,
        ip=request.client.host if request.client else None,
    )
    return _envelope(TaskOut.model_validate(task).model_dump())


@task_router.delete("/{task_id}", status_code=204)
async def delete_task(
    task_id: str,
    request: Request,
    current_user: User = Depends(require_auth),
):
    db = get_db()
    await service.delete_task(
        db, task_id,
        actor_id=current_user.id,
        ip=request.client.host if request.client else None,
    )
