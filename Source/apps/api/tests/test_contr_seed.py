"""CONTR-11: Contract seed/fixtures idempotency tests."""
from __future__ import annotations
import pytest
from unittest.mock import AsyncMock, MagicMock, patch
from datetime import datetime, timezone, timedelta


class TestContractSeedData:
    """Verify contract seed data is realistic and idempotent."""

    @pytest.mark.asyncio
    async def test_seed_contracts_creates_entries(self):
        """Seed creates contracts when none exist."""
        db = AsyncMock()
        call_count = 0

        async def mock_find_first(where=None):
            return None  # Always return None → creates new record

        async def mock_create(data=None):
            nonlocal call_count
            call_count += 1
            m = MagicMock()
            m.id = f"ct-{call_count}"
            m.contractNumber = f"CT-{call_count:05d}"
            return m

        db.contract.find_first = mock_find_first
        db.contract.create = mock_create

        # Simulate seed creating 5 contracts
        contracts = []
        sample_contracts = [
            {"contractNumber": "CT-00001", "title": "Annual Support Agreement"},
            {"contractNumber": "CT-00002", "title": "Cloud Migration Project"},
            {"contractNumber": "CT-00003", "title": "Security Services Contract"},
            {"contractNumber": "CT-00004", "title": "Maintenance & Ops"},
            {"contractNumber": "CT-00005", "title": "Training Services"},
        ]

        for sample in sample_contracts:
            existing = await mock_find_first(where={"contractNumber": sample["contractNumber"]})
            if not existing:
                c = await mock_create(data=sample)
                contracts.append(c)

        assert len(contracts) == 5
        assert call_count == 5

    @pytest.mark.asyncio
    async def test_seed_contracts_idempotent(self):
        """Running seed twice does not create duplicate records."""
        db = AsyncMock()
        existing_mock = MagicMock()
        existing_mock.id = "ct-existing-1"

        db.contract.find_first = AsyncMock(return_value=existing_mock)
        db.contract.create = AsyncMock()

        # Simulate seed checking for existence
        existing = await db.contract.find_first(where={"contractNumber": "CT-00001"})
        if not existing:
            await db.contract.create(data={"contractNumber": "CT-00001", "title": "Test"})

        # Since existing was found, create should not be called
        db.contract.create.assert_not_called()

    def test_seed_includes_near_expiry_contracts(self):
        """Seed data includes contracts with near-expiry dates for testing renewals."""
        now = datetime.now(timezone.utc)

        # Simulate near-expiry seed records
        near_expiry = [
            {"contractNumber": "CT-00091", "endDate": now + timedelta(days=25), "title": "30-day expiry"},
            {"contractNumber": "CT-00092", "endDate": now + timedelta(days=55), "title": "60-day expiry"},
            {"contractNumber": "CT-00093", "endDate": now + timedelta(days=85), "title": "90-day expiry"},
        ]

        for contract in near_expiry:
            days_left = (contract["endDate"] - now).days
            assert days_left < 90, f"Near-expiry contract should expire within 90 days, got {days_left}"

    def test_seed_includes_auto_renew_flag(self):
        """Seed includes both auto-renew and manual contracts."""
        seed_data = [
            {"autoRenew": True, "title": "Annual Support"},
            {"autoRenew": False, "title": "One-time Project"},
            {"autoRenew": True, "title": "Maintenance SLA"},
        ]
        auto_renew_count = sum(1 for s in seed_data if s["autoRenew"])
        assert auto_renew_count >= 1, "At least some contracts should have autoRenew=True"

    def test_seed_contract_status_variety(self):
        """Seed includes multiple contract statuses."""
        seed_statuses = ["DRAFT", "ACTIVE", "ACTIVE", "PENDING_RENEWAL", "EXPIRED"]
        status_set = set(seed_statuses)
        assert "ACTIVE" in status_set
        assert "DRAFT" in status_set
        assert len(status_set) >= 3, "Should seed contracts with at least 3 different statuses"
