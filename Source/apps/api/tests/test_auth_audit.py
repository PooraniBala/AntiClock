"""Unit tests for audit logging service (AUTH-8)."""
import pytest
import asyncio
from unittest.mock import AsyncMock, MagicMock, patch


class TestAuditService:
    def test_audit_row_written(self):
        """audit_service.record_audit calls write_audit_log."""

        async def _run():
            from app.modules.auth.audit import audit_service

            mock_db = MagicMock()
            with patch("app.modules.auth.audit.repo.write_audit_log", new_callable=AsyncMock) as mock_write:
                await audit_service.record_audit(
                    db=mock_db,
                    actor_id="user-1",
                    action="CREATE",
                    resource="Lead",
                    record_id="lead-1",
                    changes={"before": None, "after": {"name": "Test Lead"}},
                )
                mock_write.assert_called_once()
                call_kwargs = mock_write.call_args.kwargs
                assert call_kwargs["action"] == "CREATE"
                assert call_kwargs["entity_type"] == "Lead"

        asyncio.run(_run())

    def test_audit_failure_swallowed(self):
        """Audit failure does not raise — just logs a warning."""

        async def _run():
            from app.modules.auth.audit import audit_service

            mock_db = MagicMock()
            with patch("app.modules.auth.audit.repo.write_audit_log", new_callable=AsyncMock) as mock_write:
                mock_write.side_effect = Exception("DB connection lost")
                # Should NOT raise
                await audit_service.record_audit(
                    db=mock_db,
                    actor_id="user-1",
                    action="UPDATE",
                    resource="Invoice",
                    record_id="inv-1",
                )

        asyncio.run(_run())

    def test_audit_with_changes_dict(self):
        """before/after extracted correctly from changes dict."""

        async def _run():
            from app.modules.auth.audit import audit_service

            mock_db = MagicMock()
            with patch("app.modules.auth.audit.repo.write_audit_log", new_callable=AsyncMock) as mock_write:
                changes = {"before": {"status": "NEW"}, "after": {"status": "QUALIFIED"}}
                await audit_service.record_audit(
                    db=mock_db,
                    actor_id="user-1",
                    action="UPDATE",
                    resource="Lead",
                    record_id="lead-42",
                    changes=changes,
                )
                call_kwargs = mock_write.call_args.kwargs
                assert call_kwargs["old_value"] == {"status": "NEW"}
                assert call_kwargs["new_value"] == {"status": "QUALIFIED"}

        asyncio.run(_run())
