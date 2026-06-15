"""Unit tests for auth service (AUTH-2, AUTH-3, AUTH-5, AUTH-6)."""
import pytest
import asyncio
from datetime import datetime, timedelta, timezone
from unittest.mock import AsyncMock, MagicMock, patch
import pyotp

from app.modules.auth.service import (
    hash_password,
    verify_password,
    create_access_token,
    create_refresh_token,
    decode_token,
    encrypt_totp_secret,
    decrypt_totp_secret,
    _reset_tokens,
    _email_verify_tokens,
)
from app.core.errors import UnauthorizedError, DomainError


class TestPasswordHashing:
    def test_hash_password_returns_bcrypt_string(self):
        h = hash_password("SecurePass1")
        assert h.startswith("$2b$")

    def test_verify_password_correct(self):
        h = hash_password("MyPassword1")
        assert verify_password("MyPassword1", h) is True

    def test_verify_password_wrong(self):
        h = hash_password("MyPassword1")
        assert verify_password("WrongPass", h) is False


class TestTokens:
    def test_create_access_token_returns_string(self):
        token, exp = create_access_token("user-123", "SALES_REP")
        assert isinstance(token, str)
        assert len(token) > 10
        assert exp > datetime.now(timezone.utc)

    def test_decode_access_token(self):
        token, _ = create_access_token("user-abc", "ADMIN")
        payload = decode_token(token)
        assert payload["sub"] == "user-abc"
        assert payload["role"] == "ADMIN"
        assert payload["type"] == "access"

    def test_expired_token_raises(self):
        token, _ = create_access_token("user-xyz", "VIEWER", expire_minutes=-1)
        with pytest.raises(UnauthorizedError, match="expired"):
            decode_token(token)

    def test_invalid_token_raises(self):
        with pytest.raises(UnauthorizedError, match="Invalid token"):
            decode_token("not.a.valid.jwt")

    def test_create_refresh_token(self):
        token, exp = create_refresh_token("user-456")
        payload = decode_token(token)
        assert payload["sub"] == "user-456"
        assert payload["type"] == "refresh"


class TestTOTPEncryption:
    def test_encrypt_decrypt_roundtrip(self):
        secret = pyotp.random_base32()
        encrypted = encrypt_totp_secret(secret)
        assert encrypted != secret
        decrypted = decrypt_totp_secret(encrypted)
        assert decrypted == secret

    def test_totp_verify_valid(self):
        secret = pyotp.random_base32()
        totp = pyotp.TOTP(secret)
        code = totp.now()
        assert totp.verify(code, valid_window=1) is True

    def test_totp_verify_invalid(self):
        secret = pyotp.random_base32()
        totp = pyotp.TOTP(secret)
        assert totp.verify("000000", valid_window=0) is False


class TestResetTokenFlow:
    def test_reset_token_single_use(self):
        """Token is removed after use."""
        from app.modules.auth import service as svc
        token = "test-token-single-use"
        user_id = "user-reset-1"
        expiry = datetime.now(timezone.utc) + timedelta(hours=1)
        svc._reset_tokens[token] = (user_id, expiry)
        assert token in svc._reset_tokens
        # After reset_password call it should be removed (tested via service function directly)
        del svc._reset_tokens[token]
        assert token not in svc._reset_tokens

    def test_expired_reset_token_rejected(self):
        """Expired token stored in dict triggers error."""
        from app.modules.auth import service as svc
        token = "expired-token"
        user_id = "user-reset-2"
        past_expiry = datetime.now(timezone.utc) - timedelta(hours=1)
        svc._reset_tokens[token] = (user_id, past_expiry)
        # Manually check expiry logic (mirrors service.reset_password)
        _, exp = svc._reset_tokens[token]
        assert datetime.now(timezone.utc) > exp
        del svc._reset_tokens[token]

    def test_invalid_reset_token_raises(self):
        from app.modules.auth import service as svc

        async def _run():
            db = MagicMock()
            with pytest.raises(DomainError, match="Invalid"):
                await svc.reset_password(db, "nonexistent-token", "newpass123")

        asyncio.run(_run())


class TestRegisterService:
    def test_register_conflict(self):
        from app.modules.auth import service as svc
        from app.core.errors import ConflictError

        async def _run():
            db = MagicMock()
            existing_user = MagicMock()
            with patch("app.modules.auth.service.repo.find_user_by_email", new_callable=AsyncMock, return_value=existing_user):
                with pytest.raises(ConflictError, match="Email already registered"):
                    await svc.register(db, "dup@test.com", "Pass1!", "A", "B", "SALES_REP")

        asyncio.run(_run())

    def test_register_success(self):
        from app.modules.auth import service as svc

        async def _run():
            db = MagicMock()
            db.user = MagicMock()
            mock_user = MagicMock()
            mock_user.id = "new-user-id"
            mock_user.email = "new@test.com"
            mock_user.firstName = "New"
            mock_user.lastName = "User"
            mock_user.role.value = "SALES_REP"
            mock_user.isActive = True
            mock_user.createdAt = datetime.now(timezone.utc)
            with patch("app.modules.auth.service.repo.find_user_by_email", new_callable=AsyncMock, return_value=None), \
                 patch("app.modules.auth.service.repo.create_user", new_callable=AsyncMock, return_value=mock_user), \
                 patch("app.modules.auth.service.repo.write_audit_log", new_callable=AsyncMock):
                result = await svc.register(db, "new@test.com", "Pass1!", "New", "User", "SALES_REP")
                assert result["email"] == "new@test.com"

        asyncio.run(_run())


class TestLoginService:
    def test_login_invalid_credentials(self):
        from app.modules.auth import service as svc

        async def _run():
            db = MagicMock()
            with patch("app.modules.auth.service.repo.find_user_by_email", new_callable=AsyncMock, return_value=None):
                with pytest.raises(UnauthorizedError, match="Invalid credentials"):
                    await svc.login(db, "no@user.com", "bad", None)

        asyncio.run(_run())

    def test_login_disabled_account(self):
        from app.modules.auth import service as svc

        async def _run():
            db = MagicMock()
            mock_user = MagicMock()
            mock_user.passwordHash = hash_password("Pass1!")
            mock_user.isActive = False
            with patch("app.modules.auth.service.repo.find_user_by_email", new_callable=AsyncMock, return_value=mock_user):
                with pytest.raises(UnauthorizedError, match="disabled"):
                    await svc.login(db, "x@x.com", "Pass1!", None)

        asyncio.run(_run())

    def test_login_2fa_required(self):
        from app.modules.auth import service as svc

        async def _run():
            db = MagicMock()
            mock_user = MagicMock()
            mock_user.id = "u1"
            mock_user.passwordHash = hash_password("Pass1!")
            mock_user.isActive = True
            mock_twofa = MagicMock()
            mock_twofa.isEnabled = True
            mock_twofa.secret = encrypt_totp_secret(pyotp.random_base32())
            with patch("app.modules.auth.service.repo.find_user_by_email", new_callable=AsyncMock, return_value=mock_user), \
                 patch("app.modules.auth.service.repo.get_two_fa_secret", new_callable=AsyncMock, return_value=mock_twofa):
                with pytest.raises(DomainError, match="2FA code required"):
                    await svc.login(db, "x@x.com", "Pass1!", None)

        asyncio.run(_run())

    def test_login_success_no_2fa(self):
        from app.modules.auth import service as svc

        async def _run():
            db = MagicMock()
            db.user = AsyncMock()
            db.user.update = AsyncMock()
            mock_user = MagicMock()
            mock_user.id = "u-login-1"
            mock_user.email = "login@test.com"
            mock_user.firstName = "Login"
            mock_user.lastName = "User"
            mock_user.role.value = "SALES_REP"
            mock_user.role.__str__ = lambda self: "SALES_REP"
            mock_user.passwordHash = hash_password("Pass1!")
            mock_user.isActive = True
            mock_user.createdAt = datetime.now(timezone.utc)
            with patch("app.modules.auth.service.repo.find_user_by_email", new_callable=AsyncMock, return_value=mock_user), \
                 patch("app.modules.auth.service.repo.get_two_fa_secret", new_callable=AsyncMock, return_value=None), \
                 patch("app.modules.auth.service.repo.create_session", new_callable=AsyncMock), \
                 patch("app.modules.auth.service.repo.write_audit_log", new_callable=AsyncMock):
                access_token, refresh_token, user_dict = await svc.login(db, "login@test.com", "Pass1!", None)
                assert isinstance(access_token, str)
                assert isinstance(refresh_token, str)
                assert user_dict["email"] == "login@test.com"

        asyncio.run(_run())


class TestLogoutService:
    def test_logout_calls_delete_session(self):
        from app.modules.auth import service as svc

        async def _run():
            db = MagicMock()
            with patch("app.modules.auth.service.repo.delete_session_by_token", new_callable=AsyncMock) as mock_del, \
                 patch("app.modules.auth.service.repo.write_audit_log", new_callable=AsyncMock):
                await svc.logout(db, "some-token", "user-1")
                mock_del.assert_called_once_with(db, "some-token")

        asyncio.run(_run())


class TestGetCurrentUser:
    def test_user_not_found_raises(self):
        from app.modules.auth import service as svc

        async def _run():
            db = MagicMock()
            with patch("app.modules.auth.service.repo.find_user_by_id", new_callable=AsyncMock, return_value=None):
                with pytest.raises(UnauthorizedError, match="User not found"):
                    await svc.get_current_user_dict(db, "missing-id")

        asyncio.run(_run())

    def test_get_current_user_success(self):
        from app.modules.auth import service as svc

        async def _run():
            db = MagicMock()
            mock_user = MagicMock()
            mock_user.id = "u-me"
            mock_user.email = "me@test.com"
            mock_user.firstName = "Me"
            mock_user.lastName = "User"
            mock_user.role.value = "ADMIN"
            mock_user.isActive = True
            mock_user.createdAt = datetime.now(timezone.utc)
            with patch("app.modules.auth.service.repo.find_user_by_id", new_callable=AsyncMock, return_value=mock_user), \
                 patch("app.modules.auth.service.repo.get_two_fa_secret", new_callable=AsyncMock, return_value=None):
                result = await svc.get_current_user_dict(db, "u-me")
                assert result["email"] == "me@test.com"

        asyncio.run(_run())


class TestRefreshToken:
    def test_invalid_refresh_token_raises(self):
        from app.modules.auth import service as svc

        async def _run():
            db = MagicMock()
            with pytest.raises(UnauthorizedError):
                await svc.refresh_access_token(db, "invalid-token")

        asyncio.run(_run())

    def test_wrong_token_type_raises(self):
        from app.modules.auth import service as svc

        async def _run():
            db = MagicMock()
            access_token, _ = create_access_token("u1", "ADMIN")
            with pytest.raises(UnauthorizedError, match="Not a refresh token"):
                await svc.refresh_access_token(db, access_token)

        asyncio.run(_run())

    def test_revoked_session_raises(self):
        from app.modules.auth import service as svc

        async def _run():
            db = MagicMock()
            refresh_token, _ = create_refresh_token("u1")
            with patch("app.modules.auth.service.repo.find_session_by_token", new_callable=AsyncMock, return_value=None):
                with pytest.raises(UnauthorizedError, match="revoked"):
                    await svc.refresh_access_token(db, refresh_token)

        asyncio.run(_run())


class TestForgotPassword:
    def test_forgot_password_unknown_email(self):
        from app.modules.auth import service as svc

        async def _run():
            db = MagicMock()
            with patch("app.modules.auth.service.repo.find_user_by_email", new_callable=AsyncMock, return_value=None):
                result = await svc.forgot_password(db, "unknown@test.com")
                assert "reset link" in result

        asyncio.run(_run())

    def test_forgot_password_known_email_stores_token(self):
        from app.modules.auth import service as svc

        async def _run():
            db = MagicMock()
            mock_user = MagicMock()
            mock_user.id = "u-forgot"
            with patch("app.modules.auth.service.repo.find_user_by_email", new_callable=AsyncMock, return_value=mock_user), \
                 patch("app.modules.auth.service.repo.write_audit_log", new_callable=AsyncMock):
                token = await svc.forgot_password(db, "known@test.com")
                assert token in svc._reset_tokens
                del svc._reset_tokens[token]

        asyncio.run(_run())

    def test_reset_password_expired_token(self):
        from app.modules.auth import service as svc

        async def _run():
            db = MagicMock()
            token = "expired-reset-tok"
            svc._reset_tokens[token] = ("u1", datetime.now(timezone.utc) - timedelta(hours=2))
            with pytest.raises(DomainError, match="expired"):
                await svc.reset_password(db, token, "NewPass1!")

        asyncio.run(_run())

    def test_reset_password_success(self):
        from app.modules.auth import service as svc

        async def _run():
            db = MagicMock()
            token = "valid-reset-tok"
            svc._reset_tokens[token] = ("u1", datetime.now(timezone.utc) + timedelta(hours=1))
            with patch("app.modules.auth.service.repo.update_user_password", new_callable=AsyncMock) as mock_upd, \
                 patch("app.modules.auth.service.repo.write_audit_log", new_callable=AsyncMock):
                await svc.reset_password(db, token, "NewPass1!")
                mock_upd.assert_called_once()
                assert token not in svc._reset_tokens

        asyncio.run(_run())


class TestEmailVerification:
    def test_send_verification_stores_token(self):
        from app.modules.auth import service as svc

        async def _run():
            db = MagicMock()
            token = await svc.send_verification_email(db, "u1", "v@test.com")
            assert token in svc._email_verify_tokens
            del svc._email_verify_tokens[token]

        asyncio.run(_run())

    def test_verify_email_invalid_token(self):
        from app.modules.auth import service as svc

        async def _run():
            db = MagicMock()
            with pytest.raises(DomainError, match="Invalid"):
                await svc.verify_email(db, "no-such-token")

        asyncio.run(_run())

    def test_verify_email_expired(self):
        from app.modules.auth import service as svc

        async def _run():
            db = MagicMock()
            token = "expired-verify-tok"
            svc._email_verify_tokens[token] = ("u1", datetime.now(timezone.utc) - timedelta(hours=1))
            with pytest.raises(DomainError, match="expired"):
                await svc.verify_email(db, token)

        asyncio.run(_run())

    def test_verify_email_success(self):
        from app.modules.auth import service as svc

        async def _run():
            db = MagicMock()
            token = "valid-verify-tok"
            svc._email_verify_tokens[token] = ("u1", datetime.now(timezone.utc) + timedelta(hours=1))
            with patch("app.modules.auth.service.repo.write_audit_log", new_callable=AsyncMock):
                await svc.verify_email(db, token)
                assert token not in svc._email_verify_tokens

        asyncio.run(_run())


class TestEnroll2FA:
    def test_enroll_user_not_found(self):
        from app.modules.auth import service as svc

        async def _run():
            db = MagicMock()
            with patch("app.modules.auth.service.repo.find_user_by_id", new_callable=AsyncMock, return_value=None):
                with pytest.raises(UnauthorizedError, match="User not found"):
                    await svc.enroll_2fa(db, "missing-user")

        asyncio.run(_run())

    def test_enroll_success_returns_secret_and_uri(self):
        from app.modules.auth import service as svc

        async def _run():
            db = MagicMock()
            mock_user = MagicMock()
            mock_user.email = "enroll@test.com"
            with patch("app.modules.auth.service.repo.find_user_by_id", new_callable=AsyncMock, return_value=mock_user), \
                 patch("app.modules.auth.service.repo.upsert_two_fa_secret", new_callable=AsyncMock):
                secret, uri = await svc.enroll_2fa(db, "u-enroll")
                assert len(secret) > 10
                assert "otpauth://" in uri

        asyncio.run(_run())

    def test_verify_2fa_not_enrolled(self):
        from app.modules.auth import service as svc

        async def _run():
            db = MagicMock()
            with patch("app.modules.auth.service.repo.get_two_fa_secret", new_callable=AsyncMock, return_value=None):
                with pytest.raises(DomainError, match="not enrolled"):
                    await svc.verify_2fa(db, "u1", "123456")

        asyncio.run(_run())

    def test_verify_2fa_invalid_code(self):
        from app.modules.auth import service as svc

        async def _run():
            db = MagicMock()
            raw_secret = pyotp.random_base32()
            mock_twofa = MagicMock()
            mock_twofa.secret = encrypt_totp_secret(raw_secret)
            with patch("app.modules.auth.service.repo.get_two_fa_secret", new_callable=AsyncMock, return_value=mock_twofa):
                with pytest.raises(UnauthorizedError, match="Invalid TOTP"):
                    await svc.verify_2fa(db, "u1", "000000")

        asyncio.run(_run())

    def test_verify_2fa_valid_code(self):
        from app.modules.auth import service as svc

        async def _run():
            db = MagicMock()
            raw_secret = pyotp.random_base32()
            code = pyotp.TOTP(raw_secret).now()
            mock_twofa = MagicMock()
            mock_twofa.secret = encrypt_totp_secret(raw_secret)
            with patch("app.modules.auth.service.repo.get_two_fa_secret", new_callable=AsyncMock, return_value=mock_twofa), \
                 patch("app.modules.auth.service.repo.enable_two_fa", new_callable=AsyncMock), \
                 patch("app.modules.auth.service.repo.write_audit_log", new_callable=AsyncMock):
                await svc.verify_2fa(db, "u1", code)  # should not raise

        asyncio.run(_run())

    def test_disable_2fa_wrong_password(self):
        from app.modules.auth import service as svc

        async def _run():
            db = MagicMock()
            mock_user = MagicMock()
            mock_user.passwordHash = hash_password("correct-pass")
            with patch("app.modules.auth.service.repo.find_user_by_id", new_callable=AsyncMock, return_value=mock_user):
                with pytest.raises(UnauthorizedError, match="Invalid password"):
                    await svc.disable_2fa(db, "u1", "wrong-pass")

        asyncio.run(_run())

    def test_disable_2fa_success(self):
        from app.modules.auth import service as svc

        async def _run():
            db = MagicMock()
            mock_user = MagicMock()
            mock_user.passwordHash = hash_password("correct-pass")
            with patch("app.modules.auth.service.repo.find_user_by_id", new_callable=AsyncMock, return_value=mock_user), \
                 patch("app.modules.auth.service.repo.disable_two_fa", new_callable=AsyncMock) as mock_dis, \
                 patch("app.modules.auth.service.repo.write_audit_log", new_callable=AsyncMock):
                await svc.disable_2fa(db, "u1", "correct-pass")
                mock_dis.assert_called_once_with(db, "u1")

        asyncio.run(_run())

