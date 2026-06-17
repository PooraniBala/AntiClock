"""E2E integration test for Project module (PROJ-15)."""
import pytest
from datetime import datetime, timezone
from unittest.mock import AsyncMock, MagicMock, patch
from httpx import AsyncClient, ASGITransport


def make_user():
    user = MagicMock()
    user.id = "user-e2e"
    user.email = "pm@crm.com"
    role = MagicMock()
    role.value = "PROJECT_MANAGER"
    user.role = role
    user.isActive = True
    return user


def make_project_obj(pid="proj-e2e", status="PLANNING"):
    now = datetime.now(timezone.utc)
    p = MagicMock()
    p.id = pid
    p.name = "E2E Test Project"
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
    p.phases = []
    p.milestones = []
    p.tasks = []
    p.documents = []
    return p


def make_milestone_obj():
    now = datetime.now(timezone.utc)
    m = MagicMock()
    m.id = "ms-e2e"
    m.name = "Go-Live"
    m.dueDate = None
    m.completedAt = None
    m.status = "PENDING"
    m.order = 0
    m.projectId = "proj-e2e"
    m.phaseId = None
    m.createdAt = now
    m.updatedAt = now
    return m


def make_task_obj():
    now = datetime.now(timezone.utc)
    t = MagicMock()
    t.id = "task-e2e"
    t.title = "Deploy to staging"
    t.description = None
    t.status = "TODO"
    t.priority = "HIGH"
    t.effortHours = None
    t.dueDate = None
    t.completedAt = None
    t.projectId = "proj-e2e"
    t.assigneeId = None
    t.jiraIssueKey = None
    t.jiraIssueId = None
    t.createdAt = now
    t.updatedAt = now
    return t


@pytest.fixture
async def test_app():
    with patch("app.db.client.connect_db", new_callable=AsyncMock), \
         patch("app.db.client.disconnect_db", new_callable=AsyncMock):
        from app.main import create_app
        app = create_app()
        yield app


@pytest.fixture
async def client(test_app):
    transport = ASGITransport(app=test_app)
    async with AsyncClient(transport=transport, base_url="http://test") as ac:
        yield ac


@pytest.mark.asyncio
async def test_project_create_milestone_task_e2e(client):
    """E2E: create project → add milestone → add task → get report."""
    project = make_project_obj()
    milestone = make_milestone_obj()
    task = make_task_obj()
    from app.modules.project.schemas import StatusReportOut
    report = StatusReportOut(
        projectId="proj-e2e",
        projectName="E2E Test Project",
        status="PLANNING",
        healthScore=50,
        startDate=None,
        endDate=None,
        budget=None,
        budgetSpent=None,
        totalMilestones=1,
        completedMilestones=0,
        totalTasks=1,
        completedTasks=0,
        phases=[],
        milestones=[],
        generatedAt=datetime.now(timezone.utc),
    )

    with patch("app.modules.auth.dependencies.require_auth", return_value=make_user()), \
         patch("app.modules.project.service.create_project", new_callable=AsyncMock) as mock_create, \
         patch("app.modules.project.service.create_milestone", new_callable=AsyncMock) as mock_ms, \
         patch("app.modules.project.service.create_task", new_callable=AsyncMock) as mock_task, \
         patch("app.modules.project.service.generate_status_report", new_callable=AsyncMock) as mock_report:

        mock_create.return_value = project
        mock_ms.return_value = milestone
        mock_task.return_value = task
        mock_report.return_value = report

        # Step 1: Create project
        r1 = await client.post("/api/v1/projects", json={"name": "E2E Test Project"})
        assert r1.status_code == 201
        proj_data = r1.json()["data"]
        assert proj_data["name"] == "E2E Test Project"

        # Step 2: Add milestone
        r2 = await client.post(
            f"/api/v1/projects/{proj_data['id']}/milestones",
            json={"name": "Go-Live", "order": 0},
        )
        assert r2.status_code == 201
        assert r2.json()["data"]["name"] == "Go-Live"

        # Step 3: Add task
        r3 = await client.post(
            f"/api/v1/projects/{proj_data['id']}/tasks",
            json={"title": "Deploy to staging"},
        )
        assert r3.status_code == 201
        assert r3.json()["data"]["title"] == "Deploy to staging"

        # Step 4: Get status report
        r4 = await client.get(f"/api/v1/projects/{proj_data['id']}/report")
        assert r4.status_code == 200
        report_data = r4.json()["data"]
        assert report_data["totalMilestones"] == 1
        assert report_data["totalTasks"] == 1
