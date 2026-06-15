"""CONT-2: Unit tests for Contact Pydantic schemas."""
from __future__ import annotations

import pytest
from pydantic import ValidationError

from app.modules.contact.schemas import (
    ContactCreateRequest,
    ContactUpdateRequest,
    AttachAccountRequest,
    AddRoleTagRequest,
    InteractionCreateRequest,
    ContactRoleTag,
    InteractionType,
)


class TestContactCreateRequest:
    def test_valid_minimal(self):
        req = ContactCreateRequest(first_name="Alice", last_name="Smith", email="alice@example.com")
        assert req.first_name == "Alice"
        assert req.email == "alice@example.com"

    def test_valid_full(self):
        req = ContactCreateRequest(
            first_name="Alice",
            last_name="Smith",
            email="alice@example.com",
            phone="+91-9876543210",
            mobile="+91-9876543211",
            job_title="CTO",
            department="Engineering",
            linkedin_url="https://linkedin.com/in/alice",
            notes="Important contact",
        )
        assert req.job_title == "CTO"

    def test_empty_first_name_raises(self):
        with pytest.raises(ValidationError):
            ContactCreateRequest(first_name="  ", last_name="Smith", email="alice@example.com")

    def test_empty_last_name_raises(self):
        with pytest.raises(ValidationError):
            ContactCreateRequest(first_name="Alice", last_name="", email="alice@example.com")

    def test_invalid_email_raises(self):
        with pytest.raises(ValidationError):
            ContactCreateRequest(first_name="Alice", last_name="Smith", email="not-an-email")

    def test_strips_whitespace(self):
        req = ContactCreateRequest(first_name="  Alice  ", last_name="Smith  ", email="alice@example.com")
        assert req.first_name == "Alice"
        assert req.last_name == "Smith"


class TestContactUpdateRequest:
    def test_empty_update(self):
        req = ContactUpdateRequest()
        assert req.first_name is None
        assert req.is_active is None

    def test_partial_update(self):
        req = ContactUpdateRequest(job_title="VP Engineering", is_active=False)
        assert req.job_title == "VP Engineering"
        assert req.is_active is False

    def test_invalid_email_in_update(self):
        with pytest.raises(ValidationError):
            ContactUpdateRequest(email="bad-email")


class TestAttachAccountRequest:
    def test_defaults(self):
        req = AttachAccountRequest(account_id="acc-123")
        assert req.account_id == "acc-123"
        assert req.is_primary is False
        assert req.role is None

    def test_with_primary(self):
        req = AttachAccountRequest(account_id="acc-456", is_primary=True, role="Decision Maker")
        assert req.is_primary is True
        assert req.role == "Decision Maker"


class TestAddRoleTagRequest:
    def test_valid_roles(self):
        for role in ContactRoleTag:
            req = AddRoleTagRequest(role=role)
            assert req.role == role

    def test_invalid_role_raises(self):
        with pytest.raises(ValidationError):
            AddRoleTagRequest(role="NOT_A_ROLE")


class TestInteractionCreateRequest:
    def test_valid_call(self):
        req = InteractionCreateRequest(type=InteractionType.CALL, subject="Discovery call")
        assert req.type == InteractionType.CALL
        assert req.subject == "Discovery call"

    def test_empty_subject_raises(self):
        with pytest.raises(ValidationError):
            InteractionCreateRequest(type=InteractionType.EMAIL, subject="  ")

    def test_valid_with_body(self):
        req = InteractionCreateRequest(
            type=InteractionType.NOTE,
            subject="Meeting notes",
            body="Discussed Q2 roadmap",
        )
        assert req.body == "Discussed Q2 roadmap"

    def test_invalid_type_raises(self):
        with pytest.raises(ValidationError):
            InteractionCreateRequest(type="INVALID", subject="test")
