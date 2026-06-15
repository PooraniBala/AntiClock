"""FastAPI dependency injection for auth — require_auth, require_role."""
from typing import Optional
from fastapi import Depends, Request, Cookie
from prisma.models import User

from app.core.errors import UnauthorizedError, ForbiddenError
from app.db.client import get_db
from . import repository as repo
from .service import decode_token


async def get_token_from_cookie(request: Request) -> str:
    """Extract JWT from httpOnly cookie named 'access_token'."""
    token = request.cookies.get("access_token")
    if not token:
        # Also support Authorization header for API clients
        auth = request.headers.get("Authorization", "")
        if auth.startswith("Bearer "):
            token = auth[7:]
    if not token:
        raise UnauthorizedError("Authentication required")
    return token


async def require_auth(
    request: Request,
    token: str = Depends(get_token_from_cookie),
) -> User:
    """Validate JWT and return the current User. Raises 401 if invalid."""
    payload = decode_token(token)  # raises UnauthorizedError on failure
    if payload.get("type") != "access":
        raise UnauthorizedError("Invalid token type")

    user_id: str = payload.get("sub", "")
    db = get_db()
    user = await repo.find_user_by_id(db, user_id)
    if not user or not user.isActive:
        raise UnauthorizedError("User not found or inactive")
    return user


def require_role(*roles: str):
    """FastAPI dependency factory: enforces that user has one of the given roles."""
    async def _check(current_user: User = Depends(require_auth)) -> User:
        user_role = current_user.role.value if hasattr(current_user.role, "value") else str(current_user.role)
        if user_role not in roles:
            raise ForbiddenError(f"Required role(s): {', '.join(roles)}")
        return current_user
    return _check
