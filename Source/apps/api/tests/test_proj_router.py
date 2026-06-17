"""Integration tests for Project API routes (PROJ-3, PROJ-4, PROJ-5)."""
import pytest
from datetime import datetime, timezone
from unittest.mock import AsyncMock, MagicMock, patch
from httpx import AsyncClient, ASGITransport


def make_user():
    user = MagicMock()
    user.id = "user-1"
    user.email = "pm@crm.com"
    role = MagicMock()
    role.value = "PROJECT_MANAGER"
    user.role = role
    user.isActive = True
    return user


def make_project(project_id="proj-1", status="PLANNING"):
    now = datetime.now(timezone.utc)
    p = MagicMock()
    p.id = project_id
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
    p.phases = []
    p.milestones = []
    p.tasks = []
    p.documents = []
    return p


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
async def test_create_project(client):
    project = make_project()
    with patch("app.modules.auth.dependencies.require_auth", return_value=make_user()), \
         patch("app.modules.project.service.create_project", new_callable=AsyncMock) as mock_svc:
        mock_svc.return_value = project
        resp = await client.post(
            "/api/v1/projects",
            json={"name": "Test Project"},
        )
    assert resp.status_code == 201
    body = resp.json()
    assert body["data"]["name"] == "Test Project"
    assert body["error"] is None


@pytest.mark.asyncio
async def test_list_projects(client):
    with patch("app.modules.auth.dependencies.require_auth", return_value=make_user()), \
         patch("app.modules.project.service.list_projects", new_callable=AsyncMock) as mock_svc:
        mock_svc.return_value = [make_project(), make_project(project_id="proj-2")]
        resp = await client.get("/api/v1/projects")
    assert resp.status_code == 200
    body = resp.json()
    assert len(body["data"]) == 2
    assert body["meta"]["total"] == 2


@pytest.mark.asyncio
async def test_get_project(client):
    project = make_project()
    with patch("app.modules.auth.dependencies.require_auth", return_value=make_user()), \
         patch("app.modules.project.service.get_project", new_callable=AsyncMock) as mock_svc:
        mock_svc.return_value = project
        resp = await client.get("/api/v1/projects/proj-1")
    assert resp.status_code == 200
    assert resp.json()["data"]["id"] == "proj-1"


@pytest.mark.asyncio
async def test_update_project(client):
    project = make_project(status="ACTIVE")
    with patch("app.modules.auth.dependencies.require_auth", return_value=make_user()), \
         patch("app.modules.project.service.update_project", new_callable=AsyncMock) as mock_svc:
        mock_svc.return_value = project
        resp = await client.patch(
            "/api/v1/projects/proj-1",
            json={"status": "ACTIVE"},
        )
    assert resp.status_code == 200


@pytest.mark.asyncio
async def test_delete_project(client):
    with patch("app.modules.auth.dependencies.require_auth", return_value=make_user()), \
         patch("app.modules.project.service.delete_project", new_callable=AsyncMock):
        resp = await client.delete("/api/v1/projects/proj-1")
    assert resp.status_code == 204


@pytest.mark.asyncio
async def test_create_project_missing_name(client):
    with patch("app.modules.auth.dependencies.require_auth", return_value=make_user()):
        resp = await client.post("/api/v1/projects", json={})
    assert resp.status_code == 422


@pytest.mark.asyncio
async def test_status_rollup(client):
    with patch("app.modules.auth.dependencies.require_auth", return_value=make_user()), \
         patch("app.modules.project.service.compute_status_rollup", new_callable=AsyncMock) as mock_svc:
        mock_svc.return_value = {"total": 10, "completed": 5, "completionPct": 50}
        resp = await client.get("/api/v1/projects/proj-1/status-rollup")
    assert resp.status_code == 200
    assert resp.json()["data"]["completionPct"] == 50


@pytest.mark.asyncio
async def test_get_status_report(client):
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
        totalMilestones=0,
        completedMilestones=0,
        totalTasks=0,
        completedTasks=0,
        phases=[],
        milestones=[],
        generatedAt=now,
    )
    with patch("app.modules.auth.dependencies.require_auth", return_value=make_user()), \
         patch("app.modules.project.service.generate_status_report", new_callable=AsyncMock) as mock_svc:
        mock_svc.return_value = report
        resp = await client.get("/api/v1/projects/proj-1/report")
    assert resp.status_code == 200
    assert resp.json()["data"]["projectName"] == "Test"
