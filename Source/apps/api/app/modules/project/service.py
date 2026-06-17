"""Project module — service layer (PROJ-3 through PROJ-9)."""
from __future__ import annotations
from datetime import datetime, timezone
from decimal import Decimal
from typing import Optional, List
import io

from prisma import Prisma
from prisma.models import Project, Phase, Milestone, ProjectTask, Document

from app.core.errors import NotFoundError, DomainError
from app.modules.auth.audit import audit_service
from . import repository as repo
from .schemas import (
    ProjectCreate, ProjectUpdate,
    PhaseCreate, PhaseUpdate,
    MilestoneCreate, MilestoneUpdate,
    ProjectTaskCreate, ProjectTaskUpdate,
    DocumentCreate,
    StatusReportOut, PhaseOut, MilestoneOut,
)

# Valid status transitions (PROJ-6)
_VALID_TRANSITIONS: dict[str, set[str]] = {
    "PLANNING":  {"ACTIVE", "CANCELLED"},
    "ACTIVE":    {"ON_HOLD", "COMPLETED", "DELAYED", "CANCELLED"},
    "ON_HOLD":   {"ACTIVE", "CANCELLED"},
    "DELAYED":   {"ACTIVE", "COMPLETED", "CANCELLED"},
    "COMPLETED": set(),
    "CANCELLED": set(),
}


# ── Project ───────────────────────────────────────────────────────────────────

async def create_project(
    db: Prisma,
    payload: ProjectCreate,
    actor_id: str,
    ip: Optional[str] = None,
) -> Project:
    project = await repo.create_project(
        db,
        name=payload.name,
        description=payload.description,
        status=payload.status.value if payload.status else "PLANNING",
        start_date=payload.startDate,
        end_date=payload.endDate,
        budget=payload.budget,
        account_id=payload.accountId,
        deal_id=payload.dealId,
    )
    await audit_service.record_audit(
        db,
        actor_id=actor_id,
        action="CREATE",
        resource="Project",
        record_id=project.id,
        changes={"after": {"name": project.name, "status": project.status}},
        ip_address=ip,
    )
    return project


async def get_project(db: Prisma, project_id: str) -> Project:
    project = await repo.get_project(db, project_id)
    if not project:
        raise NotFoundError(f"Project {project_id} not found")
    return project


async def list_projects(
    db: Prisma,
    status: Optional[str] = None,
    account_id: Optional[str] = None,
    skip: int = 0,
    take: int = 50,
) -> List[Project]:
    return await repo.list_projects(db, status=status, account_id=account_id, skip=skip, take=take)


async def update_project(
    db: Prisma,
    project_id: str,
    payload: ProjectUpdate,
    actor_id: str,
    ip: Optional[str] = None,
) -> Project:
    existing = await repo.get_project(db, project_id)
    if not existing:
        raise NotFoundError(f"Project {project_id} not found")

    data: dict = {}
    if payload.name is not None:
        data["name"] = payload.name
    if payload.description is not None:
        data["description"] = payload.description
    if payload.status is not None:
        new_status = payload.status.value
        allowed = _VALID_TRANSITIONS.get(existing.status, set())
        if new_status != existing.status and new_status not in allowed:
            raise DomainError(
                f"Cannot transition project from {existing.status} to {new_status}"
            )
        data["status"] = new_status
    if payload.startDate is not None:
        data["startDate"] = payload.startDate
    if payload.endDate is not None:
        data["endDate"] = payload.endDate
    if payload.budget is not None:
        data["budget"] = payload.budget
    if payload.budgetSpent is not None:
        data["budgetSpent"] = payload.budgetSpent
    if payload.healthScore is not None:
        data["healthScore"] = payload.healthScore
    if payload.accountId is not None:
        data["accountId"] = payload.accountId
    if payload.dealId is not None:
        data["dealId"] = payload.dealId

    project = await repo.update_project(db, project_id, data)
    await audit_service.record_audit(
        db,
        actor_id=actor_id,
        action="UPDATE",
        resource="Project",
        record_id=project.id,
        changes={"after": data},
        ip_address=ip,
    )
    return project


async def delete_project(
    db: Prisma,
    project_id: str,
    actor_id: str,
    ip: Optional[str] = None,
) -> None:
    existing = await repo.get_project(db, project_id)
    if not existing:
        raise NotFoundError(f"Project {project_id} not found")
    await repo.soft_delete_project(db, project_id)
    await audit_service.record_audit(
        db,
        actor_id=actor_id,
        action="DELETE",
        resource="Project",
        record_id=project_id,
        changes={},
        ip_address=ip,
    )


# ── Status rollup (PROJ-5) ────────────────────────────────────────────────────

async def compute_status_rollup(db: Prisma, project_id: str) -> dict:
    """Compute task completion stats for a project."""
    counts = await repo.count_tasks(db, project_id)
    total = counts["total"]
    completed = counts["completed"]
    pct = round((completed / total) * 100) if total > 0 else 0
    return {"total": total, "completed": completed, "completionPct": pct}


# ── Phase ─────────────────────────────────────────────────────────────────────

async def create_phase(
    db: Prisma,
    project_id: str,
    payload: PhaseCreate,
    actor_id: str,
    ip: Optional[str] = None,
) -> Phase:
    await _assert_project_exists(db, project_id)
    phase = await repo.create_phase(
        db,
        project_id=project_id,
        name=payload.name,
        order=payload.order,
        start_date=payload.startDate,
        end_date=payload.endDate,
        status=payload.status.value if payload.status else "PENDING",
    )
    await audit_service.record_audit(
        db,
        actor_id=actor_id,
        action="CREATE",
        resource="Phase",
        record_id=phase.id,
        changes={"after": {"projectId": project_id, "name": phase.name}},
        ip_address=ip,
    )
    return phase


async def list_phases(db: Prisma, project_id: str) -> List[Phase]:
    await _assert_project_exists(db, project_id)
    return await repo.list_phases(db, project_id)


async def update_phase(
    db: Prisma,
    phase_id: str,
    payload: PhaseUpdate,
    actor_id: str,
    ip: Optional[str] = None,
) -> Phase:
    existing = await repo.get_phase(db, phase_id)
    if not existing:
        raise NotFoundError(f"Phase {phase_id} not found")
    data: dict = {}
    if payload.name is not None:
        data["name"] = payload.name
    if payload.order is not None:
        data["order"] = payload.order
    if payload.startDate is not None:
        data["startDate"] = payload.startDate
    if payload.endDate is not None:
        data["endDate"] = payload.endDate
    if payload.status is not None:
        data["status"] = payload.status.value
    phase = await repo.update_phase(db, phase_id, data)
    await audit_service.record_audit(
        db,
        actor_id=actor_id,
        action="UPDATE",
        resource="Phase",
        record_id=phase_id,
        changes={"after": data},
        ip_address=ip,
    )
    return phase


async def delete_phase(
    db: Prisma,
    phase_id: str,
    actor_id: str,
    ip: Optional[str] = None,
) -> None:
    existing = await repo.get_phase(db, phase_id)
    if not existing:
        raise NotFoundError(f"Phase {phase_id} not found")
    await repo.delete_phase(db, phase_id)
    await audit_service.record_audit(
        db,
        actor_id=actor_id,
        action="DELETE",
        resource="Phase",
        record_id=phase_id,
        changes={},
        ip_address=ip,
    )


# ── Milestone ─────────────────────────────────────────────────────────────────

async def create_milestone(
    db: Prisma,
    project_id: str,
    payload: MilestoneCreate,
    actor_id: str,
    ip: Optional[str] = None,
) -> Milestone:
    await _assert_project_exists(db, project_id)
    milestone = await repo.create_milestone(
        db,
        project_id=project_id,
        name=payload.name,
        due_date=payload.dueDate,
        status=payload.status.value if payload.status else "PENDING",
        order=payload.order or 0,
        phase_id=payload.phaseId,
    )
    await audit_service.record_audit(
        db,
        actor_id=actor_id,
        action="CREATE",
        resource="Milestone",
        record_id=milestone.id,
        changes={"after": {"projectId": project_id, "name": milestone.name}},
        ip_address=ip,
    )
    return milestone


async def list_milestones(db: Prisma, project_id: str) -> List[Milestone]:
    await _assert_project_exists(db, project_id)
    return await repo.list_milestones(db, project_id)


async def update_milestone(
    db: Prisma,
    milestone_id: str,
    payload: MilestoneUpdate,
    actor_id: str,
    ip: Optional[str] = None,
) -> Milestone:
    existing = await repo.get_milestone(db, milestone_id)
    if not existing:
        raise NotFoundError(f"Milestone {milestone_id} not found")
    data: dict = {}
    if payload.name is not None:
        data["name"] = payload.name
    if payload.dueDate is not None:
        data["dueDate"] = payload.dueDate
    if payload.completedAt is not None:
        data["completedAt"] = payload.completedAt
    if payload.status is not None:
        data["status"] = payload.status.value
        if payload.status.value == "COMPLETED" and not existing.completedAt:
            data["completedAt"] = datetime.now(timezone.utc)
    if payload.order is not None:
        data["order"] = payload.order
    if payload.phaseId is not None:
        data["phaseId"] = payload.phaseId
    milestone = await repo.update_milestone(db, milestone_id, data)
    await audit_service.record_audit(
        db,
        actor_id=actor_id,
        action="UPDATE",
        resource="Milestone",
        record_id=milestone_id,
        changes={"after": data},
        ip_address=ip,
    )
    return milestone


async def delete_milestone(
    db: Prisma,
    milestone_id: str,
    actor_id: str,
    ip: Optional[str] = None,
) -> None:
    existing = await repo.get_milestone(db, milestone_id)
    if not existing:
        raise NotFoundError(f"Milestone {milestone_id} not found")
    await repo.delete_milestone(db, milestone_id)
    await audit_service.record_audit(
        db,
        actor_id=actor_id,
        action="DELETE",
        resource="Milestone",
        record_id=milestone_id,
        changes={},
        ip_address=ip,
    )


# ── ProjectTask ───────────────────────────────────────────────────────────────

async def create_task(
    db: Prisma,
    project_id: str,
    payload: ProjectTaskCreate,
    actor_id: str,
    ip: Optional[str] = None,
) -> ProjectTask:
    await _assert_project_exists(db, project_id)
    task = await repo.create_task(
        db,
        project_id=project_id,
        title=payload.title,
        description=payload.description,
        status=payload.status.value if payload.status else "TODO",
        priority=payload.priority.value if payload.priority else "MEDIUM",
        effort_hours=payload.effortHours,
        due_date=payload.dueDate,
        assignee_id=payload.assigneeId,
        jira_issue_key=payload.jiraIssueKey,
    )
    await audit_service.record_audit(
        db,
        actor_id=actor_id,
        action="CREATE",
        resource="ProjectTask",
        record_id=task.id,
        changes={"after": {"projectId": project_id, "title": task.title}},
        ip_address=ip,
    )
    return task


async def list_tasks(
    db: Prisma,
    project_id: str,
    status: Optional[str] = None,
    assignee_id: Optional[str] = None,
) -> List[ProjectTask]:
    await _assert_project_exists(db, project_id)
    return await repo.list_tasks(db, project_id, status=status, assignee_id=assignee_id)


async def update_task(
    db: Prisma,
    task_id: str,
    payload: ProjectTaskUpdate,
    actor_id: str,
    ip: Optional[str] = None,
) -> ProjectTask:
    existing = await repo.get_task(db, task_id)
    if not existing:
        raise NotFoundError(f"ProjectTask {task_id} not found")
    data: dict = {}
    if payload.title is not None:
        data["title"] = payload.title
    if payload.description is not None:
        data["description"] = payload.description
    if payload.status is not None:
        data["status"] = payload.status.value
        if payload.status.value == "DONE" and not existing.completedAt:
            data["completedAt"] = datetime.now(timezone.utc)
    if payload.priority is not None:
        data["priority"] = payload.priority.value
    if payload.effortHours is not None:
        data["effortHours"] = payload.effortHours
    if payload.dueDate is not None:
        data["dueDate"] = payload.dueDate
    if payload.completedAt is not None:
        data["completedAt"] = payload.completedAt
    if payload.assigneeId is not None:
        data["assigneeId"] = payload.assigneeId
    if payload.jiraIssueKey is not None:
        data["jiraIssueKey"] = payload.jiraIssueKey
    if payload.jiraIssueId is not None:
        data["jiraIssueId"] = payload.jiraIssueId
    task = await repo.update_task(db, task_id, data)
    await audit_service.record_audit(
        db,
        actor_id=actor_id,
        action="UPDATE",
        resource="ProjectTask",
        record_id=task_id,
        changes={"after": data},
        ip_address=ip,
    )
    return task


async def delete_task(
    db: Prisma,
    task_id: str,
    actor_id: str,
    ip: Optional[str] = None,
) -> None:
    existing = await repo.get_task(db, task_id)
    if not existing:
        raise NotFoundError(f"ProjectTask {task_id} not found")
    await repo.delete_task(db, task_id)
    await audit_service.record_audit(
        db,
        actor_id=actor_id,
        action="DELETE",
        resource="ProjectTask",
        record_id=task_id,
        changes={},
        ip_address=ip,
    )


# ── Document ──────────────────────────────────────────────────────────────────

async def attach_document(
    db: Prisma,
    project_id: str,
    payload: DocumentCreate,
    actor_id: str,
    ip: Optional[str] = None,
) -> Document:
    await _assert_project_exists(db, project_id)
    doc = await repo.create_document(
        db,
        project_id=project_id,
        name=payload.name,
        file_url=payload.fileUrl,
        mime_type=payload.mimeType,
        size_bytes=payload.sizeBytes,
    )
    await audit_service.record_audit(
        db,
        actor_id=actor_id,
        action="CREATE",
        resource="Document",
        record_id=doc.id,
        changes={"after": {"projectId": project_id, "name": doc.name}},
        ip_address=ip,
    )
    return doc


async def list_documents(db: Prisma, project_id: str) -> List[Document]:
    await _assert_project_exists(db, project_id)
    return await repo.list_documents(db, project_id)


async def delete_document(
    db: Prisma,
    doc_id: str,
    actor_id: str,
    ip: Optional[str] = None,
) -> None:
    existing = await repo.get_document(db, doc_id)
    if not existing:
        raise NotFoundError(f"Document {doc_id} not found")
    await repo.delete_document(db, doc_id)
    await audit_service.record_audit(
        db,
        actor_id=actor_id,
        action="DELETE",
        resource="Document",
        record_id=doc_id,
        changes={},
        ip_address=ip,
    )


# ── Status Report (PROJ-9) ────────────────────────────────────────────────────

async def generate_status_report(db: Prisma, project_id: str) -> StatusReportOut:
    """Assemble status report data for a project."""
    project = await repo.get_project(db, project_id)
    if not project:
        raise NotFoundError(f"Project {project_id} not found")

    milestones = await repo.list_milestones(db, project_id)
    total_milestones = len(milestones)
    completed_milestones = sum(1 for m in milestones if m.status == "COMPLETED")

    counts = await repo.count_tasks(db, project_id)
    phases = await repo.list_phases(db, project_id)

    return StatusReportOut(
        projectId=project.id,
        projectName=project.name,
        status=project.status,
        healthScore=project.healthScore,
        startDate=project.startDate,
        endDate=project.endDate,
        budget=project.budget,
        budgetSpent=project.budgetSpent,
        totalMilestones=total_milestones,
        completedMilestones=completed_milestones,
        totalTasks=counts["total"],
        completedTasks=counts["completed"],
        phases=[PhaseOut.model_validate(p) for p in phases],
        milestones=[MilestoneOut.model_validate(m) for m in milestones],
        generatedAt=datetime.now(timezone.utc),
    )


def generate_pdf_bytes(report: StatusReportOut) -> bytes:
    """Generate a simple PDF representation of the status report.
    Uses plain text via reportlab if available, otherwise returns a text/HTML placeholder.
    """
    try:
        from reportlab.lib.pagesizes import A4
        from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle
        from reportlab.lib.styles import getSampleStyleSheet
        from reportlab.lib import colors

        buf = io.BytesIO()
        doc = SimpleDocTemplate(buf, pagesize=A4)
        styles = getSampleStyleSheet()
        elements = []

        elements.append(Paragraph(f"Project Status Report: {report.projectName}", styles["Title"]))
        elements.append(Spacer(1, 12))
        elements.append(Paragraph(f"Status: {report.status} | Health Score: {report.healthScore}/100", styles["Normal"]))
        elements.append(Paragraph(f"Generated: {report.generatedAt.strftime('%Y-%m-%d %H:%M UTC')}", styles["Normal"]))
        elements.append(Spacer(1, 12))

        # Milestones table
        data = [["Milestone", "Due Date", "Status"]]
        for m in report.milestones:
            due = m.dueDate.strftime("%Y-%m-%d") if m.dueDate else "—"
            data.append([m.name, due, m.status])

        if len(data) > 1:
            t = Table(data, colWidths=[220, 100, 100])
            t.setStyle(TableStyle([
                ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#507d2a")),
                ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
                ("GRID", (0, 0), (-1, -1), 0.5, colors.grey),
            ]))
            elements.append(t)

        elements.append(Spacer(1, 12))
        elements.append(Paragraph(
            f"Tasks: {report.completedTasks}/{report.totalTasks} completed",
            styles["Normal"],
        ))

        doc.build(elements)
        return buf.getvalue()
    except ImportError:
        # Fallback: plain text PDF-like content
        content = (
            f"Project Status Report\n"
            f"Project: {report.projectName}\n"
            f"Status: {report.status}\n"
            f"Health Score: {report.healthScore}/100\n"
            f"Tasks: {report.completedTasks}/{report.totalTasks}\n"
            f"Milestones: {report.completedMilestones}/{report.totalMilestones}\n"
            f"Generated: {report.generatedAt.isoformat()}\n"
        )
        return content.encode("utf-8")


# ── Jira Sync (PROJ-7) ────────────────────────────────────────────────────────

async def push_task_to_jira(
    db: Prisma,
    task_id: str,
    jira_project_key: str,
    actor_id: str,
    ip: Optional[str] = None,
) -> dict:
    """Push a ProjectTask to Jira. Returns the Jira issue payload (mock-ready)."""
    task = await repo.get_task(db, task_id)
    if not task:
        raise NotFoundError(f"ProjectTask {task_id} not found")

    # Build Jira issue payload
    payload = {
        "fields": {
            "project": {"key": jira_project_key},
            "summary": task.title,
            "description": task.description or "",
            "issuetype": {"name": "Task"},
            "priority": {"name": _map_priority_to_jira(task.priority)},
        }
    }
    return payload


def _map_priority_to_jira(priority: str) -> str:
    mapping = {"LOW": "Low", "MEDIUM": "Medium", "HIGH": "High", "URGENT": "Highest"}
    return mapping.get(priority, "Medium")


async def apply_jira_webhook(
    db: Prisma,
    task_id: str,
    jira_event: dict,
    actor_id: str,
    ip: Optional[str] = None,
) -> ProjectTask:
    """Apply an inbound Jira webhook event to update the ProjectTask."""
    task = await repo.get_task(db, task_id)
    if not task:
        raise NotFoundError(f"ProjectTask {task_id} not found")

    fields = jira_event.get("issue", {}).get("fields", {})
    data: dict = {}

    jira_status = fields.get("status", {}).get("name", "")
    if jira_status:
        crm_status = _map_jira_status_to_crm(jira_status)
        if crm_status and crm_status != task.status:
            data["status"] = crm_status

    jira_key = jira_event.get("issue", {}).get("key")
    if jira_key:
        data["jiraIssueKey"] = jira_key

    if data:
        task = await repo.update_task(db, task_id, data)
        await audit_service.record_audit(
            db,
            actor_id=actor_id,
            action="UPDATE",
            resource="ProjectTask",
            record_id=task_id,
            changes={"after": data, "source": "jira_webhook"},
            ip_address=ip,
        )
    return task


def _map_jira_status_to_crm(jira_status: str) -> Optional[str]:
    mapping = {
        "To Do": "TODO",
        "In Progress": "IN_PROGRESS",
        "Done": "DONE",
        "Cancelled": "CANCELLED",
    }
    return mapping.get(jira_status)


# ── Helpers ───────────────────────────────────────────────────────────────────

async def _assert_project_exists(db: Prisma, project_id: str) -> None:
    p = await db.project.find_unique(where={"id": project_id})
    if not p:
        raise NotFoundError(f"Project {project_id} not found")
