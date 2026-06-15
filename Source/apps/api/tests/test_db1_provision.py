"""DB-1: PostgreSQL provisioning tests — extensions + role smoke test."""
import os
import asyncio
import pytest


REQUIRED_EXTENSIONS = {"uuid-ossp", "pgcrypto", "citext", "pg_trgm"}
DATABASE_URL = os.getenv("DATABASE_URL", "postgresql://postgres:sa@localhost:5432/crm_dev")


@pytest.mark.asyncio
async def test_extensions_present():
    """Verify all required Postgres extensions are installed in crm_dev."""
    import asyncpg  # type: ignore

    conn = await asyncpg.connect(DATABASE_URL)
    try:
        rows = await conn.fetch("SELECT extname FROM pg_extension")
        installed = {r["extname"] for r in rows}
        missing = REQUIRED_EXTENSIONS - installed
        assert not missing, f"Missing extensions: {missing}"
    finally:
        await conn.close()


@pytest.mark.asyncio
async def test_connection_smoke():
    """Prisma-style connection smoke: can query the DB."""
    import asyncpg  # type: ignore

    conn = await asyncpg.connect(DATABASE_URL)
    try:
        result = await conn.fetchval("SELECT 1")
        assert result == 1
    finally:
        await conn.close()


@pytest.mark.asyncio
async def test_crm_app_role_exists():
    """The crm_app role should exist for least-privilege access."""
    import asyncpg  # type: ignore

    conn = await asyncpg.connect(DATABASE_URL)
    try:
        count = await conn.fetchval(
            "SELECT COUNT(*) FROM pg_roles WHERE rolname = 'crm_app'"
        )
        assert count == 1, "crm_app role not found"
    finally:
        await conn.close()
