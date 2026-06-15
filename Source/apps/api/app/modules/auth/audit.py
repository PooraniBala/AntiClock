"""Audit logging service (AUTH-8)."""
import logging
from typing import Optional
from prisma import Prisma
from . import repository as repo

logger = logging.getLogger(__name__)


class AuditService:
    """Write structured audit log rows for every mutation. Never blocks the main operation."""

    async def record_audit(
        self,
        db: Prisma,
        actor_id: Optional[str],
        action: str,
        resource: str,
        record_id: Optional[str] = None,
        changes: Optional[dict] = None,
        ip_address: Optional[str] = None,
    ) -> None:
        """
        Record an audit event. Parameters:
        - actor_id: user performing the action (None = system)
        - action: e.g. CREATE, UPDATE, DELETE, LOGIN, LOGOUT
        - resource: entity type, e.g. "Lead", "Invoice"
        - record_id: PK of the affected record
        - changes: dict with optional "before" and "after" keys
        - ip_address: source IP
        """
        try:
            old_value = changes.get("before") if changes else None
            new_value = changes.get("after") if changes else None
            await repo.write_audit_log(
                db,
                actor_id=actor_id,
                action=action,
                entity_type=resource,
                entity_id=record_id,
                old_value=old_value,
                new_value=new_value,
                ip_address=ip_address,
            )
        except Exception as exc:
            # Audit failure must never block the primary operation
            logger.warning("AuditService.record_audit failed: %s", exc)


# Module-level singleton
audit_service = AuditService()
