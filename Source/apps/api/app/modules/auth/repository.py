"""Auth repository — direct Prisma access layer."""
import hashlib
from typing import Optional
from prisma import Prisma
from prisma.models import User, Session, TwoFactorSecret, AuditLog


def _hash_token(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()


async def find_user_by_email(db: Prisma, email: str) -> Optional[User]:
    return await db.user.find_first(where={"email": email, "deletedAt": None})


async def find_user_by_id(db: Prisma, user_id: str) -> Optional[User]:
    return await db.user.find_first(where={"id": user_id, "deletedAt": None})


async def create_user(
    db: Prisma,
    email: str,
    password_hash: str,
    first_name: str,
    last_name: str,
    role: str,
) -> User:
    return await db.user.create(
        data={
            "email": email,
            "passwordHash": password_hash,
            "firstName": first_name,
            "lastName": last_name,
            "role": role,
            "isActive": True,
        }
    )


async def create_session(
    db: Prisma,
    user_id: str,
    token: str,
    expires_at,
    ip_address: Optional[str] = None,
    user_agent: Optional[str] = None,
) -> Session:
    token_hash = _hash_token(token)
    return await db.session.create(
        data={
            "userId": user_id,
            "tokenHash": token_hash,
            "expiresAt": expires_at,
            "ipAddress": ip_address,
            "userAgent": user_agent,
        }
    )


async def find_session_by_token(db: Prisma, token: str) -> Optional[Session]:
    token_hash = _hash_token(token)
    return await db.session.find_first(where={"tokenHash": token_hash})


async def delete_session_by_token(db: Prisma, token: str) -> None:
    token_hash = _hash_token(token)
    await db.session.delete_many(where={"tokenHash": token_hash})


async def delete_expired_sessions(db: Prisma, user_id: str) -> None:
    from datetime import datetime, timezone
    now = datetime.now(timezone.utc)
    await db.session.delete_many(where={"userId": user_id, "expiresAt": {"lt": now}})


async def delete_sessions_for_user(db: Prisma, user_id: str) -> None:
    await db.session.delete_many(where={"userId": user_id})


async def get_two_fa_secret(db: Prisma, user_id: str) -> Optional[TwoFactorSecret]:
    return await db.twofactorsecret.find_first(where={"userId": user_id})


async def upsert_two_fa_secret(
    db: Prisma, user_id: str, encrypted_secret: str, enabled: bool
) -> TwoFactorSecret:
    existing = await db.twofactorsecret.find_first(where={"userId": user_id})
    if existing:
        return await db.twofactorsecret.update(
            where={"id": existing.id},
            data={"secret": encrypted_secret, "isEnabled": enabled},
        )
    return await db.twofactorsecret.create(
        data={"userId": user_id, "secret": encrypted_secret, "isEnabled": enabled}
    )


async def enable_two_fa(db: Prisma, user_id: str) -> None:
    from datetime import datetime, timezone
    existing = await db.twofactorsecret.find_first(where={"userId": user_id})
    if existing:
        await db.twofactorsecret.update(
            where={"id": existing.id},
            data={"isEnabled": True, "verifiedAt": datetime.now(timezone.utc)},
        )


async def disable_two_fa(db: Prisma, user_id: str) -> None:
    existing = await db.twofactorsecret.find_first(where={"userId": user_id})
    if existing:
        await db.twofactorsecret.update(
            where={"id": existing.id},
            data={"isEnabled": False},
        )


async def update_user_password(db: Prisma, user_id: str, password_hash: str) -> User:
    return await db.user.update(
        where={"id": user_id},
        data={"passwordHash": password_hash},
    )


async def write_audit_log(
    db: Prisma,
    actor_id: Optional[str],
    action: str,
    entity_type: str,
    entity_id: Optional[str],
    old_value: Optional[dict],
    new_value: Optional[dict],
    ip_address: Optional[str] = None,
) -> AuditLog:
    return await db.auditlog.create(
        data={
            "userId": actor_id,
            "action": action,
            "entityType": entity_type,
            "entityId": entity_id,
            "oldValue": old_value,
            "newValue": new_value,
            "ipAddress": ip_address,
        }
    )
