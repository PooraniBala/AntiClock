"""Unit tests for Project module Pydantic schemas (PROJ-2)."""
import pytest
from decimal import Decimal
from datetime import datetime, timezone

from app.modules.project.schemas import (
    ProjectCreate,
    ProjectUpdate,
    ProjectOut,
    ProjectStatusEnum,
    PhaseCreate,
    PhaseOut,
    MilestoneCreate,
    MilestoneOut,
    MilestoneStatusEnum,
    ProjectTaskCreate,
    ProjectTaskOut,
    TaskStatusEnum,
    TaskPriorityEnum,
    DocumentCreate,
    DocumentOut,
)


class TestProjectSchema:
    def test_create_minimal(self):
        p = ProjectCreate(name="Alpha")
        assert p.name == "Alpha"
        assert p.status == ProjectStatusEnum.PLANNING

    def test_create_full(self):
        p = ProjectCreate(
            name="Beta",
            description="Desc",
            status=ProjectStatusEnum.ACTIVE,
            budget=Decimal("100000"),
            accountId="acc-1",
        )
        assert p.status == ProjectStatusEnum.ACTIVE
        assert p.budget == Decimal("100000")

    def test_create_invalid_name(self):
        with pytest.raises(Exception):
            ProjectCreate(name="")

    def test_update_partial(self):
        u = ProjectUpdate(status=ProjectStatusEnum.ON_HOLD)
        assert u.status == ProjectStatusEnum.ON_HOLD
        assert u.name is None

    def test_out_from_attributes(self):
        now = datetime.now(timezone.utc)
        p = ProjectOut(
            id="proj-1",
            name="Test",
            description=None,
            status="PLANNING",
            startDate=None,
            endDate=None,
            budget=None,
            budgetSpent=None,
            healthScore=50,
            accountId=None,
            dealId=None,
            createdAt=now,
            updatedAt=now,
        )
        assert p.id == "proj-1"
        assert p.healthScore == 50


class TestPhaseSchema:
    def test_create_phase(self):
        ph = PhaseCreate(name="Design", order=1)
        assert ph.order == 1
        assert ph.status == MilestoneStatusEnum.PENDING

    def test_order_non_negative(self):
        with pytest.raises(Exception):
            PhaseCreate(name="Bad", order=-1)


class TestMilestoneSchema:
    def test_create_milestone(self):
        m = MilestoneCreate(name="MVP Release")
        assert m.status == MilestoneStatusEnum.PENDING
        assert m.order == 0

    def test_order_default(self):
        m = MilestoneCreate(name="X", order=5)
        assert m.order == 5


class TestProjectTaskSchema:
    def test_create_task(self):
        t = ProjectTaskCreate(title="Implement API")
        assert t.status == TaskStatusEnum.TODO
        assert t.priority == TaskPriorityEnum.MEDIUM

    def test_create_with_effort(self):
        t = ProjectTaskCreate(title="Design", effortHours=Decimal("8.5"))
        assert t.effortHours == Decimal("8.5")

    def test_invalid_empty_title(self):
        with pytest.raises(Exception):
            ProjectTaskCreate(title="")


class TestDocumentSchema:
    def test_create_document(self):
        d = DocumentCreate(name="SOW.pdf", fileUrl="https://cdn.example.com/sow.pdf")
        assert d.name == "SOW.pdf"

    def test_empty_url(self):
        with pytest.raises(Exception):
            DocumentCreate(name="X", fileUrl="")
