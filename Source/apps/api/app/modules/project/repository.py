"""Project module — data access layer (PROJ-1, PROJ-3, PROJ-4, PROJ-5, PROJ-8)."""
from __future__ import annotations
from datetime import datetime, timezone
from typing import Optional, List
from prisma import Prisma
from prisma.models import Project, Phase, Milestone, ProjectTask, Document


# ── Project CRUD ──────────────────────────────────────────────────────────────

async def create_project(
    db: Prisma,
    *,
    name: str,
    description: Optional[str] = None,
    status: str = "PLANNING",
    start_date: Optional[datetime] = None,
    end_date: Optional[datetime] = None,
    budget=None,
    account_id: Optional[str] = None,
    deal_id: Optional[str] = None,
) -> Project:
    data: dict = {"name": name, "status": status}
    if description is not None:
        data["description"] = description
    if start_date is not None:
        data["startDate"] = start_date
    if end_date is not None:
        data["endDate"] = end_date
    if budget is not None:
        data["budget"] = budget
    if account_id is not None:
        data["accountId"] = account_id
    if deal_id is not None:
        data["dealId"] = deal_id
    return await db.project.create(data=data, include=_project_include())


async def get_project(db: Prisma, project_id: str) -> Optional[Project]:
    return await db.project.find_unique(
        where={"id": project_id},
        include=_project_include(),
    )


async def list_projects(
    db: Prisma,
    status: Optional[str] = None,
    account_id: Optional[str] = None,
    skip: int = 0,
    take: int = 50,
) -> List[Project]:
    where: dict = {"deletedAt": None}
    if status:
        where["status"] = status
    if account_id:
        where["accountId"] = account_id
    return await db.project.find_many(
        where=where,
        skip=skip,
        take=take,
        order={"createdAt": "desc"},
        include=_project_include(),
    )


async def update_project(db: Prisma, project_id: str, data: dict) -> Project:
    return await db.project.update(
        where={"id": project_id},
        data=data,
        include=_project_include(),
    )


async def soft_delete_project(db: Prisma, project_id: str) -> Project:
    return await db.project.update(
        where={"id": project_id},
        data={"deletedAt": datetime.now(timezone.utc)},
    )


def _project_include() -> dict:
    return {
        "phases": True,
        "milestones": True,
        "tasks": True,
        "documents": True,
    }


# ── Phase CRUD ────────────────────────────────────────────────────────────────

async def create_phase(
    db: Prisma,
    *,
    project_id: str,
    name: str,
    order: int,
    start_date: Optional[datetime] = None,
    end_date: Optional[datetime] = None,
    status: str = "PENDING",
) -> Phase:
    data: dict = {"projectId": project_id, "name": name, "order": order, "status": status}
    if start_date is not None:
        data["startDate"] = start_date
    if end_date is not None:
        data["endDate"] = end_date
    return await db.phase.create(data=data)


async def get_phase(db: Prisma, phase_id: str) -> Optional[Phase]:
    return await db.phase.find_unique(where={"id": phase_id})


async def list_phases(db: Prisma, project_id: str) -> List[Phase]:
    return await db.phase.find_many(
        where={"projectId": project_id},
        order={"order": "asc"},
    )


async def update_phase(db: Prisma, phase_id: str, data: dict) -> Phase:
    return await db.phase.update(where={"id": phase_id}, data=data)


async def delete_phase(db: Prisma, phase_id: str) -> Phase:
    return await db.phase.delete(where={"id": phase_id})


# ── Milestone CRUD ────────────────────────────────────────────────────────────

async def create_milestone(
    db: Prisma,
    *,
    project_id: str,
    name: str,
    due_date: Optional[datetime] = None,
    status: str = "PENDING",
    order: int = 0,
    phase_id: Optional[str] = None,
) -> Milestone:
    data: dict = {"projectId": project_id, "name": name, "status": status, "order": order}
    if due_date is not None:
        data["dueDate"] = due_date
    if phase_id is not None:
        data["phaseId"] = phase_id
    return await db.milestone.create(data=data)


async def get_milestone(db: Prisma, milestone_id: str) -> Optional[Milestone]:
    return await db.milestone.find_unique(where={"id": milestone_id})


async def list_milestones(db: Prisma, project_id: str) -> List[Milestone]:
    return await db.milestone.find_many(
        where={"projectId": project_id},
        order={"order": "asc"},
    )


async def update_milestone(db: Prisma, milestone_id: str, data: dict) -> Milestone:
    return await db.milestone.update(where={"id": milestone_id}, data=data)


async def delete_milestone(db: Prisma, milestone_id: str) -> Milestone:
    return await db.milestone.delete(where={"id": milestone_id})


# ── ProjectTask CRUD ──────────────────────────────────────────────────────────

async def create_task(
    db: Prisma,
    *,
    project_id: str,
    title: str,
    description: Optional[str] = None,
    status: str = "TODO",
    priority: str = "MEDIUM",
    effort_hours=None,
    due_date: Optional[datetime] = None,
    assignee_id: Optional[str] = None,
    jira_issue_key: Optional[str] = None,
) -> ProjectTask:
    data: dict = {
        "projectId": project_id,
        "title": title,
        "status": status,
        "priority": priority,
    }
    if description is not None:
        data["description"] = description
    if effort_hours is not None:
        data["effortHours"] = effort_hours
    if due_date is not None:
        data["dueDate"] = due_date
    if assignee_id is not None:
        data["assigneeId"] = assignee_id
    if jira_issue_key is not None:
        data["jiraIssueKey"] = jira_issue_key
    return await db.projecttask.create(data=data)


async def get_task(db: Prisma, task_id: str) -> Optional[ProjectTask]:
    return await db.projecttask.find_unique(where={"id": task_id})


async def list_tasks(
    db: Prisma,
    project_id: str,
    status: Optional[str] = None,
    assignee_id: Optional[str] = None,
) -> List[ProjectTask]:
    where: dict = {"projectId": project_id}
    if status:
        where["status"] = status
    if assignee_id:
        where["assigneeId"] = assignee_id
    return await db.projecttask.find_many(
        where=where,
        order={"createdAt": "asc"},
    )


async def update_task(db: Prisma, task_id: str, data: dict) -> ProjectTask:
    return await db.projecttask.update(where={"id": task_id}, data=data)


async def delete_task(db: Prisma, task_id: str) -> ProjectTask:
    return await db.projecttask.delete(where={"id": task_id})


async def count_tasks(db: Prisma, project_id: str) -> dict:
    """Return total and completed task counts for rollup."""
    total = await db.projecttask.count(where={"projectId": project_id})
    completed = await db.projecttask.count(where={"projectId": project_id, "status": "DONE"})
    return {"total": total, "completed": completed}


# ── Document CRUD ─────────────────────────────────────────────────────────────

async def create_document(
    db: Prisma,
    *,
    project_id: str,
    name: str,
    file_url: str,
    mime_type: Optional[str] = None,
    size_bytes: Optional[int] = None,
) -> Document:
    data: dict = {"projectId": project_id, "name": name, "fileUrl": file_url}
    if mime_type is not None:
        data["mimeType"] = mime_type
    if size_bytes is not None:
        data["sizeBytes"] = size_bytes
    return await db.document.create(data=data)


async def get_document(db: Prisma, doc_id: str) -> Optional[Document]:
    return await db.document.find_unique(where={"id": doc_id})


async def list_documents(db: Prisma, project_id: str) -> List[Document]:
    return await db.document.find_many(
        where={"projectId": project_id},
        order={"createdAt": "desc"},
    )


async def delete_document(db: Prisma, doc_id: str) -> Document:
    return await db.document.delete(where={"id": doc_id})
