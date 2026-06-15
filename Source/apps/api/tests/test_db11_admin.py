"""DB-11: Admin/Config, Integration & Data-management table schema tests."""
import os
import pytest

SCHEMA_PATH = os.path.join(os.path.dirname(__file__), "..", "prisma", "schema.prisma")


@pytest.fixture
def schema():
    with open(SCHEMA_PATH) as f:
        return f.read()


def test_custom_field_model(schema):
    assert "model CustomField {" in schema


def test_layout_model(schema):
    assert "model Layout {" in schema


def test_workflow_model(schema):
    assert "model Workflow {" in schema


def test_integration_connection_model(schema):
    assert "model IntegrationConnection {" in schema


def test_webhook_event_model(schema):
    assert "model WebhookEvent {" in schema


def test_consent_record_model(schema):
    assert "model ConsentRecord {" in schema


def test_recycle_bin_entry_model(schema):
    assert "model RecycleBinEntry {" in schema


def test_archive_record_model(schema):
    assert "model ArchiveRecord {" in schema


def test_integration_token_column_encrypted(schema):
    """Integration tokens should be stored encrypted (field named encryptedToken)."""
    intg_section = schema[schema.index("model IntegrationConnection {"):schema.index("@@map(\"integration_connections\")")]
    assert "encryptedToken" in intg_section


def test_consent_record_has_contact_fk(schema):
    consent_section = schema[schema.index("model ConsentRecord {"):schema.index("@@map(\"consent_records\")")]
    assert "contactId" in consent_section


def test_custom_field_unique_per_module(schema):
    cf_section = schema[schema.index("model CustomField {"):schema.index("@@map(\"custom_fields\")")]
    assert "module, fieldName" in cf_section
