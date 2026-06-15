"""DB-4: Lead, Contact & Account table schema tests."""
import os
import pytest

SCHEMA_PATH = os.path.join(os.path.dirname(__file__), "..", "prisma", "schema.prisma")


@pytest.fixture
def schema():
    with open(SCHEMA_PATH) as f:
        return f.read()


def test_lead_model_exists(schema):
    assert "model Lead {" in schema


def test_contact_model_exists(schema):
    assert "model Contact {" in schema


def test_account_model_exists(schema):
    assert "model Account {" in schema


def test_contact_account_m2m_exists(schema):
    assert "model ContactAccount {" in schema


def test_account_self_relation(schema):
    """Account must have a parent self-relation for hierarchy."""
    account_section = schema[schema.index("model Account {"):schema.index("@@map(\"accounts\")")]
    assert "parentId" in account_section
    assert "AccountHierarchy" in account_section


def test_lead_owner_fk(schema):
    """Lead must have FK to User (owner)."""
    lead_section = schema[schema.index("model Lead {"):schema.index("@@map(\"leads\")")]
    assert "ownerId" in lead_section


def test_lead_score_rule_model(schema):
    assert "model LeadScoreRule {" in schema


def test_interaction_model(schema):
    assert "model Interaction {" in schema


def test_lead_has_soft_delete(schema):
    lead_section = schema[schema.index("model Lead {"):schema.index("@@map(\"leads\")")]
    assert "deletedAt" in lead_section
