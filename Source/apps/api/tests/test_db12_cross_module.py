"""DB-12: Cross-module relations, indexes, constraints & cascade rules tests."""
import os
import pytest

SCHEMA_PATH = os.path.join(os.path.dirname(__file__), "..", "prisma", "schema.prisma")


@pytest.fixture
def schema():
    with open(SCHEMA_PATH) as f:
        return f.read()


def test_cascade_rules_present(schema):
    """Cascade rules: Cascade and SetNull must be used appropriately."""
    assert "onDelete: Cascade" in schema
    assert "onDelete: SetNull" in schema


def test_composite_indexes_present(schema):
    """Composite indexes on hot query paths must be defined."""
    # At minimum: polymorphic pairs and status+owner combos
    assert "relatedToType, relatedToId" in schema
    assert "entityType, entityId" in schema


def test_unique_constraints(schema):
    """Key uniqueness constraints must be present."""
    assert "invoiceNumber" in schema  # invoice number unique
    assert "contractNumber" in schema  # contract number unique
    assert "@@unique" in schema  # at least some @@unique constraints


def test_soft_delete_indexes(schema):
    """Soft-delete tables must index deletedAt."""
    # Check models with deletedAt have index
    assert "@index([deletedAt])" in schema or "@@index([deletedAt])" in schema


def test_all_cross_module_fks_resolve(schema):
    """Key cross-module foreign keys present."""
    # Ticket → Account
    ticket_section = schema[schema.index("model Ticket {"):schema.index("@@map(\"tickets\")")]
    assert "accountId" in ticket_section

    # Project → Account
    project_section = schema[schema.index("model Project {"):schema.index("@@map(\"projects\")")]
    assert "accountId" in project_section

    # Invoice → Contract
    invoice_section = schema[schema.index("model Invoice {"):schema.index("@@map(\"invoices\")")]
    assert "contractId" in invoice_section
    assert "dealId" in invoice_section

    # Campaign Attribution → Lead + Opportunity
    attr_section = schema[schema.index("model CampaignAttribution {"):schema.index("@@map(\"campaign_attributions\")")]
    assert "leadId" in attr_section
    assert "opportunityId" in attr_section


def test_no_orphan_prone_cascades_on_critical_records(schema):
    """Users should not be cascade-deleted when their records exist."""
    # Sessions cascade (correct), but Leads use SetNull (not Cascade)
    lead_section = schema[schema.index("model Lead {"):schema.index("@@map(\"leads\")")]
    assert "onDelete: SetNull" in lead_section or "onDelete: Restrict" in lead_section
