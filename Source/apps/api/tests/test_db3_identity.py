"""DB-3: Identity & access table schema tests."""
import os
import pytest

SCHEMA_PATH = os.path.join(os.path.dirname(__file__), "..", "prisma", "schema.prisma")


@pytest.fixture
def schema():
    with open(SCHEMA_PATH) as f:
        return f.read()


def test_user_model_exists(schema):
    assert "model User {" in schema


def test_role_model_exists(schema):
    assert "model Permission {" in schema


def test_team_model_exists(schema):
    assert "model Team {" in schema


def test_session_model_exists(schema):
    assert "model Session {" in schema


def test_audit_log_model_exists(schema):
    assert "model AuditLog {" in schema


def test_two_factor_secret_model_exists(schema):
    assert "model TwoFactorSecret {" in schema


def test_user_has_unique_email_citext(schema):
    """email should be citext (case-insensitive) and unique."""
    assert "@db.Citext" in schema
    # email in User should be unique
    user_section = schema[schema.index("model User {"):schema.index("@@map(\"users\")")]
    assert "email" in user_section
    assert "@unique" in user_section


def test_audit_log_has_user_relation(schema):
    assert "model AuditLog {" in schema
    audit_section = schema[schema.index("model AuditLog {"):schema.index("@@map(\"audit_logs\")")]
    assert "userId" in audit_section


def test_session_cascade_on_delete(schema):
    """Sessions must cascade-delete when user is deleted."""
    session_section = schema[schema.index("model Session {"):schema.index("@@map(\"sessions\")")]
    assert "onDelete: Cascade" in session_section
