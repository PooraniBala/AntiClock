"""Tests for Project seed/fixture idempotency (PROJ-14)."""
import pytest
from unittest.mock import AsyncMock, MagicMock


@pytest.mark.asyncio
async def test_seed_projects_idempotent():
    """seed_projects should find existing or create; no duplicates."""
    db = MagicMock()

    def make_project(name):
        p = MagicMock()
        p.id = f"proj-{name.lower().replace(' ', '-')}"
        p.name = name
        return p

    account_map = {
        "Infosys Limited": "acct-infosys",
        "TCS (Tata Consultancy Services)": "acct-tcs",
    }

    # First run: project not found → create
    db.project = MagicMock()
    db.project.find_first = AsyncMock(return_value=None)

    created_projects = []

    async def create_project(data):
        p = make_project(data["name"])
        created_projects.append(p)
        return p

    db.project.create = AsyncMock(side_effect=create_project)

    # Phase and milestone create
    def make_phase(data):
        ph = MagicMock()
        ph.id = "phase-1"
        return ph

    def make_milestone(data):
        m = MagicMock()
        m.id = "ms-1"
        return m

    db.phase = MagicMock()
    db.phase.create = AsyncMock(side_effect=lambda data: make_phase(data))

    db.milestone = MagicMock()
    db.milestone.create = AsyncMock(side_effect=lambda data: make_milestone(data))

    import sys, os
    sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "prisma"))
    import importlib
    seed_mod = importlib.import_module("seed")

    project_ids = await seed_mod.seed_projects(db, account_map)

    assert len(project_ids) == 2
    assert db.project.create.call_count == 2


@pytest.mark.asyncio
async def test_seed_projects_idempotent_existing():
    """seed_projects returns existing project IDs without creating duplicates."""
    db = MagicMock()

    existing_project = MagicMock()
    existing_project.id = "proj-existing"

    account_map = {
        "Infosys Limited": "acct-infosys",
        "TCS (Tata Consultancy Services)": "acct-tcs",
    }

    # All projects already exist
    db.project = MagicMock()
    db.project.find_first = AsyncMock(return_value=existing_project)
    db.project.create = AsyncMock()

    import sys, os
    sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "prisma"))
    import importlib
    seed_mod = importlib.import_module("seed")

    project_ids = await seed_mod.seed_projects(db, account_map)

    assert len(project_ids) == 2
    assert all(pid == "proj-existing" for pid in project_ids)
    db.project.create.assert_not_called()
