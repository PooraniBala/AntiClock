"""Integration tests for auth routes (AUTH-2, AUTH-4)."""
import pytest
import asyncio
from unittest.mock import AsyncMock, MagicMock, patch
from httpx import AsyncClient, ASGITransport


@pytest.fixture
def mock_user():
    user = MagicMock()
    user.id = "user-test-001"
    user.email = "test@example.com"
    user.firstName = "Test"
    user.lastName = "User"
    role_mock = MagicMock()
    role_mock.value = "SALES_REP"
    user.role = role_mock
    user.isActive = True
    user.createdAt = __import__("datetime").datetime(2024, 1, 1, tzinfo=__import__("datetime").timezone.utc)
    user.passwordHash = __import__("app.modules.auth.service", fromlist=["hash_password"]).hash_password("TestPass1!")
    user.deletedAt = None
    return user


@pytest.fixture
async def test_app():
    with patch("app.db.client.connect_db", new_callable=AsyncMock), \
         patch("app.db.client.disconnect_db", new_callable=AsyncMock):
        from app.main import create_app
        return create_app()


@pytest.mark.asyncio
async def test_login_bad_creds_401(test_app, mock_user):
    with patch("app.modules.auth.router.get_db") as mock_get_db, \
         patch("app.modules.auth.service.repo.find_user_by_email", new_callable=AsyncMock) as mock_find:
        mock_find.return_value = None
        mock_db = MagicMock()
        mock_get_db.return_value = mock_db

        async with AsyncClient(transport=ASGITransport(app=test_app), base_url="http://test") as client:
            resp = await client.post("/auth/login", json={"email": "bad@bad.com", "password": "wrongpass"})
        assert resp.status_code == 401
        body = resp.json()
        assert body["error"] is not None


@pytest.mark.asyncio
async def test_register_creates_user(test_app, mock_user):
    with patch("app.modules.auth.router.get_db") as mock_get_db, \
         patch("app.modules.auth.service.repo.find_user_by_email", new_callable=AsyncMock) as mock_find, \
         patch("app.modules.auth.service.repo.create_user", new_callable=AsyncMock) as mock_create, \
         patch("app.modules.auth.service.repo.create_session", new_callable=AsyncMock), \
         patch("app.modules.auth.service._safe_audit", new_callable=AsyncMock), \
         patch("app.modules.auth.router.service.repo.create_session", new_callable=AsyncMock):
        mock_find.return_value = None
        mock_create.return_value = mock_user
        mock_get_db.return_value = MagicMock()

        async with AsyncClient(transport=ASGITransport(app=test_app), base_url="http://test") as client:
            resp = await client.post("/auth/register", json={
                "email": "new@example.com",
                "password": "SecurePass1",
                "first_name": "New",
                "last_name": "User",
                "role": "VIEWER",
            })
        assert resp.status_code == 201
        body = resp.json()
        assert body["error"] is None
        assert body["data"] is not None


@pytest.mark.asyncio
async def test_protected_route_without_cookie_401(test_app):
    async with AsyncClient(transport=ASGITransport(app=test_app), base_url="http://test") as client:
        resp = await client.get("/auth/me")
    assert resp.status_code == 401


@pytest.mark.asyncio
async def test_session_returns_user_with_valid_token(test_app, mock_user):
    from app.modules.auth.service import create_access_token
    token, _ = create_access_token("user-test-001", "SALES_REP")

    mock_db = MagicMock()
    with patch("app.db.client.get_db", return_value=mock_db), \
         patch("app.modules.auth.dependencies.get_db", return_value=mock_db), \
         patch("app.modules.auth.router.get_db", return_value=mock_db), \
         patch("app.modules.auth.dependencies.repo.find_user_by_id", new_callable=AsyncMock) as mock_find_id, \
         patch("app.modules.auth.service.repo.find_user_by_id", new_callable=AsyncMock) as mock_find_id2, \
         patch("app.modules.auth.service.repo.get_two_fa_secret", new_callable=AsyncMock) as mock_2fa:
        mock_find_id.return_value = mock_user
        mock_find_id2.return_value = mock_user
        mock_2fa.return_value = None

        async with AsyncClient(transport=ASGITransport(app=test_app), base_url="http://test") as client:
            resp = await client.get("/auth/session", cookies={"access_token": token})
        assert resp.status_code == 200
        body = resp.json()
        assert body["error"] is None
