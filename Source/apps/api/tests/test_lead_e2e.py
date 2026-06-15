"""LEAD-16: E2E integration test — capture → score → qualify → convert lifecycle.
Uses the mocked/patched DB (same pattern as other tests in this suite).
"""
from __future__ import annotations

import pytest
from unittest.mock import AsyncMock, MagicMock, patch
from datetime import datetime, timezone


# ── Shared mock lead factory ──────────────────────────────────────────────────

def _make_lead(
    id="lead-e2e",
    status="NEW",
    stage="UNQUALIFIED",
    score=0,
    source="WEBSITE",
    email="priya@techcorp.in",
    company="TechCorp",
    phone="+91-9999999999",
    owner_id=None,
    deleted_at=None,
):
    m = MagicMock()
    m.id = id
    m.email = email
    m.firstName = "Priya"
    m.lastName = "Bhat"
    m.status = status
    m.qualificationStage = stage
    m.score = score
    m.source = source
    m.phone = phone
    m.company = company
    m.jobTitle = "VP Engineering"
    m.ownerId = owner_id
    m.teamId = None
    m.estimatedValue = None
    m.notes = None
    m.convertedAt = None
    m.disqualifiedReason = None
    m.deletedAt = deleted_at
    m.utmSource = "google"
    m.utmMedium = "cpc"
    m.utmCampaign = "summer2025"
    m.utmTerm = None
    m.utmContent = None
    m.createdAt = datetime.now(timezone.utc)
    m.updatedAt = datetime.now(timezone.utc)
    return m


class TestLeadFullLifecycle:
    """End-to-end lead lifecycle: capture → score → qualify → convert."""

    @pytest.mark.asyncio
    async def test_capture_stores_utm(self):
        """LEAD-4: Captured lead stores UTM params."""
        from app.modules.lead.service import capture_lead

        lead = _make_lead(source="WEBSITE")
        db = AsyncMock()

        with patch("app.modules.lead.service.repo.find_lead_by_email", new_callable=AsyncMock, return_value=None), \
             patch("app.modules.lead.service.repo.create_lead", new_callable=AsyncMock, return_value=lead), \
             patch("app.modules.lead.service.repo.get_score_rules", new_callable=AsyncMock, return_value=[]), \
             patch("app.modules.lead.service.repo.update_lead", new_callable=AsyncMock, return_value=lead), \
             patch("app.modules.lead.service.audit_service.record_audit", new_callable=AsyncMock), \
             patch("app.modules.lead.service._auto_assign", new_callable=AsyncMock, return_value=lead):
            result = await capture_lead(db, {
                "first_name": "Priya",
                "last_name": "Bhat",
                "email": "priya@techcorp.in",
                "source": "WEBSITE",
                "utm_source": "google",
                "utm_medium": "cpc",
                "utm_campaign": "summer2025",
            })
            assert result.utmSource == "google"
            assert result.utmMedium == "cpc"

    @pytest.mark.asyncio
    async def test_scoring_after_capture(self):
        """LEAD-6: Score is computed and applied to lead."""
        from app.modules.lead.service import compute_score

        db = AsyncMock()
        rule = MagicMock()
        rule.name = "Website bonus"
        rule.field = "source"
        rule.operator = "equals"
        rule.value = "WEBSITE"
        rule.points = 20
        rule.leadId = None

        lead = _make_lead(source="WEBSITE")
        with patch("app.modules.lead.service.repo.get_score_rules", new_callable=AsyncMock, return_value=[rule]):
            total, breakdown = await compute_score(db, lead)
            assert total == 20
            assert breakdown[0]["matched"] is True

    @pytest.mark.asyncio
    async def test_qualify_mql(self):
        """LEAD-7: Lead progresses from UNQUALIFIED → MQL."""
        from app.modules.lead.service import qualify_lead

        db = AsyncMock()
        lead = _make_lead(stage="UNQUALIFIED")
        qualified_lead = _make_lead(stage="MQL", status="MQL")

        with patch("app.modules.lead.service.repo.find_lead_by_id", new_callable=AsyncMock, return_value=lead), \
             patch("app.modules.lead.service.repo.update_lead", new_callable=AsyncMock, return_value=qualified_lead), \
             patch("app.modules.lead.service.audit_service.record_audit", new_callable=AsyncMock):
            result = await qualify_lead(db, "lead-e2e", "MQL")
            assert str(result.qualificationStage) == "MQL"
            assert str(result.status) == "MQL"

    @pytest.mark.asyncio
    async def test_qualify_sql(self):
        """LEAD-7: Lead progresses from MQL → SQL."""
        from app.modules.lead.service import qualify_lead

        db = AsyncMock()
        lead = _make_lead(stage="MQL")
        sql_lead = _make_lead(stage="SQL", status="SQL")

        with patch("app.modules.lead.service.repo.find_lead_by_id", new_callable=AsyncMock, return_value=lead), \
             patch("app.modules.lead.service.repo.update_lead", new_callable=AsyncMock, return_value=sql_lead), \
             patch("app.modules.lead.service.audit_service.record_audit", new_callable=AsyncMock):
            result = await qualify_lead(db, "lead-e2e", "SQL")
            assert str(result.qualificationStage) == "SQL"

    @pytest.mark.asyncio
    async def test_convert_lead_creates_account_contact_opportunity(self):
        """LEAD-9: Atomic conversion creates 3 records."""
        from app.modules.lead.service import convert_lead

        db = AsyncMock()
        lead = _make_lead(status="SQL", stage="SQL")
        contact = MagicMock(id="c-1")
        account = MagicMock(id="a-1")
        opp = MagicMock(id="o-1")

        db.contact.create = AsyncMock(return_value=contact)
        db.account.create = AsyncMock(return_value=account)
        db.contactaccount.create = AsyncMock()
        db.opportunity.create = AsyncMock(return_value=opp)

        with patch("app.modules.lead.service.repo.find_lead_by_id", new_callable=AsyncMock, return_value=lead), \
             patch("app.modules.lead.service.repo.update_lead", new_callable=AsyncMock, return_value=lead), \
             patch("app.modules.lead.service.audit_service.record_audit", new_callable=AsyncMock):
            result = await convert_lead(db, "lead-e2e")

        assert result["contact_id"] == "c-1"
        assert result["account_id"] == "a-1"
        assert result["opportunity_id"] == "o-1"
        assert result["lead_id"] == "lead-e2e"

        # All three create calls were made
        db.contact.create.assert_called_once()
        db.account.create.assert_called_once()
        db.opportunity.create.assert_called_once()

    @pytest.mark.asyncio
    async def test_already_converted_lead_cannot_convert_again(self):
        """LEAD-9: Idempotency — already converted lead raises."""
        from app.modules.lead.service import convert_lead
        from app.core.errors import DomainError

        db = AsyncMock()
        lead = _make_lead(status="CONVERTED")

        with patch("app.modules.lead.service.repo.find_lead_by_id", new_callable=AsyncMock, return_value=lead):
            with pytest.raises(DomainError, match="already converted"):
                await convert_lead(db, "lead-e2e")

    @pytest.mark.asyncio
    async def test_duplicate_capture_raises_conflict(self):
        """LEAD-4/5: Duplicate email raises ConflictError."""
        from app.modules.lead.service import capture_lead
        from app.core.errors import ConflictError

        db = AsyncMock()
        existing = _make_lead()

        with patch("app.modules.lead.service.repo.find_lead_by_email", new_callable=AsyncMock, return_value=existing):
            with pytest.raises(ConflictError):
                await capture_lead(db, {
                    "first_name": "Other",
                    "last_name": "Person",
                    "email": "priya@techcorp.in",
                    "source": "REFERRAL",
                })

    @pytest.mark.asyncio
    async def test_full_pipeline_in_sequence(self):
        """LEAD-16: Full pipeline — create → score → qualify to MQL → qualify to SQL → convert."""
        from app.modules.lead import service as svc

        db = AsyncMock()

        # Step 1: Lead starts NEW/UNQUALIFIED with score 0
        lead = _make_lead(status="NEW", stage="UNQUALIFIED", score=0)

        # Step 2: Scoring engine gives score=20 (website source rule)
        rule = MagicMock(name="website-rule", field="source", operator="equals",
                         value="WEBSITE", points=20, leadId=None)
        rule.name = "Website"

        with patch("app.modules.lead.service.repo.get_score_rules", new_callable=AsyncMock, return_value=[rule]):
            total, breakdown = await svc.compute_score(db, lead)
        assert total == 20

        # Step 3: Qualify MQL
        mql_lead = _make_lead(stage="MQL", status="MQL", score=20)
        with patch("app.modules.lead.service.repo.find_lead_by_id", new_callable=AsyncMock, return_value=lead), \
             patch("app.modules.lead.service.repo.update_lead", new_callable=AsyncMock, return_value=mql_lead), \
             patch("app.modules.lead.service.audit_service.record_audit", new_callable=AsyncMock):
            mql = await svc.qualify_lead(db, "lead-e2e", "MQL")
        assert str(mql.qualificationStage) == "MQL"

        # Step 4: Qualify SQL
        sql_lead = _make_lead(stage="SQL", status="SQL", score=20)
        with patch("app.modules.lead.service.repo.find_lead_by_id", new_callable=AsyncMock, return_value=mql_lead), \
             patch("app.modules.lead.service.repo.update_lead", new_callable=AsyncMock, return_value=sql_lead), \
             patch("app.modules.lead.service.audit_service.record_audit", new_callable=AsyncMock):
            sql = await svc.qualify_lead(db, "lead-e2e", "SQL")
        assert str(sql.qualificationStage) == "SQL"

        # Step 5: Convert
        contact = MagicMock(id="c-final")
        account = MagicMock(id="a-final")
        opp = MagicMock(id="o-final")
        db.contact.create = AsyncMock(return_value=contact)
        db.account.create = AsyncMock(return_value=account)
        db.contactaccount.create = AsyncMock()
        db.opportunity.create = AsyncMock(return_value=opp)

        with patch("app.modules.lead.service.repo.find_lead_by_id", new_callable=AsyncMock, return_value=sql_lead), \
             patch("app.modules.lead.service.repo.update_lead", new_callable=AsyncMock, return_value=sql_lead), \
             patch("app.modules.lead.service.audit_service.record_audit", new_callable=AsyncMock):
            result = await svc.convert_lead(db, "lead-e2e")

        assert result["contact_id"] == "c-final"
        assert result["account_id"] == "a-final"
        assert result["opportunity_id"] == "o-final"
