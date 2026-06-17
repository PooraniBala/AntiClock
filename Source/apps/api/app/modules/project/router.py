"""Project module — FastAPI router (PROJ-3 through PROJ-9)."""
from __future__ import annotations
from typing import Optional

from fastapi import APIRouter, Depends, Query, Request, Response
from prisma.models import User

from app.db.client import get_db
from app.modules.auth.dependencies import require_auth
from .schemas import (
    ProjectCreate, ProjectUpdate, ProjectOut, ProjectWithDetailsOut,
    PhaseCreate, PhaseUpdate, PhaseOut,
    MilestoneCreate, MilestoneUpdate, MilestoneOut,
    ProjectTaskCreate, ProjectTaskUpdate, ProjectTaskOut,
    DocumentCreate, DocumentOut,
    StatusReportOut,
)
from . import service

router = APIRouter(prefix="/api/v1/projects", tags=["Projects"])


def _envelope(data, meta: Optional[dict] = None) -> dict:
    return {"data": data, "error": None, "meta": meta or {}}


# ── Project CRUD ──────────────────────────────────────────────────────────────

@router.post("", status_code=201)
async def create_project(
    payload: ProjectCreate,
    request: Request,
    current_user: User = Depends(require_auth),
) -> dict:
    db = get_db()
    project = await service.create_project(
        db, payload,
        actor_id=current_user.id,
        ip=request.client.host if request.client else None,
    )
    return _envelope(ProjectOut.model_validate(project).model_dump(), {"created": True})


@router.get("", response_model=dict)
async def list_projects(
    status: Optional[str] = Query(None),
    account_id: Optional[str] = Query(None),
    skip: int = Query(0, ge=0),
    take: int = Query(50, ge=1, le=200),
    current_user: User = Depends(require_auth),
) -> dict:
    db = get_db()
    projects = await service.list_projects(
        db, status=status, account_id=account_id, skip=skip, take=take
    )
    return _envelope(
        [ProjectOut.model_validate(p).model_dump() for p in projects],
        {"total": len(projects), "skip": skip, "take": take},
    )


@router.get("/{project_id}", response_model=dict)
async def get_project(
    project_id: str,
    current_user: User = Depends(require_auth),
) -> dict:
    db = get_db()
    project = await service.get_project(db, project_id)
    return _envelope(ProjectWithDetailsOut.model_validate(project).model_dump())


@router.patch("/{project_id}", response_model=dict)
async def update_project(
    project_id: str,
    payload: ProjectUpdate,
    request: Request,
    current_user: User = Depends(require_auth),
) -> dict:
    db = get_db()
    project = await service.update_project(
        db, project_id, payload,
        actor_id=current_user.id,
        ip=request.client.host if request.client else None,
    )
    return _envelope(ProjectWithDetailsOut.model_validate(project).model_dump())


@router.delete("/{project_id}", status_code=204)
async def delete_project(
    project_id: str,
    request: Request,
    current_user: User = Depends(require_auth),
) -> None:
    db = get_db()
    await service.delete_project(
        db, project_id,
        actor_id=current_user.id,
        ip=request.client.host if request.client else None,
    )


# ── Status rollup ─────────────────────────────────────────────────────────────

@router.get("/{project_id}/status-rollup", response_model=dict)
async def get_status_rollup(
    project_id: str,
    current_user: User = Depends(require_auth),
) -> dict:
    db = get_db()
    rollup = await service.compute_status_rollup(db, project_id)
    return _envelope(rollup)


# ── Status Report (PROJ-9) ────────────────────────────────────────────────────

@router.get("/{project_id}/report", response_model=dict)
async def get_status_report(
    project_id: str,
    current_user: User = Depends(require_auth),
) -> dict:
    db = get_db()
    report = await service.generate_status_report(db, project_id)
    return _envelope(report.model_dump())


@router.get("/{project_id}/report/pdf")
async def get_status_report_pdf(
    project_id: str,
    current_user: User = Depends(require_auth),
) -> Response:
    db = get_db()
    report = await service.generate_status_report(db, project_id)
    pdf_bytes = service.generate_pdf_bytes(report)
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="project-{project_id}-report.pdf"'},
    )


# ── Phases (PROJ-4) ───────────────────────────────────────────────────────────

@router.post("/{project_id}/phases", status_code=201)
async def create_phase(
    project_id: str,
    payload: PhaseCreate,
    request: Request,
    current_user: User = Depends(require_auth),
) -> dict:
    db = get_db()
    phase = await service.create_phase(
        db, project_id, payload,
        actor_id=current_user.id,
        ip=request.client.host if request.client else None,
    )
    return _envelope(PhaseOut.model_validate(phase).model_dump(), {"created": True})


@router.get("/{project_id}/phases", response_model=dict)
async def list_phases(
    project_id: str,
    current_user: User = Depends(require_auth),
) -> dict:
    db = get_db()
    phases = await service.list_phases(db, project_id)
    return _envelope([PhaseOut.model_validate(p).model_dump() for p in phases])


@router.patch("/phases/{phase_id}", response_model=dict)
async def update_phase(
    phase_id: str,
    payload: PhaseUpdate,
    request: Request,
    current_user: User = Depends(require_auth),
) -> dict:
    db = get_db()
    phase = await service.update_phase(
        db, phase_id, payload,
        actor_id=current_user.id,
        ip=request.client.host if request.client else None,
    )
    return _envelope(PhaseOut.model_validate(phase).model_dump())


@router.delete("/phases/{phase_id}", status_code=204)
async def delete_phase(
    phase_id: str,
    request: Request,
    current_user: User = Depends(require_auth),
) -> None:
    db = get_db()
    await service.delete_phase(
        db, phase_id,
        actor_id=current_user.id,
        ip=request.client.host if request.client else None,
    )


# ── Milestones (PROJ-4) ───────────────────────────────────────────────────────

@router.post("/{project_id}/milestones", status_code=201)
async def create_milestone(
    project_id: str,
    payload: MilestoneCreate,
    request: Request,
    current_user: User = Depends(require_auth),
) -> dict:
    db = get_db()
    ms = await service.create_milestone(
        db, project_id, payload,
        actor_id=current_user.id,
        ip=request.client.host if request.client else None,
    )
    return _envelope(MilestoneOut.model_validate(ms).model_dump(), {"created": True})


@router.get("/{project_id}/milestones", response_model=dict)
async def list_milestones(
    project_id: str,
    current_user: User = Depends(require_auth),
) -> dict:
    db = get_db()
    milestones = await service.list_milestones(db, project_id)
    return _envelope([MilestoneOut.model_validate(m).model_dump() for m in milestones])


@router.patch("/milestones/{milestone_id}", response_model=dict)
async def update_milestone(
    milestone_id: str,
    payload: MilestoneUpdate,
    request: Request,
    current_user: User = Depends(require_auth),
) -> dict:
    db = get_db()
    ms = await service.update_milestone(
        db, milestone_id, payload,
        actor_id=current_user.id,
        ip=request.client.host if request.client else None,
    )
    return _envelope(MilestoneOut.model_validate(ms).model_dump())


@router.delete("/milestones/{milestone_id}", status_code=204)
async def delete_milestone(
    milestone_id: str,
    request: Request,
    current_user: User = Depends(require_auth),
) -> None:
    db = get_db()
    await service.delete_milestone(
        db, milestone_id,
        actor_id=current_user.id,
        ip=request.client.host if request.client else None,
    )


# ── Tasks (PROJ-5) ────────────────────────────────────────────────────────────

@router.post("/{project_id}/tasks", status_code=201)
async def create_task(
    project_id: str,
    payload: ProjectTaskCreate,
    request: Request,
    current_user: User = Depends(require_auth),
) -> dict:
    db = get_db()
    task = await service.create_task(
        db, project_id, payload,
        actor_id=current_user.id,
        ip=request.client.host if request.client else None,
    )
    return _envelope(ProjectTaskOut.model_validate(task).model_dump(), {"created": True})


@router.get("/{project_id}/tasks", response_model=dict)
async def list_tasks(
    project_id: str,
    status: Optional[str] = Query(None),
    assignee_id: Optional[str] = Query(None),
    current_user: User = Depends(require_auth),
) -> dict:
    db = get_db()
    tasks = await service.list_tasks(db, project_id, status=status, assignee_id=assignee_id)
    return _envelope([ProjectTaskOut.model_validate(t).model_dump() for t in tasks])


@router.patch("/tasks/{task_id}", response_model=dict)
async def update_task(
    task_id: str,
    payload: ProjectTaskUpdate,
    request: Request,
    current_user: User = Depends(require_auth),
) -> dict:
    db = get_db()
    task = await service.update_task(
        db, task_id, payload,
        actor_id=current_user.id,
        ip=request.client.host if request.client else None,
    )
    return _envelope(ProjectTaskOut.model_validate(task).model_dump())


@router.delete("/tasks/{task_id}", status_code=204)
async def delete_task(
    task_id: str,
    request: Request,
    current_user: User = Depends(require_auth),
) -> None:
    db = get_db()
    await service.delete_task(
        db, task_id,
        actor_id=current_user.id,
        ip=request.client.host if request.client else None,
    )


# ── Jira sync (PROJ-7) ────────────────────────────────────────────────────────

@router.post("/tasks/{task_id}/jira-push", response_model=dict)
async def push_to_jira(
    task_id: str,
    jira_project_key: str = Query(...),
    request: Request = None,
    current_user: User = Depends(require_auth),
) -> dict:
    db = get_db()
    payload = await service.push_task_to_jira(
        db, task_id, jira_project_key,
        actor_id=current_user.id,
        ip=request.client.host if request and request.client else None,
    )
    return _envelope(payload)


@router.post("/tasks/{task_id}/jira-webhook", response_model=dict)
async def jira_webhook(
    task_id: str,
    jira_event: dict,
    request: Request,
    current_user: User = Depends(require_auth),
) -> dict:
    db = get_db()
    task = await service.apply_jira_webhook(
        db, task_id, jira_event,
        actor_id=current_user.id,
        ip=request.client.host if request.client else None,
    )
    return _envelope(ProjectTaskOut.model_validate(task).model_dump())


# ── Documents (PROJ-8) ────────────────────────────────────────────────────────

@router.post("/{project_id}/documents", status_code=201)
async def attach_document(
    project_id: str,
    payload: DocumentCreate,
    request: Request,
    current_user: User = Depends(require_auth),
) -> dict:
    db = get_db()
    doc = await service.attach_document(
        db, project_id, payload,
        actor_id=current_user.id,
        ip=request.client.host if request.client else None,
    )
    return _envelope(DocumentOut.model_validate(doc).model_dump(), {"created": True})


@router.get("/{project_id}/documents", response_model=dict)
async def list_documents(
    project_id: str,
    current_user: User = Depends(require_auth),
) -> dict:
    db = get_db()
    docs = await service.list_documents(db, project_id)
    return _envelope([DocumentOut.model_validate(d).model_dump() for d in docs])


@router.delete("/documents/{doc_id}", status_code=204)
async def delete_document(
    doc_id: str,
    request: Request,
    current_user: User = Depends(require_auth),
) -> None:
    db = get_db()
    await service.delete_document(
        db, doc_id,
        actor_id=current_user.id,
        ip=request.client.host if request.client else None,
    )
