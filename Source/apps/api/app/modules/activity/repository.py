"""Activity module — data access layer (ACTV-1, ACTV-3, ACTV-4)."""
from __future__ import annotations
from datetime import datetime, timezone
from typing import Optional, List
from prisma import Prisma
from prisma.models import Activity, Task, Reminder


# ── Activity CRUD ─────────────────────────────────────────────────────────────

async def create_activity(
    db: Prisma,
    *,
    type: str,
    subject: str,
    body: Optional[str],
    occurred_at: Optional[datetime],
    duration_mins: Optional[int],
    related_to_type: Optional[str],
    related_to_id: Optional[str],
    created_by_id: Optional[str],
    lead_id: Optional[str],
    deal_id: Optional[str],
) -> Activity:
    data: dict = {
        "type": type,
        "subject": subject,
    }
    if body is not None:
        data["body"] = body
    if occurred_at is not None:
        data["occurredAt"] = occurred_at
    if duration_mins is not None:
        data["durationMins"] = duration_mins
    if related_to_type is not None:
        data["relatedToType"] = related_to_type
    if related_to_id is not None:
        data["relatedToId"] = related_to_id
    if created_by_id is not None:
        data["createdById"] = created_by_id
    if lead_id is not None:
        data["leadId"] = lead_id
    if deal_id is not None:
        data["dealId"] = deal_id

    return await db.activity.create(data=data)


async def get_activity(db: Prisma, activity_id: str) -> Optional[Activity]:
    return await db.activity.find_unique(where={"id": activity_id})


async def list_activities(
    db: Prisma,
    *,
    related_to_type: Optional[str] = None,
    related_to_id: Optional[str] = None,
    lead_id: Optional[str] = None,
    deal_id: Optional[str] = None,
    skip: int = 0,
    take: int = 50,
) -> List[Activity]:
    where: dict = {}
    if related_to_type and related_to_id:
        where["relatedToType"] = related_to_type
        where["relatedToId"] = related_to_id
    if lead_id:
        where["leadId"] = lead_id
    if deal_id:
        where["dealId"] = deal_id
    return await db.activity.find_many(
        where=where,
        order={"occurredAt": "desc"},
        skip=skip,
        take=take,
    )


async def update_activity(db: Prisma, activity_id: str, data: dict) -> Optional[Activity]:
    return await db.activity.update(where={"id": activity_id}, data=data)


async def delete_activity(db: Prisma, activity_id: str) -> Optional[Activity]:
    return await db.activity.delete(where={"id": activity_id})


# ── Task CRUD ─────────────────────────────────────────────────────────────────

async def create_task(
    db: Prisma,
    *,
    title: str,
    description: Optional[str],
    status: str,
    priority: str,
    due_date: Optional[datetime],
    assignee_id: Optional[str],
    related_to_type: Optional[str],
    related_to_id: Optional[str],
) -> Task:
    data: dict = {
        "title": title,
        "status": status,
        "priority": priority,
    }
    if description is not None:
        data["description"] = description
    if due_date is not None:
        data["dueDate"] = due_date
    if assignee_id is not None:
        data["assigneeId"] = assignee_id
    if related_to_type is not None:
        data["relatedToType"] = related_to_type
    if related_to_id is not None:
        data["relatedToId"] = related_to_id

    return await db.task.create(data=data, include={"reminders": True})


async def get_task(db: Prisma, task_id: str) -> Optional[Task]:
    return await db.task.find_first(
        where={"id": task_id, "deletedAt": None},
        include={"reminders": True},
    )


async def list_tasks(
    db: Prisma,
    *,
    status: Optional[str] = None,
    assignee_id: Optional[str] = None,
    related_to_type: Optional[str] = None,
    related_to_id: Optional[str] = None,
    skip: int = 0,
    take: int = 50,
) -> List[Task]:
    where: dict = {"deletedAt": None}
    if status:
        where["status"] = status
    if assignee_id:
        where["assigneeId"] = assignee_id
    if related_to_type and related_to_id:
        where["relatedToType"] = related_to_type
        where["relatedToId"] = related_to_id
    return await db.task.find_many(
        where=where,
        include={"reminders": True},
        order={"dueDate": "asc"},
        skip=skip,
        take=take,
    )


async def update_task(db: Prisma, task_id: str, data: dict) -> Optional[Task]:
    return await db.task.update(
        where={"id": task_id},
        data=data,
        include={"reminders": True},
    )


async def soft_delete_task(db: Prisma, task_id: str) -> Optional[Task]:
    return await db.task.update(
        where={"id": task_id},
        data={"deletedAt": datetime.now(timezone.utc)},
    )


async def list_overdue_tasks(db: Prisma, now: datetime) -> List[Task]:
    return await db.task.find_many(
        where={
            "deletedAt": None,
            "status": {"not": "DONE"},  # type: ignore[dict-item]
            "dueDate": {"lt": now},
        },
        include={"reminders": True},
        order={"dueDate": "asc"},
    )


# ── Reminder CRUD ─────────────────────────────────────────────────────────────

async def create_reminder(
    db: Prisma,
    *,
    task_id: str,
    remind_at: datetime,
    message: Optional[str],
) -> Reminder:
    return await db.reminder.create(data={
        "taskId": task_id,
        "remindAt": remind_at,
        "message": message,
    })


async def list_due_reminders(db: Prisma, now: datetime) -> List[Reminder]:
    return await db.reminder.find_many(
        where={"sent": False, "remindAt": {"lte": now}},
    )


async def mark_reminder_sent(db: Prisma, reminder_id: str) -> Reminder:
    return await db.reminder.update(
        where={"id": reminder_id},
        data={"sent": True},
    )


# ── Calendar aggregation ──────────────────────────────────────────────────────

async def list_activities_in_range(
    db: Prisma, start: datetime, end: datetime
) -> List[Activity]:
    return await db.activity.find_many(
        where={"occurredAt": {"gte": start, "lte": end}},
        order={"occurredAt": "asc"},
    )


async def list_tasks_in_range(
    db: Prisma, start: datetime, end: datetime
) -> List[Task]:
    return await db.task.find_many(
        where={
            "deletedAt": None,
            "dueDate": {"gte": start, "lte": end},
        },
        include={"reminders": True},
        order={"dueDate": "asc"},
    )
