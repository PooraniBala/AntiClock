"""Auth service — business logic layer."""
import secrets
import base64
import logging
from datetime import datetime, timedelta, timezone
from typing import Optional, Tuple

import bcrypt
import jwt
import pyotp
from cryptography.fernet import Fernet

from app.core.config import get_settings
from app.core.errors import UnauthorizedError, ConflictError, DomainError
from prisma import Prisma
from prisma.models import User

from . import repository as repo

logger = logging.getLogger(__name__)

# In-memory token stores (reset/email verify) — in production use Redis or DB
_reset_tokens: dict[str, Tuple[str, datetime]] = {}  # token -> (user_id, expiry)
_email_verify_tokens: dict[str, Tuple[str, datetime]] = {}  # token -> (user_id, expiry)


def _get_fernet() -> Fernet:
    """Return a Fernet instance for encrypting TOTP secrets."""
    settings = get_settings()
    # Derive 32-byte key from secret_key
    import hashlib
    key_bytes = hashlib.sha256(settings.secret_key.encode()).digest()
    return Fernet(base64.urlsafe_b64encode(key_bytes))


def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode(), bcrypt.gensalt()).decode()


def verify_password(plain: str, hashed: str) -> bool:
    return bcrypt.checkpw(plain.encode(), hashed.encode())


def create_access_token(user_id: str, role: str, expire_minutes: Optional[int] = None) -> Tuple[str, datetime]:
    settings = get_settings()
    minutes = expire_minutes if expire_minutes is not None else settings.access_token_expire_minutes
    expires = datetime.now(timezone.utc) + timedelta(minutes=minutes)
    payload = {
        "sub": user_id,
        "role": role,
        "exp": expires,
        "iat": datetime.now(timezone.utc),
        "type": "access",
    }
    token = jwt.encode(payload, settings.secret_key, algorithm="HS256")
    return token, expires


def create_refresh_token(user_id: str) -> Tuple[str, datetime]:
    """Refresh tokens: 7-day opaque JWT."""
    settings = get_settings()
    expires = datetime.now(timezone.utc) + timedelta(days=7)
    payload = {
        "sub": user_id,
        "exp": expires,
        "iat": datetime.now(timezone.utc),
        "type": "refresh",
        "jti": secrets.token_hex(16),
    }
    token = jwt.encode(payload, settings.secret_key, algorithm="HS256")
    return token, expires


def decode_token(token: str) -> dict:
    """Decode and validate JWT. Raises UnauthorizedError if invalid."""
    settings = get_settings()
    try:
        payload = jwt.decode(token, settings.secret_key, algorithms=["HS256"])
        return payload
    except jwt.ExpiredSignatureError:
        raise UnauthorizedError("Token expired")
    except jwt.InvalidTokenError:
        raise UnauthorizedError("Invalid token")


def encrypt_totp_secret(secret: str) -> str:
    fernet = _get_fernet()
    return fernet.encrypt(secret.encode()).decode()


def decrypt_totp_secret(encrypted: str) -> str:
    fernet = _get_fernet()
    return fernet.decrypt(encrypted.encode()).decode()


def _user_to_dict(user: User, two_fa_enabled: bool = False) -> dict:
    return {
        "id": str(user.id),
        "email": user.email,
        "first_name": user.firstName,
        "last_name": user.lastName,
        "role": user.role.value if hasattr(user.role, "value") else str(user.role),
        "is_active": user.isActive,
        "two_fa_enabled": two_fa_enabled,
        "created_at": user.createdAt,
    }


async def register(
    db: Prisma, email: str, password: str, first_name: str, last_name: str, role: str
) -> dict:
    existing = await repo.find_user_by_email(db, email)
    if existing:
        raise ConflictError("Email already registered")
    pw_hash = hash_password(password)
    user = await repo.create_user(db, email, pw_hash, first_name, last_name, role)
    # Audit
    await _safe_audit(db, str(user.id), "REGISTER", "User", str(user.id), None, {"email": email, "role": role})
    return _user_to_dict(user)


async def login(
    db: Prisma,
    email: str,
    password: str,
    totp_code: Optional[str],
    ip_address: Optional[str] = None,
    user_agent: Optional[str] = None,
) -> Tuple[str, str, dict]:
    """Returns (access_token, refresh_token, user_dict). Raises on failure."""
    user = await repo.find_user_by_email(db, email)
    if not user or not verify_password(password, user.passwordHash):
        raise UnauthorizedError("Invalid credentials")
    if not user.isActive:
        raise UnauthorizedError("Account is disabled")

    # 2FA check
    twofa = await repo.get_two_fa_secret(db, str(user.id))
    if twofa and twofa.isEnabled:
        if not totp_code:
            raise DomainError("2FA code required", status_code=202)
        plaintext_secret = decrypt_totp_secret(twofa.secret)
        totp = pyotp.TOTP(plaintext_secret)
        if not totp.verify(totp_code, valid_window=1):
            raise UnauthorizedError("Invalid 2FA code")

    access_token, access_exp = create_access_token(str(user.id), str(user.role))
    refresh_token, refresh_exp = create_refresh_token(str(user.id))

    # Store access token session (for logout/revocation)
    await repo.create_session(db, str(user.id), access_token, access_exp, ip_address, user_agent)
    # Store refresh token session separately
    await repo.create_session(db, str(user.id), refresh_token, refresh_exp, ip_address, user_agent)

    await db.user.update(where={"id": str(user.id)}, data={"lastLoginAt": datetime.now(timezone.utc)})
    await _safe_audit(db, str(user.id), "LOGIN", "User", str(user.id), None, {"email": email}, ip_address)

    two_fa_enabled = twofa.isEnabled if twofa else False
    return access_token, refresh_token, _user_to_dict(user, two_fa_enabled)


async def logout(db: Prisma, access_token: str, user_id: str) -> None:
    await repo.delete_session_by_token(db, access_token)
    await _safe_audit(db, user_id, "LOGOUT", "User", user_id, None, None)


async def get_current_user_dict(db: Prisma, user_id: str) -> dict:
    user = await repo.find_user_by_id(db, user_id)
    if not user:
        raise UnauthorizedError("User not found")
    twofa = await repo.get_two_fa_secret(db, user_id)
    two_fa_enabled = twofa.isEnabled if twofa else False
    return _user_to_dict(user, two_fa_enabled)


async def refresh_access_token(db: Prisma, refresh_token: str) -> Tuple[str, datetime]:
    """Validate refresh token and issue a new access token."""
    try:
        payload = decode_token(refresh_token)
    except UnauthorizedError:
        raise UnauthorizedError("Invalid or expired refresh token")

    if payload.get("type") != "refresh":
        raise UnauthorizedError("Not a refresh token")

    # Verify session still exists
    session = await repo.find_session_by_token(db, refresh_token)
    if not session:
        raise UnauthorizedError("Refresh token revoked")

    now = datetime.now(timezone.utc)
    if session.expiresAt.replace(tzinfo=timezone.utc) < now:
        raise UnauthorizedError("Refresh token expired")

    user_id = payload["sub"]
    user = await repo.find_user_by_id(db, user_id)
    if not user or not user.isActive:
        raise UnauthorizedError("User not found or disabled")

    new_access_token, new_exp = create_access_token(user_id, str(user.role))
    # Store new access session
    await repo.create_session(db, user_id, new_access_token, new_exp)
    return new_access_token, new_exp


# ── 2FA ───────────────────────────────────────────────────────────────────────

async def enroll_2fa(db: Prisma, user_id: str) -> Tuple[str, str]:
    """Generate TOTP secret, encrypt it, store it (disabled until verified). Return (secret, otpauth_uri)."""
    user = await repo.find_user_by_id(db, user_id)
    if not user:
        raise UnauthorizedError("User not found")
    raw_secret = pyotp.random_base32()
    encrypted = encrypt_totp_secret(raw_secret)
    await repo.upsert_two_fa_secret(db, user_id, encrypted, False)
    totp = pyotp.TOTP(raw_secret)
    uri = totp.provisioning_uri(name=user.email, issuer_name="IT CRM")
    return raw_secret, uri


async def verify_2fa(db: Prisma, user_id: str, code: str) -> None:
    twofa = await repo.get_two_fa_secret(db, user_id)
    if not twofa:
        raise DomainError("2FA not enrolled", status_code=400)
    raw_secret = decrypt_totp_secret(twofa.secret)
    totp = pyotp.TOTP(raw_secret)
    if not totp.verify(code, valid_window=1):
        raise UnauthorizedError("Invalid TOTP code")
    await repo.enable_two_fa(db, user_id)
    await _safe_audit(db, user_id, "2FA_ENABLED", "User", user_id, None, None)


async def disable_2fa(db: Prisma, user_id: str, password: str) -> None:
    user = await repo.find_user_by_id(db, user_id)
    if not user or not verify_password(password, user.passwordHash):
        raise UnauthorizedError("Invalid password")
    await repo.disable_two_fa(db, user_id)
    await _safe_audit(db, user_id, "2FA_DISABLED", "User", user_id, None, None)


# ── Password reset + email verify ─────────────────────────────────────────────

async def forgot_password(db: Prisma, email: str) -> str:
    """Generate a reset token (logged only; email sending mocked)."""
    user = await repo.find_user_by_email(db, email)
    if not user:
        # Do not reveal whether email exists
        return "If that email exists, a reset link has been logged"
    token = secrets.token_urlsafe(32)
    expiry = datetime.now(timezone.utc) + timedelta(hours=1)
    _reset_tokens[token] = (str(user.id), expiry)
    # Mock: log the token (in production, send email)
    logger.info("PASSWORD_RESET_TOKEN user=%s token=%s", user.id, token)
    await _safe_audit(db, str(user.id), "FORGOT_PASSWORD", "User", str(user.id), None, None)
    return token


async def reset_password(db: Prisma, token: str, new_password: str) -> None:
    entry = _reset_tokens.get(token)
    if not entry:
        raise DomainError("Invalid or expired reset token", status_code=400)
    user_id, expiry = entry
    if datetime.now(timezone.utc) > expiry:
        del _reset_tokens[token]
        raise DomainError("Reset token expired", status_code=400)
    pw_hash = hash_password(new_password)
    await repo.update_user_password(db, user_id, pw_hash)
    del _reset_tokens[token]
    await _safe_audit(db, user_id, "RESET_PASSWORD", "User", user_id, None, None)


async def send_verification_email(db: Prisma, user_id: str, email: str) -> str:
    token = secrets.token_urlsafe(32)
    expiry = datetime.now(timezone.utc) + timedelta(hours=24)
    _email_verify_tokens[token] = (user_id, expiry)
    logger.info("EMAIL_VERIFY_TOKEN user=%s token=%s", user_id, token)
    return token


async def verify_email(db: Prisma, token: str) -> None:
    entry = _email_verify_tokens.get(token)
    if not entry:
        raise DomainError("Invalid or expired verification token", status_code=400)
    user_id, expiry = entry
    if datetime.now(timezone.utc) > expiry:
        del _email_verify_tokens[token]
        raise DomainError("Verification token expired", status_code=400)
    del _email_verify_tokens[token]
    await _safe_audit(db, user_id, "EMAIL_VERIFIED", "User", user_id, None, None)


# ── Audit helper ──────────────────────────────────────────────────────────────

async def _safe_audit(
    db: Prisma,
    actor_id: Optional[str],
    action: str,
    entity_type: str,
    entity_id: Optional[str],
    old_value: Optional[dict],
    new_value: Optional[dict],
    ip_address: Optional[str] = None,
) -> None:
    """Write audit log; never raise — failures are logged only."""
    try:
        await repo.write_audit_log(db, actor_id, action, entity_type, entity_id, old_value, new_value, ip_address)
    except Exception as exc:
        logger.warning("Audit log write failed: %s", exc)
