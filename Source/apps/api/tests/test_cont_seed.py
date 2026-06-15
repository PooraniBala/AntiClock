"""CONT-10: Seed/fixtures idempotency tests."""
from __future__ import annotations

import pytest
from unittest.mock import AsyncMock, MagicMock, patch


class TestContactSeedData:
    """Verify seed_contacts is idempotent and seeds realistic data."""

    @pytest.mark.asyncio
    async def test_seed_contacts_creates_entries(self):
        """seed_contacts creates contacts when none exist."""
        from prisma.seed import seed_contacts  # type: ignore[import]

        db = AsyncMock()
        account_map = {
            "Infosys Limited": "acc-1",
            "TCS (Tata Consultancy Services)": "acc-2",
            "Wipro Technologies": "acc-3",
            "HCL Technologies": "acc-4",
            "Mphasis Solutions": "acc-5",
        }

        call_count = 0

        async def mock_find_first(where=None):
            return None  # Always return None → creates new record

        async def mock_create(data=None):
            nonlocal call_count
            call_count += 1
            m = MagicMock()
            m.id = f"cont-{call_count}"
            return m

        db.contact.find_first = mock_find_first
        db.contact.create = mock_create
        db.contactaccount.create = AsyncMock()

        with patch("builtins.print"):
            contact_map = await seed_contacts(db, account_map)

        assert len(contact_map) >= 5, "Should seed at least 5 contacts"

    @pytest.mark.asyncio
    async def test_seed_contacts_idempotent(self):
        """Running seed twice does not create duplicate records."""
        from prisma.seed import seed_contacts  # type: ignore[import]

        db = AsyncMock()
        account_map = {"Infosys Limited": "acc-1"}

        existing = MagicMock()
        existing.id = "cont-existing-1"

        db.contact.find_first = AsyncMock(return_value=existing)
        db.contact.create = AsyncMock()
        db.contactaccount.create = AsyncMock()

        with patch("builtins.print"):
            contact_map = await seed_contacts(db, account_map)

        db.contact.create.assert_not_called()
        assert all(v == "cont-existing-1" for v in contact_map.values())

    def test_seed_data_coverage(self):
        """Seed covers Indian IT company contacts with realistic fields."""
        # Validate that the seed function exists and covers required fields
        from prisma import seed as seed_module  # type: ignore[import]
        import inspect
        src = inspect.getsource(seed_module.seed_contacts)
        assert "firstName" in src
        assert "email" in src
        assert "jobTitle" in src
        assert "accountName" in src or "accountId" in src or "contactaccount" in src
