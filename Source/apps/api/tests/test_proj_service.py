"""Unit tests for Project service layer (PROJ-3 through PROJ-9)."""
import pytest
from datetime import datetime, timezone
from decimal import Decimal
from unittest.mock import AsyncMock, MagicMock, patch

from app.core.errors import NotFoundError, DomainError
from app.modules.project.schemas import (
    ProjectCreate, ProjectUpdate, ProjectStatusEnum,
    PhaseCreate, MilestoneCreate, MilestoneStatusEnum, MilestoneUpdate,
    ProjectTaskCreate, ProjectTaskUpdate, TaskStatusEnum,
    DocumentCreate,
)
from app.modules.project import service


def _make_project(status="PLANNING", **kwargs):
    now = datetime.now(timezone.utc)
    p = MagicMock()
    p.id = "proj-1"
    p.name = "Test Project"
    p.description = None
    p.status = status
    p.startDate = None
    p.endDate = None
    p.budget = None
    p.budgetSpent = None
    p.healthScore = 50
    p.accountId = None
    p.dealId = None
    p.createdAt = now
    p.updatedAt = now
    p.deletedAt = None
    p.phases = []
    p.milestones = []
    p.tasks = []
    p.documents = []
    for k, v in kwargs.items():
        setattr(p, k, v)
    return p


def _make_phase():
    now = datetime.now(timezone.utc)
    ph = MagicMock()
    ph.id = "phase-1"
    ph.name = "Design"
    ph.order = 1
    ph.startDate = None
    ph.endDate = None
    ph.status = "PENDING"
    ph.projectId = "proj-1"
    ph.createdAt = now
    ph.updatedAt = now
    return ph


def _make_milestone():
    now = datetime.now(timezone.utc)
    m = MagicMock()
    m.id = "ms-1"
    m.name = "Go-Live"
    m.dueDate = None
    m.completedAt = None
    m.status = "PENDING"
    m.order = 0
    m.projectId = "proj-1"
    m.phaseId = None
    m.createdAt = now
    m.updatedAt = now
    return m


def _make_task():
    now = datetime.now(timezone.utc)
    t = MagicMock()
    t.id = "task-1"
    t.title = "Implement endpoint"
    t.description = None
    t.status = "TODO"
    t.priority = "MEDIUM"
    t.effortHours = None
    t.dueDate = None
    t.completedAt = None
    t.projectId = "proj-1"
    t.assigneeId = None
    t.jiraIssueKey = None
    t.jiraIssueId = None
    t.createdAt = now
    t.updatedAt = now
    return t


def _make_doc():
    now = datetime.now(timezone.utc)
    d = MagicMock()
    d.id = "doc-1"
    d.name = "SOW.pdf"
    d.fileUrl = "https://cdn.example.com/sow.pdf"
    d.mimeType = "application/pdf"
    d.sizeBytes = 12345
    d.version = 1
    d.projectId = "proj-1"
    d.createdAt = now
    d.updatedAt = now
    return d


@pytest.fixture
def mock_db():
    return MagicMock()


# ── Project CRUD ──────────────────────────────────────────────────────────────

@pytest.mark.asyncio
async def test_create_project(mock_db):
    project = _make_project()
    with patch("app.modules.project.service.repo.create_project", new_callable=AsyncMock) as mock_create, \
         patch("app.modules.project.service.audit_service.record_audit", new_callable=AsyncMock):
        mock_create.return_value = project
        payload = ProjectCreate(name="Test Project")
        result = await service.create_project(mock_db, payload, actor_id="user-1")
        assert result.id == "proj-1"
        mock_create.assert_called_once()


@pytest.mark.asyncio
async def test_get_project_not_found(mock_db):
    with patch("app.modules.project.service.repo.get_project", new_callable=AsyncMock) as mock_get:
        mock_get.return_value = None
        with pytest.raises(NotFoundError):
            await service.get_project(mock_db, "missing")


@pytest.mark.asyncio
async def test_list_projects(mock_db):
    with patch("app.modules.project.service.repo.list_projects", new_callable=AsyncMock) as mock_list:
        mock_list.return_value = [_make_project()]
        result = await service.list_projects(mock_db)
        assert len(result) == 1


@pytest.mark.asyncio
async def test_update_project_valid_transition(mock_db):
    existing = _make_project(status="PLANNING")
    updated = _make_project(status="ACTIVE")
    with patch("app.modules.project.service.repo.get_project", new_callable=AsyncMock) as mock_get, \
         patch("app.modules.project.service.repo.update_project", new_callable=AsyncMock) as mock_upd, \
         patch("app.modules.project.service.audit_service.record_audit", new_callable=AsyncMock):
        mock_get.return_value = existing
        mock_upd.return_value = updated
        payload = ProjectUpdate(status=ProjectStatusEnum.ACTIVE)
        result = await service.update_project(mock_db, "proj-1", payload, actor_id="user-1")
        assert result.status == "ACTIVE"


@pytest.mark.asyncio
async def test_update_project_invalid_transition(mock_db):
    existing = _make_project(status="COMPLETED")
    with patch("app.modules.project.service.repo.get_project", new_callable=AsyncMock) as mock_get:
        mock_get.return_value = existing
        payload = ProjectUpdate(status=ProjectStatusEnum.ACTIVE)
        with pytest.raises(DomainError):
            await service.update_project(mock_db, "proj-1", payload, actor_id="user-1")


@pytest.mark.asyncio
async def test_update_project_cancelled_to_active_raises(mock_db):
    existing = _make_project(status="CANCELLED")
    with patch("app.modules.project.service.repo.get_project", new_callable=AsyncMock) as mock_get:
        mock_get.return_value = existing
        payload = ProjectUpdate(status=ProjectStatusEnum.ACTIVE)
        with pytest.raises(DomainError):
            await service.update_project(mock_db, "proj-1", payload, actor_id="user-1")


@pytest.mark.asyncio
async def test_delete_project(mock_db):
    existing = _make_project()
    with patch("app.modules.project.service.repo.get_project", new_callable=AsyncMock) as mock_get, \
         patch("app.modules.project.service.repo.soft_delete_project", new_callable=AsyncMock), \
         patch("app.modules.project.service.audit_service.record_audit", new_callable=AsyncMock):
        mock_get.return_value = existing
        await service.delete_project(mock_db, "proj-1", actor_id="user-1")


# ── Status Rollup ─────────────────────────────────────────────────────────────

@pytest.mark.asyncio
async def test_status_rollup(mock_db):
    with patch("app.modules.project.service.repo.count_tasks", new_callable=AsyncMock) as mock_count:
        mock_count.return_value = {"total": 10, "completed": 4}
        result = await service.compute_status_rollup(mock_db, "proj-1")
        assert result["completionPct"] == 40


@pytest.mark.asyncio
async def test_status_rollup_zero_tasks(mock_db):
    with patch("app.modules.project.service.repo.count_tasks", new_callable=AsyncMock) as mock_count:
        mock_count.return_value = {"total": 0, "completed": 0}
        result = await service.compute_status_rollup(mock_db, "proj-1")
        assert result["completionPct"] == 0


# ── Phase ─────────────────────────────────────────────────────────────────────

@pytest.mark.asyncio
async def test_create_phase(mock_db):
    phase = _make_phase()
    with patch("app.modules.project.service.repo.create_phase", new_callable=AsyncMock) as mock_create, \
         patch("app.modules.project.service._assert_project_exists", new_callable=AsyncMock), \
         patch("app.modules.project.service.audit_service.record_audit", new_callable=AsyncMock):
        mock_create.return_value = phase
        payload = PhaseCreate(name="Design", order=1)
        result = await service.create_phase(mock_db, "proj-1", payload, actor_id="user-1")
        assert result.name == "Design"


@pytest.mark.asyncio
async def test_list_phases(mock_db):
    with patch("app.modules.project.service.repo.list_phases", new_callable=AsyncMock) as mock_list, \
         patch("app.modules.project.service._assert_project_exists", new_callable=AsyncMock):
        mock_list.return_value = [_make_phase()]
        result = await service.list_phases(mock_db, "proj-1")
        assert len(result) == 1


# ── Milestone ─────────────────────────────────────────────────────────────────

@pytest.mark.asyncio
async def test_create_milestone(mock_db):
    ms = _make_milestone()
    with patch("app.modules.project.service.repo.create_milestone", new_callable=AsyncMock) as mock_create, \
         patch("app.modules.project.service._assert_project_exists", new_callable=AsyncMock), \
         patch("app.modules.project.service.audit_service.record_audit", new_callable=AsyncMock):
        mock_create.return_value = ms
        payload = MilestoneCreate(name="Go-Live")
        result = await service.create_milestone(mock_db, "proj-1", payload, actor_id="user-1")
        assert result.name == "Go-Live"


@pytest.mark.asyncio
async def test_update_milestone_completed_sets_timestamp(mock_db):
    ms = _make_milestone()
    ms.completedAt = None
    updated = _make_milestone()
    updated.status = "COMPLETED"
    with patch("app.modules.project.service.repo.get_milestone", new_callable=AsyncMock) as mock_get, \
         patch("app.modules.project.service.repo.update_milestone", new_callable=AsyncMock) as mock_upd, \
         patch("app.modules.project.service.audit_service.record_audit", new_callable=AsyncMock):
        mock_get.return_value = ms
        mock_upd.return_value = updated
        payload = MilestoneUpdate(status=MilestoneStatusEnum.COMPLETED)
        result = await service.update_milestone(mock_db, "ms-1", payload, actor_id="user-1")
        # completedAt should be set in the data passed to update
        # repo.update_milestone(db, milestone_id, data) - positional args
        args = mock_upd.call_args[0]
        call_data = args[2] if len(args) > 2 else mock_upd.call_args[1].get("data", {})
        assert "completedAt" in call_data


# ── Task ──────────────────────────────────────────────────────────────────────

@pytest.mark.asyncio
async def test_create_task(mock_db):
    task = _make_task()
    with patch("app.modules.project.service.repo.create_task", new_callable=AsyncMock) as mock_create, \
         patch("app.modules.project.service._assert_project_exists", new_callable=AsyncMock), \
         patch("app.modules.project.service.audit_service.record_audit", new_callable=AsyncMock):
        mock_create.return_value = task
        payload = ProjectTaskCreate(title="Implement endpoint")
        result = await service.create_task(mock_db, "proj-1", payload, actor_id="user-1")
        assert result.title == "Implement endpoint"


@pytest.mark.asyncio
async def test_update_task_done_sets_completed_at(mock_db):
    task = _make_task()
    task.completedAt = None
    updated = _make_task()
    updated.status = "DONE"
    with patch("app.modules.project.service.repo.get_task", new_callable=AsyncMock) as mock_get, \
         patch("app.modules.project.service.repo.update_task", new_callable=AsyncMock) as mock_upd, \
         patch("app.modules.project.service.audit_service.record_audit", new_callable=AsyncMock):
        mock_get.return_value = task
        mock_upd.return_value = updated
        payload = ProjectTaskUpdate(status=TaskStatusEnum.DONE)
        await service.update_task(mock_db, "task-1", payload, actor_id="user-1")
        args = mock_upd.call_args[0]
        call_data = args[2] if len(args) > 2 else mock_upd.call_args[1].get("data", {})
        assert "completedAt" in call_data


@pytest.mark.asyncio
async def test_delete_task_not_found(mock_db):
    with patch("app.modules.project.service.repo.get_task", new_callable=AsyncMock) as mock_get:
        mock_get.return_value = None
        with pytest.raises(NotFoundError):
            await service.delete_task(mock_db, "missing", actor_id="user-1")


# ── Document ──────────────────────────────────────────────────────────────────

@pytest.mark.asyncio
async def test_attach_document(mock_db):
    doc = _make_doc()
    with patch("app.modules.project.service.repo.create_document", new_callable=AsyncMock) as mock_create, \
         patch("app.modules.project.service._assert_project_exists", new_callable=AsyncMock), \
         patch("app.modules.project.service.audit_service.record_audit", new_callable=AsyncMock):
        mock_create.return_value = doc
        payload = DocumentCreate(name="SOW.pdf", fileUrl="https://cdn.example.com/sow.pdf")
        result = await service.attach_document(mock_db, "proj-1", payload, actor_id="user-1")
        assert result.name == "SOW.pdf"


# ── Status Report ─────────────────────────────────────────────────────────────

@pytest.mark.asyncio
async def test_generate_status_report(mock_db):
    project = _make_project()
    with patch("app.modules.project.service.repo.get_project", new_callable=AsyncMock) as mock_get, \
         patch("app.modules.project.service.repo.list_milestones", new_callable=AsyncMock) as mock_ms, \
         patch("app.modules.project.service.repo.count_tasks", new_callable=AsyncMock) as mock_count, \
         patch("app.modules.project.service.repo.list_phases", new_callable=AsyncMock) as mock_phases:
        mock_get.return_value = project
        mock_ms.return_value = []
        mock_count.return_value = {"total": 5, "completed": 3}
        mock_phases.return_value = []
        report = await service.generate_status_report(mock_db, "proj-1")
        assert report.projectName == "Test Project"
        assert report.totalTasks == 5
        assert report.completedTasks == 3


def test_generate_pdf_bytes():
    from app.modules.project.schemas import StatusReportOut, PhaseOut, MilestoneOut
    now = datetime.now(timezone.utc)
    report = StatusReportOut(
        projectId="proj-1",
        projectName="Test",
        status="ACTIVE",
        healthScore=80,
        startDate=None,
        endDate=None,
        budget=None,
        budgetSpent=None,
        totalMilestones=2,
        completedMilestones=1,
        totalTasks=5,
        completedTasks=3,
        phases=[],
        milestones=[],
        generatedAt=now,
    )
    pdf = service.generate_pdf_bytes(report)
    assert isinstance(pdf, bytes)
    assert len(pdf) > 0


# ── Jira sync ─────────────────────────────────────────────────────────────────

@pytest.mark.asyncio
async def test_push_task_to_jira(mock_db):
    task = _make_task()
    with patch("app.modules.project.service.repo.get_task", new_callable=AsyncMock) as mock_get:
        mock_get.return_value = task
        payload = await service.push_task_to_jira(mock_db, "task-1", "CRM", actor_id="user-1")
        assert payload["fields"]["project"]["key"] == "CRM"
        assert payload["fields"]["summary"] == "Implement endpoint"


@pytest.mark.asyncio
async def test_apply_jira_webhook(mock_db):
    task = _make_task()
    updated = _make_task()
    updated.status = "IN_PROGRESS"
    with patch("app.modules.project.service.repo.get_task", new_callable=AsyncMock) as mock_get, \
         patch("app.modules.project.service.repo.update_task", new_callable=AsyncMock) as mock_upd, \
         patch("app.modules.project.service.audit_service.record_audit", new_callable=AsyncMock):
        mock_get.return_value = task
        mock_upd.return_value = updated
        event = {"issue": {"key": "CRM-42", "fields": {"status": {"name": "In Progress"}}}}
        result = await service.apply_jira_webhook(mock_db, "task-1", event, actor_id="user-1")
        assert result.status == "IN_PROGRESS"


def test_map_priority_to_jira():
    assert service._map_priority_to_jira("HIGH") == "High"
    assert service._map_priority_to_jira("URGENT") == "Highest"
    assert service._map_priority_to_jira("UNKNOWN") == "Medium"


def test_map_jira_status_to_crm():
    assert service._map_jira_status_to_crm("In Progress") == "IN_PROGRESS"
    assert service._map_jira_status_to_crm("Done") == "DONE"
    assert service._map_jira_status_to_crm("Unknown") is None
