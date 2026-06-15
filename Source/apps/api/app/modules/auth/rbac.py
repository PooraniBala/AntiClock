"""RBAC policy layer — field-level and record-level permission checks (AUTH-7)."""
from typing import Optional, Any
from prisma.models import User

# Action constants
READ = "read"
CREATE = "create"
UPDATE = "update"
DELETE = "delete"
EXPORT = "export"
ADMIN = "admin"

# Role constants
SUPER_ADMIN = "SUPER_ADMIN"
ADMIN_ROLE = "ADMIN"
SALES_MANAGER = "SALES_MANAGER"
SALES_REP = "SALES_REP"
SUPPORT_AGENT = "SUPPORT_AGENT"
SUPPORT_MANAGER = "SUPPORT_MANAGER"
PROJECT_MANAGER = "PROJECT_MANAGER"
FINANCE = "FINANCE"
MARKETING = "MARKETING"
VIEWER = "VIEWER"

# Central ability matrix: role -> module -> set of allowed actions
ABILITY_MATRIX: dict[str, dict[str, set[str]]] = {
    SUPER_ADMIN: {
        "*": {READ, CREATE, UPDATE, DELETE, EXPORT, ADMIN},
    },
    ADMIN_ROLE: {
        "*": {READ, CREATE, UPDATE, DELETE, EXPORT, ADMIN},
    },
    SALES_MANAGER: {
        "leads": {READ, CREATE, UPDATE, DELETE, EXPORT},
        "contacts": {READ, CREATE, UPDATE, DELETE, EXPORT},
        "accounts": {READ, CREATE, UPDATE, DELETE, EXPORT},
        "pipeline": {READ, CREATE, UPDATE, DELETE, EXPORT},
        "activities": {READ, CREATE, UPDATE, DELETE},
        "reports": {READ, EXPORT},
        "admin": set(),
    },
    SALES_REP: {
        "leads": {READ, CREATE, UPDATE},
        "contacts": {READ, CREATE, UPDATE},
        "accounts": {READ, CREATE, UPDATE},
        "pipeline": {READ, CREATE, UPDATE},
        "activities": {READ, CREATE, UPDATE},
        "reports": {READ},
        "admin": set(),
    },
    SUPPORT_MANAGER: {
        "tickets": {READ, CREATE, UPDATE, DELETE, EXPORT},
        "sla": {READ, CREATE, UPDATE, DELETE},
        "kb": {READ, CREATE, UPDATE, DELETE},
        "contacts": {READ},
        "reports": {READ, EXPORT},
        "admin": set(),
    },
    SUPPORT_AGENT: {
        "tickets": {READ, CREATE, UPDATE},
        "sla": {READ},
        "kb": {READ, CREATE, UPDATE},
        "contacts": {READ},
        "reports": {READ},
        "admin": set(),
    },
    PROJECT_MANAGER: {
        "projects": {READ, CREATE, UPDATE, DELETE},
        "activities": {READ, CREATE, UPDATE},
        "contracts": {READ},
        "reports": {READ, EXPORT},
        "admin": set(),
    },
    FINANCE: {
        "invoices": {READ, CREATE, UPDATE, DELETE, EXPORT},
        "contracts": {READ, CREATE, UPDATE},
        "reports": {READ, EXPORT},
        "admin": set(),
    },
    MARKETING: {
        "campaigns": {READ, CREATE, UPDATE, DELETE, EXPORT},
        "leads": {READ, CREATE},
        "contacts": {READ},
        "reports": {READ, EXPORT},
        "admin": set(),
    },
    VIEWER: {
        "leads": {READ},
        "contacts": {READ},
        "accounts": {READ},
        "pipeline": {READ},
        "tickets": {READ},
        "projects": {READ},
        "reports": {READ},
        "admin": set(),
    },
}

# Field-level restrictions: role -> module -> fields that are hidden/redacted
FIELD_RESTRICTIONS: dict[str, dict[str, set[str]]] = {
    VIEWER: {
        "leads": {"passwordHash", "phone"},
        "contacts": {"phone"},
    },
    SALES_REP: {
        "leads": {"passwordHash"},
    },
}


class RBACPolicy:
    """Central RBAC policy checker."""

    def can(
        self,
        user: User,
        action: str,
        resource: str,
        record: Optional[Any] = None,
    ) -> bool:
        """Check if user can perform action on resource (optionally: on a specific record)."""
        role = user.role.value if hasattr(user.role, "value") else str(user.role)
        matrix = ABILITY_MATRIX.get(role, {})

        # Wildcard role (SUPER_ADMIN / ADMIN)
        if "*" in matrix and action in matrix["*"]:
            return True

        allowed_actions = matrix.get(resource, set())
        if action not in allowed_actions:
            return False

        # Record-level: ownership check for SALES_REP on leads/contacts/pipeline
        if record is not None and role == SALES_REP:
            owner_id = getattr(record, "ownerId", None) or getattr(record, "assigneeId", None)
            if owner_id and str(owner_id) != str(user.id):
                return False

        return True

    def redact_fields(
        self,
        user: User,
        resource: str,
        data: dict,
    ) -> dict:
        """Remove restricted fields from a dict based on role."""
        role = user.role.value if hasattr(user.role, "value") else str(user.role)
        restrictions = FIELD_RESTRICTIONS.get(role, {}).get(resource, set())
        return {k: v for k, v in data.items() if k not in restrictions}

    def assert_can(
        self,
        user: User,
        action: str,
        resource: str,
        record: Optional[Any] = None,
    ) -> None:
        """Like can() but raises ForbiddenError instead of returning False."""
        from app.core.errors import ForbiddenError
        if not self.can(user, action, resource, record):
            raise ForbiddenError(f"Not allowed to {action} on {resource}")


# Singleton
rbac = RBACPolicy()
