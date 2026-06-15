"""DB-2: Prisma schema foundation tests — validate schema, enums."""
import subprocess
import os
import pytest

API_DIR = os.path.join(os.path.dirname(__file__), "..")
ENV = {**os.environ, "DATABASE_URL": "postgresql://postgres:sa@localhost:5432/crm_dev"}


def test_prisma_validate():
    """Schema must pass prisma validate."""
    result = subprocess.run(
        ["python", "-m", "prisma", "validate"],
        cwd=API_DIR,
        capture_output=True,
        text=True,
        env=ENV,
    )
    assert result.returncode == 0, f"prisma validate failed:\n{result.stderr}"


def test_schema_has_enums():
    """Schema file must define key enums."""
    schema_path = os.path.join(API_DIR, "prisma", "schema.prisma")
    with open(schema_path) as f:
        schema = f.read()

    required_enums = [
        "enum UserRole",
        "enum LeadStatus",
        "enum LeadSourceType",
        "enum DealStage",
        "enum TicketCategory",
        "enum TicketPriority",
        "enum TicketChannel",
        "enum ProjectStatus",
        "enum InvoiceStatus",
        "enum ContractStatus",
        "enum CampaignType",
        "enum AccountTier",
        "enum NotificationType",
    ]
    missing = [e for e in required_enums if e not in schema]
    assert not missing, f"Missing enums in schema: {missing}"


def test_schema_convention_fields():
    """Every major model should have id, createdAt, updatedAt."""
    schema_path = os.path.join(API_DIR, "prisma", "schema.prisma")
    with open(schema_path) as f:
        schema = f.read()

    # Key models that must follow convention
    key_models = ["model User", "model Lead", "model Account", "model Ticket", "model Invoice"]
    for model in key_models:
        assert model in schema, f"{model} not found in schema"

    # Convention fields present in schema overall
    assert "createdAt" in schema
    assert "updatedAt" in schema
    assert "deletedAt" in schema  # soft-delete
    assert "gen_random_uuid()" in schema  # UUID pk convention
