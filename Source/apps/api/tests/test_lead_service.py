"""LEAD-3/5/6/7/8/9: Lead service unit tests with mocked DB."""
from __future__ import annotations

import pytest
from unittest.mock import AsyncMock, MagicMock, patch
from decimal import Decimal


# ── Helpers ──────────────────────────────────────────────────────────────────

def _mock_lead(
    id="lead-1",
    email="ravi@tcs.com",
    first_name="Ravi",
    last_name="Sharma",
    status="NEW",
    qualification_stage="UNQUALIFIED",
    score=0,
    phone="+91-9876543210",
    company="TCS",
    job_title="CTO",
    owner_id=None,
    team_id=None,
    source="WEBSITE",
    estimated_value=None,
    converted_at=None,
    disqualified_reason=None,
    notes=None,
    deleted_at=None,
):
    lead = MagicMock()
    lead.id = id
    lead.email = email
    lead.firstName = first_name
    lead.lastName = last_name
    lead.status = status
    lead.qualificationStage = qualification_stage
    lead.score = score
    lead.phone = phone
    lead.company = company
    lead.jobTitle = job_title
    lead.ownerId = owner_id
    lead.teamId = team_id
    lead.source = source
    lead.estimatedValue = estimated_value
    lead.convertedAt = converted_at
    lead.disqualifiedReason = disqualified_reason
    lead.notes = notes
    lead.deletedAt = deleted_at
    lead.utmSource = None
    lead.utmMedium = None
    lead.utmCampaign = None
    lead.utmTerm = None
    lead.utmContent = None
    return lead


def _mock_rule(name="Website bonus", field="source", operator="equals", value="WEBSITE", points=10, is_active=True):
    r = MagicMock()
    r.name = name
    r.field = field
    r.operator = operator
    r.value = value
    r.points = points
    r.isActive = is_active
    r.leadId = None
    r.id = "rule-1"
    return r


# ── LEAD-6: Scoring engine ────────────────────────────────────────────────────

class TestScoringEngine:
    @pytest.mark.asyncio
    async def test_zero_rules_gives_zero(self):
        from app.modules.lead.service import compute_score
        db = AsyncMock()
        with patch("app.modules.lead.service.repo.get_score_rules", new_callable=AsyncMock, return_value=[]):
            lead = _mock_lead(source="WEBSITE")
            total, breakdown = await compute_score(db, lead)
            assert total == 0
            assert breakdown == []

    @pytest.mark.asyncio
    async def test_matching_rule_adds_points(self):
        from app.modules.lead.service import compute_score
        db = AsyncMock()
        rule = _mock_rule(field="source", operator="equals", value="WEBSITE", points=20)
        with patch("app.modules.lead.service.repo.get_score_rules", new_callable=AsyncMock, return_value=[rule]):
            lead = _mock_lead(source="WEBSITE")
            total, breakdown = await compute_score(db, lead)
            assert total == 20
            assert breakdown[0]["matched"] is True

    @pytest.mark.asyncio
    async def test_non_matching_rule_gives_zero_points(self):
        from app.modules.lead.service import compute_score
        db = AsyncMock()
        rule = _mock_rule(field="source", operator="equals", value="REFERRAL", points=15)
        with patch("app.modules.lead.service.repo.get_score_rules", new_callable=AsyncMock, return_value=[rule]):
            lead = _mock_lead(source="WEBSITE")
            total, breakdown = await compute_score(db, lead)
            assert total == 0
            assert breakdown[0]["matched"] is False

    @pytest.mark.asyncio
    async def test_multiple_rules_sum(self):
        from app.modules.lead.service import compute_score
        db = AsyncMock()
        rules = [
            _mock_rule("R1", "source", "equals", "WEBSITE", 10),
            _mock_rule("R2", "jobTitle", "contains", "CTO", 25),
        ]
        with patch("app.modules.lead.service.repo.get_score_rules", new_callable=AsyncMock, return_value=rules):
            lead = _mock_lead(source="WEBSITE", job_title="CTO")
            total, breakdown = await compute_score(db, lead)
            assert total == 35

    @pytest.mark.asyncio
    async def test_score_capped_at_100(self):
        from app.modules.lead.service import compute_score
        db = AsyncMock()
        rules = [
            _mock_rule("R1", "source", "equals", "WEBSITE", 60),
            _mock_rule("R2", "jobTitle", "contains", "CTO", 60),
        ]
        with patch("app.modules.lead.service.repo.get_score_rules", new_callable=AsyncMock, return_value=rules):
            lead = _mock_lead(source="WEBSITE", job_title="CTO")
            total, _ = await compute_score(db, lead)
            assert total == 100

    @pytest.mark.asyncio
    async def test_missing_field_does_not_crash(self):
        from app.modules.lead.service import compute_score
        db = AsyncMock()
        rule = _mock_rule(field="phone", operator="equals", value="123", points=5)
        with patch("app.modules.lead.service.repo.get_score_rules", new_callable=AsyncMock, return_value=[rule]):
            lead = _mock_lead(phone=None)
            lead.phone = None
            # Patch the dict to simulate missing field
            total, breakdown = await compute_score(db, lead)
            assert isinstance(total, int)

    def test_evaluate_rule_operators(self):
        from app.modules.lead.service import _evaluate_rule
        assert _evaluate_rule("equals", "WEBSITE", "website") is True
        assert _evaluate_rule("contains", "CTO Sales", "cto") is True
        assert _evaluate_rule("not_equals", "A", "B") is True
        assert _evaluate_rule("gt", "10", "5") is True
        assert _evaluate_rule("lt", "3", "5") is True
        assert _evaluate_rule("gt", "abc", "5") is False
        assert _evaluate_rule("unknown_op", "x", "y") is False


# ── LEAD-7: Qualification transitions ────────────────────────────────────────

class TestQualification:
    @pytest.mark.asyncio
    async def test_valid_transition_unqualified_to_mql(self):
        from app.modules.lead.service import qualify_lead
        from unittest.mock import AsyncMock, patch

        db = AsyncMock()
        lead = _mock_lead(qualification_stage="UNQUALIFIED")
        updated_lead = _mock_lead(qualification_stage="MQL", status="MQL")

        with patch("app.modules.lead.service.repo.find_lead_by_id", new_callable=AsyncMock, return_value=lead), \
             patch("app.modules.lead.service.repo.update_lead", new_callable=AsyncMock, return_value=updated_lead), \
             patch("app.modules.lead.service.audit_service.record_audit", new_callable=AsyncMock):
            result = await qualify_lead(db, "lead-1", "MQL")
            assert str(result.qualificationStage) == "MQL"

    @pytest.mark.asyncio
    async def test_invalid_transition_raises(self):
        from app.modules.lead.service import qualify_lead
        from app.core.errors import DomainError

        db = AsyncMock()
        lead = _mock_lead(qualification_stage="BANT_QUALIFIED")

        with patch("app.modules.lead.service.repo.find_lead_by_id", new_callable=AsyncMock, return_value=lead):
            with pytest.raises(DomainError):
                await qualify_lead(db, "lead-1", "MQL")

    def test_all_transitions_valid(self):
        from app.modules.lead.service import VALID_TRANSITIONS
        # All stages have defined transitions
        for stage in ["UNQUALIFIED", "MQL", "SQL", "BANT_QUALIFIED"]:
            assert stage in VALID_TRANSITIONS
            assert isinstance(VALID_TRANSITIONS[stage], list)


# ── LEAD-5: Duplicate detection & merge ─────────────────────────────────────

class TestDuplicateDetection:
    @pytest.mark.asyncio
    async def test_find_duplicates_excludes_self(self):
        from app.modules.lead.service import find_duplicates
        lead = _mock_lead(id="lead-1")
        dupe = _mock_lead(id="lead-2", email="ravi@tcs.com")

        with patch("app.modules.lead.service.repo.find_lead_by_id", new_callable=AsyncMock, return_value=lead), \
             patch("app.modules.lead.service.repo.find_duplicates", new_callable=AsyncMock, return_value=[lead, dupe]):
            db = AsyncMock()
            result = await find_duplicates(db, "lead-1")
            ids = [str(d.id) for d in result]
            assert "lead-1" not in ids
            assert "lead-2" in ids

    @pytest.mark.asyncio
    async def test_merge_soft_deletes_duplicate(self):
        from app.modules.lead.service import merge_leads
        primary = _mock_lead(id="lead-1", phone=None, company=None)
        dupe = _mock_lead(id="lead-2", phone="+91-9999", company="TCS")

        with patch("app.modules.lead.service.repo.find_lead_by_id", new_callable=AsyncMock, side_effect=[primary, dupe]), \
             patch("app.modules.lead.service.repo.update_lead", new_callable=AsyncMock, return_value=primary) as mock_update, \
             patch("app.modules.lead.service.repo.soft_delete_lead", new_callable=AsyncMock) as mock_delete, \
             patch("app.modules.lead.service.audit_service.record_audit", new_callable=AsyncMock):
            db = AsyncMock()
            await merge_leads(db, "lead-1", "lead-2")
            mock_delete.assert_called_once()


# ── LEAD-8: Round-robin assignment ───────────────────────────────────────────

class TestAutoAssignment:
    @pytest.mark.asyncio
    async def test_round_robin_cycles(self):
        from app.modules.lead import service as svc
        # Reset the pointer
        svc._rr_pointer.clear()

        db = AsyncMock()
        team = MagicMock()
        team.id = "team-1"

        users = [MagicMock(id=f"user-{i}") for i in range(3)]
        db.team.find_first = AsyncMock(return_value=team)
        db.user.find_many = AsyncMock(return_value=users)

        lead = _mock_lead(owner_id=None)
        updated = MagicMock()

        with patch("app.modules.lead.service.repo.update_lead", new_callable=AsyncMock, return_value=updated):
            await svc._auto_assign(db, lead)
            await svc._auto_assign(db, lead)
            await svc._auto_assign(db, lead)
            # 4th call should wrap around to user-0 again
            await svc._auto_assign(db, lead)

        assert svc._rr_pointer.get("team-1") == 4

    @pytest.mark.asyncio
    async def test_auto_assign_skips_if_already_owned(self):
        from app.modules.lead.service import _auto_assign
        db = AsyncMock()
        lead = _mock_lead(owner_id="existing-owner")
        result = await _auto_assign(db, lead)
        assert result is lead  # unchanged


# ── LEAD-9: Conversion ────────────────────────────────────────────────────────

class TestLeadConversion:
    @pytest.mark.asyncio
    async def test_convert_creates_three_records(self):
        from app.modules.lead.service import convert_lead
        lead = _mock_lead(status="NEW", company="TCS")
        contact = MagicMock(id="contact-1")
        account = MagicMock(id="account-1")
        opp = MagicMock(id="opp-1")

        db = AsyncMock()
        db.contact.create = AsyncMock(return_value=contact)
        db.account.create = AsyncMock(return_value=account)
        db.contactaccount.create = AsyncMock()
        db.opportunity.create = AsyncMock(return_value=opp)

        with patch("app.modules.lead.service.repo.find_lead_by_id", new_callable=AsyncMock, return_value=lead), \
             patch("app.modules.lead.service.repo.update_lead", new_callable=AsyncMock, return_value=lead), \
             patch("app.modules.lead.service.audit_service.record_audit", new_callable=AsyncMock):
            result = await convert_lead(db, "lead-1")
            assert result["contact_id"] == "contact-1"
            assert result["account_id"] == "account-1"
            assert result["opportunity_id"] == "opp-1"

    @pytest.mark.asyncio
    async def test_convert_already_converted_raises(self):
        from app.modules.lead.service import convert_lead
        from app.core.errors import DomainError
        lead = _mock_lead(status="CONVERTED")

        db = AsyncMock()
        with patch("app.modules.lead.service.repo.find_lead_by_id", new_callable=AsyncMock, return_value=lead):
            with pytest.raises(DomainError):
                await convert_lead(db, "lead-1")
