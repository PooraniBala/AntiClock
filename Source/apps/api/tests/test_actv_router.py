"""Integration tests for activity API routes (ACTV-3, ACTV-4, ACTV-5)."""
import pytest
from datetime import datetime, timezone, timedelta
from unittest.mock import AsyncMock, MagicMock, patch
from httpx import AsyncClient, ASGITransport


def make_user():
    user = MagicMock()
    user.id = "user-1"
    user.email = "rep@crm.com"
    role = MagicMock()
    role.value = "SALES_REP"
    user.role = role
    user.isActive = True
    return user


def make_activity_dict():
    now = datetime.now(timezone.utc)
    a = MagicMock()
    a.id = "act-1"
    a.type = "CALL"
    a.subject = "Test call"
    a.body = None
    a.occurredAt = now
    a.durationMins = None
    a.relatedToType = None
    a.relatedToId = None
    a.createdById = "user-1"
    a.leadId = None
    a.dealId = None
    a.createdAt = now
    a.updatedAt = now
    return a


def make_task_obj():
    now = datetime.now(timezone.utc)
    t = MagicMock()
    t.id = "task-1"
    t.title = "Follow up"
    t.description = None
    t.status = "TODO"
    t.priority = "MEDIUM"
    t.dueDate = now + timedelta(days=1)
    t.completedAt = None
    t.relatedToType = None
    t.relatedToId = None
    t.assigneeId = None
    t.createdAt = now
    t.updatedAt = now
    t.reminders = []
    return t


@pytest.fixture
async def test_app():
    with patch("app.db.client.connect_db", new_callable=AsyncMock), \
         patch("app.db.client.disconnect_db", new_callable=AsyncMock):
        from app.main import create_app
        return create_app()


@pytest.mark.asyncio
async def test_log_activity_201(test_app):
    mock_activity = make_activity_dict()
    with patch("app.modules.activity.router.require_auth", return_value=make_user()), \
         patch("app.modules.activity.router.service.log_activity", new_callable=AsyncMock, return_value=mock_activity), \
         patch("app.modules.activity.router.get_db", return_value=MagicMock()):

        async with AsyncClient(transport=ASGITransport(app=test_app), base_url="http://test") as client:
            resp = await client.post(
                "/api/v1/activities",
                json={"type": "CALL", "subject": "Test call"},
                cookies={"access_token": "fake-token"},
            )
        assert resp.status_code == 201
        body = resp.json()
        assert body["error"] is None
        assert body["data"]["subject"] == "Test call"


@pytest.mark.asyncio
async def test_list_activities_200(test_app):
    mock_activity = make_activity_dict()
    with patch("app.modules.activity.router.require_auth", return_value=make_user()), \
         patch("app.modules.activity.router.service.list_activities", new_callable=AsyncMock, return_value=[mock_activity]), \
         patch("app.modules.activity.router.get_db", return_value=MagicMock()):

        async with AsyncClient(transport=ASGITransport(app=test_app), base_url="http://test") as client:
            resp = await client.get("/api/v1/activities")
        assert resp.status_code == 200
        body = resp.json()
        assert len(body["data"]) == 1


@pytest.mark.asyncio
async def test_create_task_201(test_app):
    mock_task = make_task_obj()
    with patch("app.modules.activity.router.require_auth", return_value=make_user()), \
         patch("app.modules.activity.router.service.create_task", new_callable=AsyncMock, return_value=mock_task), \
         patch("app.modules.activity.router.get_db", return_value=MagicMock()):

        async with AsyncClient(transport=ASGITransport(app=test_app), base_url="http://test") as client:
            resp = await client.post(
                "/api/v1/tasks",
                json={"title": "Follow up"},
                cookies={"access_token": "fake-token"},
            )
        assert resp.status_code == 201
        body = resp.json()
        assert body["data"]["title"] == "Follow up"


@pytest.mark.asyncio
async def test_list_tasks_200(test_app):
    mock_task = make_task_obj()
    with patch("app.modules.activity.router.require_auth", return_value=make_user()), \
         patch("app.modules.activity.router.service.list_tasks", new_callable=AsyncMock, return_value=[mock_task]), \
         patch("app.modules.activity.router.get_db", return_value=MagicMock()):

        async with AsyncClient(transport=ASGITransport(app=test_app), base_url="http://test") as client:
            resp = await client.get("/api/v1/tasks")
        assert resp.status_code == 200
        body = resp.json()
        assert len(body["data"]) == 1


@pytest.mark.asyncio
async def test_calendar_feed_200(test_app):
    from app.modules.activity.schemas import CalendarEventOut
    now = datetime.now(timezone.utc)
    event = CalendarEventOut(
        id="act-1", kind="activity", title="Call", start=now, end=None, type="CALL", status=None, priority=None
    )
    with patch("app.modules.activity.router.require_auth", return_value=make_user()), \
         patch("app.modules.activity.router.service.get_calendar_feed", new_callable=AsyncMock, return_value=[event]), \
         patch("app.modules.activity.router.get_db", return_value=MagicMock()):

        start_str = now.isoformat()
        end_str = (now + timedelta(days=7)).isoformat()
        async with AsyncClient(transport=ASGITransport(app=test_app), base_url="http://test") as client:
            resp = await client.get(f"/api/v1/activities/calendar?start={start_str}&end={end_str}")
        assert resp.status_code == 200
        body = resp.json()
        assert body["meta"]["count"] == 1


@pytest.mark.asyncio
async def test_overdue_endpoint_200(test_app):
    with patch("app.modules.activity.router.require_auth", return_value=make_user()), \
         patch("app.modules.activity.router.service.get_overdue_summary", new_callable=AsyncMock) as mock_overdue, \
         patch("app.modules.activity.router.get_db", return_value=MagicMock()):
        from app.modules.activity.schemas import OverdueSummary
        mock_overdue.return_value = OverdueSummary(overdue_count=2, tasks=[])

        async with AsyncClient(transport=ASGITransport(app=test_app), base_url="http://test") as client:
            resp = await client.get("/api/v1/activities/overdue")
        assert resp.status_code == 200
        body = resp.json()
        assert body["data"]["overdue_count"] == 2


@pytest.mark.asyncio
async def test_update_task_200(test_app):
    mock_task = make_task_obj()
    mock_task.status = "DONE"
    with patch("app.modules.activity.router.require_auth", return_value=make_user()), \
         patch("app.modules.activity.router.service.update_task", new_callable=AsyncMock, return_value=mock_task), \
         patch("app.modules.activity.router.get_db", return_value=MagicMock()):

        async with AsyncClient(transport=ASGITransport(app=test_app), base_url="http://test") as client:
            resp = await client.patch(
                "/api/v1/tasks/task-1",
                json={"status": "DONE"},
                cookies={"access_token": "fake-token"},
            )
        assert resp.status_code == 200
        body = resp.json()
        assert body["data"]["status"] == "DONE"
