"""Activity module — service layer (ACTV-3, ACTV-4, ACTV-5, ACTV-6)."""
from __future__ import annotations
from datetime import datetime, timezone
from typing import Optional, List

from prisma import Prisma
from prisma.models import Activity, Task

from app.core.errors import NotFoundError
from app.modules.auth.audit import audit_service
from . import repository as repo
from .schemas import (
    ActivityCreate,
    ActivityUpdate,
    TaskCreate,
    TaskUpdate,
    CalendarEventOut,
    OverdueSummary,
)


# ── Activity service ──────────────────────────────────────────────────────────

async def log_activity(
    db: Prisma,
    payload: ActivityCreate,
    actor_id: str,
    ip: Optional[str] = None,
) -> Activity:
    activity = await repo.create_activity(
        db,
        type=payload.type.value,
        subject=payload.subject,
        body=payload.body,
        occurred_at=payload.occurredAt,
        duration_mins=payload.durationMins,
        related_to_type=payload.relatedToType,
        related_to_id=payload.relatedToId,
        created_by_id=actor_id,
        lead_id=payload.leadId,
        deal_id=payload.dealId,
    )
    await audit_service.record_audit(
        db,
        actor_id=actor_id,
        action="CREATE",
        resource="Activity",
        record_id=activity.id,
        changes={"after": {"subject": activity.subject, "type": activity.type}},
        ip_address=ip,
    )
    return activity


async def get_activity(db: Prisma, activity_id: str) -> Activity:
    activity = await repo.get_activity(db, activity_id)
    if not activity:
        raise NotFoundError(f"Activity {activity_id} not found")
    return activity


async def list_activities(
    db: Prisma,
    related_to_type: Optional[str] = None,
    related_to_id: Optional[str] = None,
    lead_id: Optional[str] = None,
    deal_id: Optional[str] = None,
    skip: int = 0,
    take: int = 50,
) -> List[Activity]:
    return await repo.list_activities(
        db,
        related_to_type=related_to_type,
        related_to_id=related_to_id,
        lead_id=lead_id,
        deal_id=deal_id,
        skip=skip,
        take=take,
    )


async def update_activity(
    db: Prisma,
    activity_id: str,
    payload: ActivityUpdate,
    actor_id: str,
    ip: Optional[str] = None,
) -> Activity:
    existing = await repo.get_activity(db, activity_id)
    if not existing:
        raise NotFoundError(f"Activity {activity_id} not found")

    data: dict = payload.model_dump(exclude_none=True)
    if "type" in data:
        data["type"] = data["type"].value if hasattr(data["type"], "value") else data["type"]

    updated = await repo.update_activity(db, activity_id, data)
    await audit_service.record_audit(
        db,
        actor_id=actor_id,
        action="UPDATE",
        resource="Activity",
        record_id=activity_id,
        changes={"before": {"subject": existing.subject}, "after": data},
        ip_address=ip,
    )
    return updated  # type: ignore[return-value]


async def delete_activity(
    db: Prisma,
    activity_id: str,
    actor_id: str,
    ip: Optional[str] = None,
) -> None:
    existing = await repo.get_activity(db, activity_id)
    if not existing:
        raise NotFoundError(f"Activity {activity_id} not found")
    await repo.delete_activity(db, activity_id)
    await audit_service.record_audit(
        db,
        actor_id=actor_id,
        action="DELETE",
        resource="Activity",
        record_id=activity_id,
        ip_address=ip,
    )


# ── Task service ──────────────────────────────────────────────────────────────

async def create_task(
    db: Prisma,
    payload: TaskCreate,
    actor_id: str,
    ip: Optional[str] = None,
) -> Task:
    task = await repo.create_task(
        db,
        title=payload.title,
        description=payload.description,
        status=payload.status.value if payload.status else "TODO",
        priority=payload.priority.value if payload.priority else "MEDIUM",
        due_date=payload.dueDate,
        assignee_id=payload.assigneeId,
        related_to_type=payload.relatedToType,
        related_to_id=payload.relatedToId,
    )
    # Create reminders if provided
    if payload.reminders:
        for r in payload.reminders:
            await repo.create_reminder(
                db, task_id=task.id, remind_at=r.remindAt, message=r.message
            )

    await audit_service.record_audit(
        db,
        actor_id=actor_id,
        action="CREATE",
        resource="Task",
        record_id=task.id,
        changes={"after": {"title": task.title, "status": task.status}},
        ip_address=ip,
    )
    # Re-fetch to include reminders
    return await repo.get_task(db, task.id)  # type: ignore[return-value]


async def get_task(db: Prisma, task_id: str) -> Task:
    task = await repo.get_task(db, task_id)
    if not task:
        raise NotFoundError(f"Task {task_id} not found")
    return task


async def list_tasks(
    db: Prisma,
    status: Optional[str] = None,
    assignee_id: Optional[str] = None,
    related_to_type: Optional[str] = None,
    related_to_id: Optional[str] = None,
    skip: int = 0,
    take: int = 50,
) -> List[Task]:
    return await repo.list_tasks(
        db,
        status=status,
        assignee_id=assignee_id,
        related_to_type=related_to_type,
        related_to_id=related_to_id,
        skip=skip,
        take=take,
    )


async def update_task(
    db: Prisma,
    task_id: str,
    payload: TaskUpdate,
    actor_id: str,
    ip: Optional[str] = None,
) -> Task:
    existing = await repo.get_task(db, task_id)
    if not existing:
        raise NotFoundError(f"Task {task_id} not found")

    data: dict = payload.model_dump(exclude_none=True)
    # Handle completion
    if data.get("status") == "DONE" and not data.get("completedAt"):
        data["completedAt"] = datetime.now(timezone.utc)
    if "status" in data and hasattr(data["status"], "value"):
        data["status"] = data["status"].value
    if "priority" in data and hasattr(data["priority"], "value"):
        data["priority"] = data["priority"].value

    updated = await repo.update_task(db, task_id, data)
    await audit_service.record_audit(
        db,
        actor_id=actor_id,
        action="UPDATE",
        resource="Task",
        record_id=task_id,
        changes={"before": {"status": existing.status}, "after": data},
        ip_address=ip,
    )
    return updated  # type: ignore[return-value]


async def delete_task(
    db: Prisma,
    task_id: str,
    actor_id: str,
    ip: Optional[str] = None,
) -> None:
    existing = await repo.get_task(db, task_id)
    if not existing:
        raise NotFoundError(f"Task {task_id} not found")
    await repo.soft_delete_task(db, task_id)
    await audit_service.record_audit(
        db,
        actor_id=actor_id,
        action="DELETE",
        resource="Task",
        record_id=task_id,
        ip_address=ip,
    )


# ── Calendar feed (ACTV-5) ───────────────────────────────────────────────────

async def get_calendar_feed(
    db: Prisma,
    start: datetime,
    end: datetime,
) -> List[CalendarEventOut]:
    activities = await repo.list_activities_in_range(db, start, end)
    tasks = await repo.list_tasks_in_range(db, start, end)

    events: List[CalendarEventOut] = []
    for a in activities:
        events.append(CalendarEventOut(
            id=a.id,
            kind="activity",
            title=a.subject,
            start=a.occurredAt,
            end=None,
            type=a.type if isinstance(a.type, str) else a.type.value,
            status=None,
            priority=None,
        ))
    for t in tasks:
        events.append(CalendarEventOut(
            id=t.id,
            kind="task",
            title=t.title,
            start=t.dueDate or t.createdAt,
            end=None,
            type=None,
            status=t.status if isinstance(t.status, str) else t.status.value,
            priority=t.priority if isinstance(t.priority, str) else t.priority.value,
        ))
    events.sort(key=lambda e: e.start)
    return events


# ── Overdue alerts (ACTV-6) ───────────────────────────────────────────────────

async def get_overdue_summary(db: Prisma, now: Optional[datetime] = None) -> OverdueSummary:
    if now is None:
        now = datetime.now(timezone.utc)
    tasks = await repo.list_overdue_tasks(db, now)
    return OverdueSummary(overdue_count=len(tasks), tasks=tasks)  # type: ignore[arg-type]
