"""Unit tests for RBAC policy layer (AUTH-7)."""
import pytest
from unittest.mock import MagicMock
from app.modules.auth.rbac import rbac, READ, CREATE, UPDATE, DELETE, ADMIN
from app.core.errors import ForbiddenError


def make_user(role: str, user_id: str = "user-001"):
    user = MagicMock()
    user.id = user_id
    role_mock = MagicMock()
    role_mock.value = role
    user.role = role_mock
    return user


class TestAbilityMatrix:
    def test_super_admin_can_do_everything(self):
        user = make_user("SUPER_ADMIN")
        assert rbac.can(user, ADMIN, "admin") is True
        assert rbac.can(user, DELETE, "leads") is True

    def test_admin_can_do_everything(self):
        user = make_user("ADMIN")
        assert rbac.can(user, DELETE, "invoices") is True

    def test_sales_rep_can_read_leads(self):
        user = make_user("SALES_REP")
        assert rbac.can(user, READ, "leads") is True

    def test_sales_rep_cannot_delete_leads(self):
        user = make_user("SALES_REP")
        assert rbac.can(user, DELETE, "leads") is False

    def test_sales_rep_cannot_access_admin(self):
        user = make_user("SALES_REP")
        assert rbac.can(user, READ, "admin") is False

    def test_viewer_can_only_read(self):
        user = make_user("VIEWER")
        assert rbac.can(user, READ, "leads") is True
        assert rbac.can(user, CREATE, "leads") is False

    def test_finance_can_manage_invoices(self):
        user = make_user("FINANCE")
        assert rbac.can(user, CREATE, "invoices") is True
        assert rbac.can(user, DELETE, "invoices") is True

    def test_support_agent_cannot_access_invoices(self):
        user = make_user("SUPPORT_AGENT")
        assert rbac.can(user, READ, "invoices") is False

    def test_marketing_can_create_leads(self):
        user = make_user("MARKETING")
        assert rbac.can(user, CREATE, "leads") is True


class TestRecordLevelOwnership:
    def test_sales_rep_can_access_own_record(self):
        user = make_user("SALES_REP", user_id="rep-1")
        record = MagicMock()
        record.ownerId = "rep-1"
        assert rbac.can(user, UPDATE, "leads", record) is True

    def test_sales_rep_blocked_from_other_record(self):
        user = make_user("SALES_REP", user_id="rep-1")
        record = MagicMock()
        record.ownerId = "rep-2"
        record.assigneeId = None
        assert rbac.can(user, UPDATE, "leads", record) is False

    def test_sales_manager_ignores_ownership(self):
        user = make_user("SALES_MANAGER", user_id="mgr-1")
        record = MagicMock()
        record.ownerId = "rep-2"
        assert rbac.can(user, UPDATE, "leads", record) is True


class TestFieldRedaction:
    def test_viewer_phone_redacted_from_leads(self):
        user = make_user("VIEWER")
        data = {"id": "1", "email": "a@b.com", "phone": "9876543210"}
        result = rbac.redact_fields(user, "leads", data)
        assert "phone" not in result
        assert "email" in result

    def test_admin_no_redaction(self):
        user = make_user("ADMIN")
        data = {"id": "1", "phone": "9876543210", "passwordHash": "hash"}
        result = rbac.redact_fields(user, "leads", data)
        assert "phone" in result

    def test_assert_can_raises_on_denied(self):
        user = make_user("VIEWER")
        with pytest.raises(ForbiddenError):
            rbac.assert_can(user, CREATE, "leads")

    def test_assert_can_passes_on_allowed(self):
        user = make_user("SUPER_ADMIN")
        rbac.assert_can(user, ADMIN, "admin")  # Should not raise
