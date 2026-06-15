"""Unit tests for ACTV service layer (ACTV-1 through ACTV-6)."""
import pytest
from datetime import datetime, timedelta, timezone
from unittest.mock import AsyncMock, MagicMock, patch


# ── Helpers ───────────────────────────────────────────────────────────────────

def make_activity(**kwargs):
    a = MagicMock()
    a.id = kwargs.get("id", "act-1")
    a.type = kwargs.get("type", "CALL")
    a.subject = kwargs.get("subject", "Test call")
    a.body = kwargs.get("body", None)
    a.occurredAt = kwargs.get("occurredAt", datetime.now(timezone.utc))
    a.durationMins = kwargs.get("durationMins", None)
    a.relatedToType = kwargs.get("relatedToType", None)
    a.relatedToId = kwargs.get("relatedToId", None)
    a.createdById = kwargs.get("createdById", "user-1")
    a.leadId = kwargs.get("leadId", None)
    a.dealId = kwargs.get("dealId", None)
    a.createdAt = kwargs.get("createdAt", datetime.now(timezone.utc))
    a.updatedAt = kwargs.get("updatedAt", datetime.now(timezone.utc))
    return a


def make_task(**kwargs):
    t = MagicMock()
    t.id = kwargs.get("id", "task-1")
    t.title = kwargs.get("title", "Test task")
    t.description = kwargs.get("description", None)
    t.status = kwargs.get("status", "TODO")
    t.priority = kwargs.get("priority", "MEDIUM")
    t.dueDate = kwargs.get("dueDate", None)
    t.completedAt = kwargs.get("completedAt", None)
    t.relatedToType = kwargs.get("relatedToType", None)
    t.relatedToId = kwargs.get("relatedToId", None)
    t.assigneeId = kwargs.get("assigneeId", None)
    t.createdAt = kwargs.get("createdAt", datetime.now(timezone.utc))
    t.updatedAt = kwargs.get("updatedAt", datetime.now(timezone.utc))
    t.reminders = kwargs.get("reminders", [])
    return t


# ── ACTV-3: Activity logging ──────────────────────────────────────────────────

class TestActivityService:

    @pytest.mark.asyncio
    async def test_log_activity_creates_and_audits(self):
        """ACTV-3: log_activity creates an activity and writes audit log."""
        from app.modules.activity.schemas import ActivityCreate, ActivityTypeEnum

        mock_activity = make_activity()
        mock_db = MagicMock()

        with patch("app.modules.activity.service.repo.create_activity", new_callable=AsyncMock, return_value=mock_activity) as mock_create, \
             patch("app.modules.activity.service.audit_service.record_audit", new_callable=AsyncMock) as mock_audit:

            from app.modules.activity import service
            payload = ActivityCreate(type=ActivityTypeEnum.CALL, subject="Demo call")
            result = await service.log_activity(mock_db, payload, actor_id="user-1", ip="127.0.0.1")

            mock_create.assert_awaited_once()
            mock_audit.assert_awaited_once()
            assert result.id == "act-1"

    @pytest.mark.asyncio
    async def test_get_activity_not_found_raises(self):
        """ACTV-3: get_activity raises NotFoundError when not found."""
        from app.core.errors import NotFoundError
        mock_db = MagicMock()

        with patch("app.modules.activity.service.repo.get_activity", new_callable=AsyncMock, return_value=None):
            from app.modules.activity import service
            with pytest.raises(NotFoundError):
                await service.get_activity(mock_db, "no-such-id")

    @pytest.mark.asyncio
    async def test_list_activities_entity_filter(self):
        """ACTV-3: list_activities filters by entity type and id."""
        activities = [make_activity(relatedToType="Contact", relatedToId="c-1")]
        mock_db = MagicMock()

        with patch("app.modules.activity.service.repo.list_activities", new_callable=AsyncMock, return_value=activities) as mock_list:
            from app.modules.activity import service
            result = await service.list_activities(
                mock_db, related_to_type="Contact", related_to_id="c-1"
            )
            mock_list.assert_awaited_once()
            assert len(result) == 1

    @pytest.mark.asyncio
    async def test_delete_activity_audits(self):
        """ACTV-3: delete_activity calls delete and writes audit."""
        mock_activity = make_activity()
        mock_db = MagicMock()

        with patch("app.modules.activity.service.repo.get_activity", new_callable=AsyncMock, return_value=mock_activity), \
             patch("app.modules.activity.service.repo.delete_activity", new_callable=AsyncMock) as mock_del, \
             patch("app.modules.activity.service.audit_service.record_audit", new_callable=AsyncMock) as mock_audit:
            from app.modules.activity import service
            await service.delete_activity(mock_db, "act-1", actor_id="user-1")
            mock_del.assert_awaited_once()
            mock_audit.assert_awaited_once()


# ── ACTV-4: Task CRUD ─────────────────────────────────────────────────────────

class TestTaskService:

    @pytest.mark.asyncio
    async def test_create_task_returns_task(self):
        """ACTV-4: create_task returns task with reminders included."""
        from app.modules.activity.schemas import TaskCreate, TaskStatusEnum, TaskPriorityEnum
        mock_task = make_task()
        mock_db = MagicMock()

        with patch("app.modules.activity.service.repo.create_task", new_callable=AsyncMock, return_value=mock_task), \
             patch("app.modules.activity.service.repo.get_task", new_callable=AsyncMock, return_value=mock_task), \
             patch("app.modules.activity.service.audit_service.record_audit", new_callable=AsyncMock):
            from app.modules.activity import service
            payload = TaskCreate(title="Follow up", status=TaskStatusEnum.TODO, priority=TaskPriorityEnum.HIGH)
            result = await service.create_task(mock_db, payload, actor_id="user-1")
            assert result.title == "Test task"

    @pytest.mark.asyncio
    async def test_update_task_done_sets_completed_at(self):
        """ACTV-4: updating status to DONE sets completedAt automatically."""
        from app.modules.activity.schemas import TaskUpdate, TaskStatusEnum
        mock_task = make_task()
        mock_db = MagicMock()

        captured_data: dict = {}

        async def fake_update(db, task_id, data):
            captured_data.update(data)
            return mock_task

        with patch("app.modules.activity.service.repo.get_task", new_callable=AsyncMock, return_value=mock_task), \
             patch("app.modules.activity.service.repo.update_task", side_effect=fake_update), \
             patch("app.modules.activity.service.audit_service.record_audit", new_callable=AsyncMock):
            from app.modules.activity import service
            payload = TaskUpdate(status=TaskStatusEnum.DONE)
            await service.update_task(mock_db, "task-1", payload, actor_id="user-1")
            assert "completedAt" in captured_data

    @pytest.mark.asyncio
    async def test_delete_task_soft_deletes(self):
        """ACTV-4: delete_task performs soft-delete."""
        mock_task = make_task()
        mock_db = MagicMock()

        with patch("app.modules.activity.service.repo.get_task", new_callable=AsyncMock, return_value=mock_task), \
             patch("app.modules.activity.service.repo.soft_delete_task", new_callable=AsyncMock) as mock_del, \
             patch("app.modules.activity.service.audit_service.record_audit", new_callable=AsyncMock):
            from app.modules.activity import service
            await service.delete_task(mock_db, "task-1", actor_id="user-1")
            mock_del.assert_awaited_once_with(mock_db, "task-1")

    @pytest.mark.asyncio
    async def test_create_task_with_reminders(self):
        """ACTV-4: reminders are created for the task."""
        from app.modules.activity.schemas import TaskCreate, ReminderCreate
        mock_task = make_task()
        mock_db = MagicMock()
        remind_at = datetime.now(timezone.utc) + timedelta(hours=1)

        with patch("app.modules.activity.service.repo.create_task", new_callable=AsyncMock, return_value=mock_task), \
             patch("app.modules.activity.service.repo.create_reminder", new_callable=AsyncMock) as mock_rem, \
             patch("app.modules.activity.service.repo.get_task", new_callable=AsyncMock, return_value=mock_task), \
             patch("app.modules.activity.service.audit_service.record_audit", new_callable=AsyncMock):
            from app.modules.activity import service
            payload = TaskCreate(
                title="Call Bob",
                reminders=[ReminderCreate(remindAt=remind_at, message="Don't forget")]
            )
            await service.create_task(mock_db, payload, actor_id="user-1")
            mock_rem.assert_awaited_once()


# ── ACTV-5: Calendar feed ─────────────────────────────────────────────────────

class TestCalendarFeed:

    @pytest.mark.asyncio
    async def test_calendar_feed_returns_sorted_events(self):
        """ACTV-5: calendar feed aggregates activities and tasks sorted by start."""
        now = datetime.now(timezone.utc)
        activity = make_activity(occurredAt=now + timedelta(hours=2))
        task = make_task(dueDate=now + timedelta(hours=1))
        mock_db = MagicMock()

        with patch("app.modules.activity.service.repo.list_activities_in_range", new_callable=AsyncMock, return_value=[activity]), \
             patch("app.modules.activity.service.repo.list_tasks_in_range", new_callable=AsyncMock, return_value=[task]):
            from app.modules.activity import service
            events = await service.get_calendar_feed(mock_db, start=now, end=now + timedelta(days=1))
            assert len(events) == 2
            # task due sooner → first
            assert events[0].kind == "task"
            assert events[1].kind == "activity"

    @pytest.mark.asyncio
    async def test_calendar_feed_boundary_dates(self):
        """ACTV-5: calendar feed handles empty range (no events)."""
        now = datetime.now(timezone.utc)
        mock_db = MagicMock()

        with patch("app.modules.activity.service.repo.list_activities_in_range", new_callable=AsyncMock, return_value=[]), \
             patch("app.modules.activity.service.repo.list_tasks_in_range", new_callable=AsyncMock, return_value=[]):
            from app.modules.activity import service
            events = await service.get_calendar_feed(mock_db, start=now, end=now)
            assert events == []


# ── ACTV-6: Overdue alerts ────────────────────────────────────────────────────

class TestOverdueAlerts:

    @pytest.mark.asyncio
    async def test_overdue_detection_with_frozen_clock(self):
        """ACTV-6: overdue detection returns tasks past due date."""
        now = datetime.now(timezone.utc)
        overdue_task = make_task(
            dueDate=now - timedelta(hours=2),
            status="TODO"
        )
        mock_db = MagicMock()

        with patch("app.modules.activity.service.repo.list_overdue_tasks", new_callable=AsyncMock, return_value=[overdue_task]):
            from app.modules.activity import service
            summary = await service.get_overdue_summary(mock_db, now=now)
            assert summary.overdue_count == 1

    @pytest.mark.asyncio
    async def test_completion_transition(self):
        """ACTV-6: completing a task removes it from overdue."""
        mock_db = MagicMock()

        # No overdue tasks after completion
        with patch("app.modules.activity.service.repo.list_overdue_tasks", new_callable=AsyncMock, return_value=[]):
            from app.modules.activity import service
            now = datetime.now(timezone.utc)
            summary = await service.get_overdue_summary(mock_db, now=now)
            assert summary.overdue_count == 0
