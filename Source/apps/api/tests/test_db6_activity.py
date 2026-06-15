"""DB-6: Activity & Task table schema tests."""
import os
import pytest

SCHEMA_PATH = os.path.join(os.path.dirname(__file__), "..", "prisma", "schema.prisma")


@pytest.fixture
def schema():
    with open(SCHEMA_PATH) as f:
        return f.read()


def test_activity_model(schema):
    assert "model Activity {" in schema


def test_task_model(schema):
    assert "model Task {" in schema


def test_reminder_model(schema):
    assert "model Reminder {" in schema


def test_task_has_assignee_fk(schema):
    task_section = schema[schema.index("model Task {"):schema.index("@@map(\"tasks\")")]
    assert "assigneeId" in task_section


def test_activity_polymorphic_columns(schema):
    activity_section = schema[schema.index("model Activity {"):schema.index("@@map(\"activities\")")]
    assert "relatedToType" in activity_section
    assert "relatedToId" in activity_section


def test_activity_polymorphic_index(schema):
    """Polymorphic columns must be indexed."""
    activity_section = schema[schema.index("model Activity {"):schema.index("@@map(\"activities\")")]
    assert "relatedToType, relatedToId" in activity_section


def test_reminder_cascade_on_task_delete(schema):
    reminder_section = schema[schema.index("model Reminder {"):schema.index("@@map(\"reminders\")")]
    assert "onDelete: Cascade" in reminder_section
