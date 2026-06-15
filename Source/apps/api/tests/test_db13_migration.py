"""DB-13: Initial migration tests."""
import os
import subprocess
import pytest
import asyncio

API_DIR = os.path.join(os.path.dirname(__file__), "..")
ENV = {**os.environ, "DATABASE_URL": "postgresql://postgres:sa@localhost:5432/crm_dev"}

EXPECTED_TABLES = [
    "users", "teams", "two_factor_secrets", "sessions", "audit_logs",
    "permissions", "user_permissions",
    "leads", "lead_score_rules", "contacts", "contact_accounts", "interactions", "accounts",
    "pipelines", "stages", "opportunities", "stage_history", "products",
    "proposals", "quotes", "quote_line_items",
    "activities", "tasks", "reminders",
    "tickets", "ticket_notes", "sla_policies", "sla_trackers",
    "kb_categories", "articles", "article_ratings",
    "projects", "phases", "milestones", "project_tasks", "documents",
    "contracts", "amendments", "signatures", "invoices", "invoice_line_items", "payments",
    "campaigns", "audience_segments", "campaign_metrics", "events", "campaign_attributions",
    "notifications", "mentions", "comments", "email_templates",
    "custom_fields", "layouts", "workflows",
    "integration_connections", "webhook_events",
    "consent_records", "recycle_bin_entries", "archive_records",
    "HealthCheck",  # Original model kept its PascalCase table name
]


def test_migration_status_clean():
    """prisma migrate status must report schema is up to date."""
    result = subprocess.run(
        ["python", "-m", "prisma", "migrate", "status"],
        cwd=API_DIR,
        capture_output=True,
        text=True,
        env=ENV,
    )
    assert result.returncode == 0, f"migrate status failed:\n{result.stderr}"
    assert "up to date" in result.stdout.lower() or "Database schema is up to date" in result.stdout


@pytest.mark.asyncio
async def test_all_tables_exist():
    """Every expected table must exist in the database after migration."""
    import asyncpg  # type: ignore
    conn = await asyncpg.connect(ENV["DATABASE_URL"])
    try:
        rows = await conn.fetch(
            "SELECT tablename FROM pg_tables WHERE schemaname='public'"
        )
        db_tables = {r["tablename"] for r in rows}
        missing = [t for t in EXPECTED_TABLES if t not in db_tables]
        assert not missing, f"Tables missing from DB: {missing}"
    finally:
        await conn.close()


@pytest.mark.asyncio
async def test_migration_file_exists():
    """At least one migration SQL file must exist."""
    migrations_dir = os.path.join(API_DIR, "prisma", "migrations")
    assert os.path.isdir(migrations_dir), "migrations/ directory not found"
    migration_dirs = [
        d for d in os.listdir(migrations_dir)
        if os.path.isdir(os.path.join(migrations_dir, d)) and d != "migration_lock.toml"
    ]
    assert len(migration_dirs) >= 1, "No migration directories found"
    # Check SQL file exists
    first_migration = os.path.join(migrations_dir, migration_dirs[0], "migration.sql")
    assert os.path.isfile(first_migration), f"migration.sql not found in {migration_dirs[0]}"
