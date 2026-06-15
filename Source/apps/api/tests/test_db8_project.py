"""DB-8: Project & Delivery table schema tests."""
import os
import pytest

SCHEMA_PATH = os.path.join(os.path.dirname(__file__), "..", "prisma", "schema.prisma")


@pytest.fixture
def schema():
    with open(SCHEMA_PATH) as f:
        return f.read()


def test_project_model(schema):
    assert "model Project {" in schema


def test_phase_model(schema):
    assert "model Phase {" in schema


def test_milestone_model(schema):
    assert "model Milestone {" in schema


def test_project_task_model(schema):
    assert "model ProjectTask {" in schema


def test_document_model(schema):
    assert "model Document {" in schema


def test_project_fk_to_account(schema):
    project_section = schema[schema.index("model Project {"):schema.index("@@map(\"projects\")")]
    assert "accountId" in project_section


def test_project_fk_to_opportunity(schema):
    project_section = schema[schema.index("model Project {"):schema.index("@@map(\"projects\")")]
    assert "dealId" in project_section


def test_milestone_has_order_field(schema):
    milestone_section = schema[schema.index("model Milestone {"):schema.index("@@map(\"milestones\")")]
    assert "order" in milestone_section


def test_milestone_fk_to_phase(schema):
    milestone_section = schema[schema.index("model Milestone {"):schema.index("@@map(\"milestones\")")]
    assert "phaseId" in milestone_section
