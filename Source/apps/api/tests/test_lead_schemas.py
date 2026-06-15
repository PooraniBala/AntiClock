"""LEAD-2: Pydantic schema validation tests."""
import pytest
from pydantic import ValidationError

from app.modules.lead.schemas import (
    LeadCreateRequest,
    LeadUpdateRequest,
    LeadCaptureRequest,
    QualifyRequest,
    ConvertLeadRequest,
    MergeLeadsRequest,
    LeadScoreRuleCreate,
    LeadStatus,
    LeadSourceType,
    QualificationStage,
)


class TestLeadCreateRequest:
    def test_valid_minimal(self):
        r = LeadCreateRequest(
            first_name="Ravi",
            last_name="Sharma",
            email="ravi@example.com",
        )
        assert r.first_name == "Ravi"
        assert r.source == LeadSourceType.OTHER
        assert r.status == LeadStatus.NEW

    def test_valid_full(self):
        r = LeadCreateRequest(
            first_name="Priya",
            last_name="Singh",
            email="priya@infosys.com",
            phone="+91-9876543210",
            company="Infosys",
            job_title="CTO",
            source="WEBSITE",
            status="MQL",
            estimated_value="500000.00",
            utm_source="google",
            utm_medium="cpc",
            utm_campaign="summer2024",
        )
        assert r.company == "Infosys"
        assert r.source == LeadSourceType.WEBSITE

    def test_empty_first_name_raises(self):
        with pytest.raises(ValidationError):
            LeadCreateRequest(first_name="  ", last_name="Sharma", email="a@b.com")

    def test_invalid_email_raises(self):
        with pytest.raises(ValidationError):
            LeadCreateRequest(first_name="A", last_name="B", email="not-an-email")

    def test_invalid_source_raises(self):
        with pytest.raises(ValidationError):
            LeadCreateRequest(first_name="A", last_name="B", email="a@b.com", source="INVALID")

    def test_invalid_status_raises(self):
        with pytest.raises(ValidationError):
            LeadCreateRequest(first_name="A", last_name="B", email="a@b.com", status="UNKNOWN")


class TestLeadUpdateRequest:
    def test_all_optional(self):
        r = LeadUpdateRequest()
        assert r.first_name is None
        assert r.email is None

    def test_partial_update(self):
        r = LeadUpdateRequest(status="SQL", notes="Updated notes")
        assert r.status == LeadStatus.SQL
        assert r.notes == "Updated notes"


class TestLeadCaptureRequest:
    def test_valid(self):
        r = LeadCaptureRequest(
            first_name="Amit",
            last_name="Kumar",
            email="amit@wipro.com",
            source="REFERRAL",
            utm_source="partner",
        )
        assert r.source == LeadSourceType.REFERRAL
        assert r.utm_source == "partner"

    def test_source_required(self):
        with pytest.raises(ValidationError):
            LeadCaptureRequest(first_name="A", last_name="B", email="a@b.com")


class TestQualifyRequest:
    def test_valid(self):
        r = QualifyRequest(stage="MQL")
        assert r.stage == QualificationStage.MQL

    def test_invalid_stage(self):
        with pytest.raises(ValidationError):
            QualifyRequest(stage="INVALID_STAGE")

    def test_with_bant(self):
        r = QualifyRequest(
            stage="BANT_QUALIFIED",
            bant_budget="50L",
            bant_authority="CTO",
            bant_need="CRM upgrade",
            bant_timeline="Q3 2025",
        )
        assert r.bant_budget == "50L"


class TestLeadScoreRuleCreate:
    def test_valid(self):
        r = LeadScoreRuleCreate(
            name="Website lead bonus",
            field="source",
            operator="equals",
            value="WEBSITE",
            points=10,
        )
        assert r.points == 10

    def test_points_out_of_range(self):
        with pytest.raises(ValidationError):
            LeadScoreRuleCreate(name="X", field="f", operator="eq", value="v", points=200)

    def test_negative_points_allowed(self):
        r = LeadScoreRuleCreate(name="X", field="f", operator="eq", value="v", points=-10)
        assert r.points == -10


class TestMergeLeadsRequest:
    def test_valid(self):
        r = MergeLeadsRequest(primary_id="abc", duplicate_id="xyz")
        assert r.primary_id == "abc"
