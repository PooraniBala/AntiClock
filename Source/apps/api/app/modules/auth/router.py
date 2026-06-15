"""Auth router — /auth/* endpoints."""
from datetime import datetime, timezone
from typing import Optional

from fastapi import APIRouter, Request, Response, Depends
from prisma.models import User

from app.db.client import get_db
from app.core.errors import UnauthorizedError

from .schemas import (
    RegisterRequest,
    LoginRequest,
    ForgotPasswordRequest,
    ResetPasswordRequest,
    VerifyEmailRequest,
    TwoFAVerifyRequest,
    TwoFADisableRequest,
    UserResponse,
)
from . import service
from .dependencies import require_auth
from .service import decode_token

router = APIRouter(prefix="/auth", tags=["auth"])


def _envelope(data=None, error=None, meta=None):
    return {"data": data, "error": error, "meta": meta}


def _set_auth_cookies(response: Response, access_token: str, refresh_token: str) -> None:
    response.set_cookie(
        key="access_token",
        value=access_token,
        httponly=True,
        samesite="lax",
        secure=False,  # set True in production (HTTPS)
        max_age=60 * 60 * 24 * 7,  # 7 days
        path="/",
    )
    response.set_cookie(
        key="refresh_token",
        value=refresh_token,
        httponly=True,
        samesite="lax",
        secure=False,
        max_age=60 * 60 * 24 * 7,
        path="/auth/refresh",
    )


@router.post("/register", status_code=201)
async def register(body: RegisterRequest, request: Request, response: Response):
    db = get_db()
    user_dict = await service.register(
        db, body.email, body.password, body.first_name, body.last_name, body.role.value
    )
    access_token, access_exp = service.create_access_token(user_dict["id"], user_dict["role"])
    refresh_token, _ = service.create_refresh_token(user_dict["id"])
    # Store sessions
    await service.repo.create_session(db, user_dict["id"], access_token, access_exp,
                                       request.client.host if request.client else None,
                                       request.headers.get("user-agent"))
    await service.repo.create_session(db, user_dict["id"], refresh_token,
                                       datetime.now(timezone.utc).replace(hour=23, minute=59),
                                       request.client.host if request.client else None,
                                       request.headers.get("user-agent"))
    _set_auth_cookies(response, access_token, refresh_token)
    return _envelope(data=user_dict)


@router.post("/login")
async def login(body: LoginRequest, request: Request, response: Response):
    db = get_db()
    ip = request.client.host if request.client else None
    ua = request.headers.get("user-agent")
    access_token, refresh_token, user_dict = await service.login(
        db, body.email, body.password, body.totp_code, ip, ua
    )
    _set_auth_cookies(response, access_token, refresh_token)
    return _envelope(data=user_dict)


@router.post("/logout")
async def logout(request: Request, response: Response, current_user: User = Depends(require_auth)):
    db = get_db()
    token = request.cookies.get("access_token") or ""
    await service.logout(db, token, str(current_user.id))
    response.delete_cookie("access_token")
    response.delete_cookie("refresh_token")
    return _envelope(data={"message": "Logged out"})


@router.get("/session")
async def get_session(current_user: User = Depends(require_auth)):
    db = get_db()
    user_dict = await service.get_current_user_dict(db, str(current_user.id))
    return _envelope(data=user_dict)


@router.get("/me")
async def get_me(current_user: User = Depends(require_auth)):
    db = get_db()
    user_dict = await service.get_current_user_dict(db, str(current_user.id))
    return _envelope(data=user_dict)


@router.post("/refresh")
async def refresh_token(request: Request, response: Response):
    refresh_token = request.cookies.get("refresh_token")
    if not refresh_token:
        raise UnauthorizedError("No refresh token")
    db = get_db()
    new_access_token, new_exp = await service.refresh_access_token(db, refresh_token)
    response.set_cookie(
        key="access_token",
        value=new_access_token,
        httponly=True,
        samesite="lax",
        secure=False,
        max_age=60 * 60 * 8,
        path="/",
    )
    return _envelope(data={"message": "Token refreshed"})


# ── 2FA ───────────────────────────────────────────────────────────────────────

@router.post("/2fa/enroll")
async def enroll_2fa(current_user: User = Depends(require_auth)):
    db = get_db()
    raw_secret, uri = await service.enroll_2fa(db, str(current_user.id))
    return _envelope(data={"secret": raw_secret, "otpauth_uri": uri})


@router.post("/2fa/verify")
async def verify_2fa(body: TwoFAVerifyRequest, current_user: User = Depends(require_auth)):
    db = get_db()
    await service.verify_2fa(db, str(current_user.id), body.code)
    return _envelope(data={"message": "2FA enabled"})


@router.post("/2fa/disable")
async def disable_2fa(body: TwoFADisableRequest, current_user: User = Depends(require_auth)):
    db = get_db()
    await service.disable_2fa(db, str(current_user.id), body.password)
    return _envelope(data={"message": "2FA disabled"})


# ── Password reset + email verify ─────────────────────────────────────────────

@router.post("/forgot-password")
async def forgot_password(body: ForgotPasswordRequest):
    db = get_db()
    token = await service.forgot_password(db, body.email)
    # In dev, return the token in response (mock); in prod, email only
    return _envelope(data={"message": "Reset link logged", "debug_token": token})


@router.post("/reset-password")
async def reset_password(body: ResetPasswordRequest):
    db = get_db()
    await service.reset_password(db, body.token, body.new_password)
    return _envelope(data={"message": "Password reset successful"})


@router.post("/verify-email")
async def verify_email(body: VerifyEmailRequest):
    db = get_db()
    await service.verify_email(db, body.token)
    return _envelope(data={"message": "Email verified"})
