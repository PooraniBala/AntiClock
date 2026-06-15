"""Integration tests for KB router (KB-3/4/5/11)."""
import pytest
from unittest.mock import AsyncMock, MagicMock, patch
from httpx import AsyncClient, ASGITransport
from datetime import datetime, timezone


def _make_article(id="art-1", title="Password Reset", slug="password-reset",
                  is_published=True, views=10, helpful_yes=8, helpful_no=2):
    a = MagicMock()
    a.id = id
    a.title = title
    a.slug = slug
    a.body = "Step 1..."
    a.excerpt = "Reset easily"
    a.isPublished = is_published
    a.views = views
    a.helpfulYes = helpful_yes
    a.helpfulNo = helpful_no
    a.tags = ["password"]
    a.categoryId = None
    a.publishedAt = None
    a.createdAt = datetime(2024, 1, 1, tzinfo=timezone.utc)
    a.updatedAt = datetime(2024, 1, 1, tzinfo=timezone.utc)
    a.deletedAt = None
    return a


def _make_user(role="ADMIN"):
    user = MagicMock()
    user.id = "user-001"
    user.email = "admin@crm.io"
    role_mock = MagicMock()
    role_mock.value = role
    user.role = role_mock
    user.isActive = True
    user.deletedAt = None
    return user


def _make_rating(id="rat-1", helpful=True):
    r = MagicMock()
    r.id = id
    r.articleId = "art-1"
    r.helpful = helpful
    r.feedback = None
    r.createdAt = datetime(2024, 1, 1, tzinfo=timezone.utc)
    return r


@pytest.fixture
async def authed_client(app):
    """Client with mocked auth dependency returning a test user."""
    from app.modules.auth.dependencies import require_auth
    from app.modules.auth import dependencies as deps

    user = _make_user()

    original_require_role = deps.require_role

    def _override_require_role(*roles):
        async def _dep():
            return user
        return _dep

    deps.require_role = _override_require_role
    app.dependency_overrides[require_auth] = lambda: user

    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as ac:
        yield ac

    deps.require_role = original_require_role
    app.dependency_overrides.clear()


class TestKbArticleRouter:
    @pytest.mark.asyncio
    async def test_list_articles_200(self, authed_client):
        articles = [_make_article()]
        with patch("app.modules.kb.service.list_articles", new_callable=AsyncMock, return_value=(articles, 1)), \
             patch("app.db.client.get_db", return_value=AsyncMock()):
            resp = await authed_client.get("/api/v1/kb/articles")
        assert resp.status_code == 200
        body = resp.json()
        assert body["error"] is None
        assert len(body["data"]) == 1
        assert body["data"][0]["title"] == "Password Reset"

    @pytest.mark.asyncio
    async def test_list_articles_meta(self, authed_client):
        articles = [_make_article()]
        with patch("app.modules.kb.service.list_articles", new_callable=AsyncMock, return_value=(articles, 5)), \
             patch("app.db.client.get_db", return_value=AsyncMock()):
            resp = await authed_client.get("/api/v1/kb/articles?page=1&page_size=10")
        assert resp.status_code == 200
        meta = resp.json()["meta"]
        assert meta["total"] == 5

    @pytest.mark.asyncio
    async def test_get_article_not_found_404(self, authed_client):
        from app.core.errors import NotFoundError
        with patch("app.modules.kb.service.get_article", new_callable=AsyncMock,
                   side_effect=NotFoundError("not found")), \
             patch("app.db.client.get_db", return_value=AsyncMock()):
            resp = await authed_client.get("/api/v1/kb/articles/nonexistent")
        assert resp.status_code == 404

    @pytest.mark.asyncio
    async def test_rate_article_201(self, authed_client):
        rating = _make_rating()
        with patch("app.modules.kb.service.rate_article", new_callable=AsyncMock, return_value=rating), \
             patch("app.db.client.get_db", return_value=AsyncMock()):
            resp = await authed_client.post(
                "/api/v1/kb/articles/art-1/rate",
                json={"helpful": True}
            )
        assert resp.status_code == 201
        body = resp.json()
        assert body["data"]["helpful"] is True

    @pytest.mark.asyncio
    async def test_view_article_200(self, authed_client):
        with patch("app.modules.kb.service.record_view", new_callable=AsyncMock), \
             patch("app.db.client.get_db", return_value=AsyncMock()):
            resp = await authed_client.post("/api/v1/kb/articles/art-1/view")
        assert resp.status_code == 200
        assert resp.json()["data"]["ok"] is True

    @pytest.mark.asyncio
    async def test_delete_article_200(self, authed_client):
        with patch("app.modules.kb.service.delete_article", new_callable=AsyncMock), \
             patch("app.db.client.get_db", return_value=AsyncMock()):
            resp = await authed_client.delete("/api/v1/kb/articles/art-1")
        assert resp.status_code == 200
        assert resp.json()["data"]["deleted"] is True


class TestKbSuggestRouter:
    @pytest.mark.asyncio
    async def test_suggest_returns_ranked_results(self, authed_client):
        suggestions = [
            {"id": "art-1", "title": "Password Reset", "slug": "pw-reset",
             "excerpt": "Reset easily", "score": 1.5},
        ]
        with patch("app.modules.kb.service.suggest_articles", new_callable=AsyncMock, return_value=suggestions), \
             patch("app.db.client.get_db", return_value=AsyncMock()):
            resp = await authed_client.get("/api/v1/kb/suggest?subject=password+problem")
        assert resp.status_code == 200
        data = resp.json()["data"]
        assert len(data) == 1
        assert data[0]["score"] == 1.5

    @pytest.mark.asyncio
    async def test_suggest_no_subject_422(self, authed_client):
        with patch("app.db.client.get_db", return_value=AsyncMock()):
            resp = await authed_client.get("/api/v1/kb/suggest")
        assert resp.status_code == 422


class TestKbE2EIntegration:
    """KB-11: E2E flow create → suggest → rate."""

    @pytest.mark.asyncio
    async def test_create_then_suggest_then_rate(self, authed_client):
        """Full flow: article created, suggestion returned, rating recorded."""
        article = _make_article(title="VPN Connection Issue", slug="vpn-issue",
                                is_published=True)
        rating = _make_rating(helpful=True)

        # Step 1: Create
        with patch("app.modules.kb.service.create_article", new_callable=AsyncMock, return_value=article), \
             patch("app.db.client.get_db", return_value=AsyncMock()):
            create_resp = await authed_client.post(
                "/api/v1/kb/articles",
                json={"title": "VPN Connection Issue", "slug": "vpn-issue",
                      "body": "When VPN fails...", "isPublished": True, "tags": ["vpn"]}
            )
        assert create_resp.status_code == 201

        # Step 2: Suggest
        suggestions = [{"id": "art-1", "title": "VPN Connection Issue",
                        "slug": "vpn-issue", "excerpt": None, "score": 1.2}]
        with patch("app.modules.kb.service.suggest_articles", new_callable=AsyncMock, return_value=suggestions), \
             patch("app.db.client.get_db", return_value=AsyncMock()):
            suggest_resp = await authed_client.get("/api/v1/kb/suggest?subject=vpn+connection")
        assert suggest_resp.status_code == 200
        assert suggest_resp.json()["data"][0]["title"] == "VPN Connection Issue"

        # Step 3: Rate
        with patch("app.modules.kb.service.rate_article", new_callable=AsyncMock, return_value=rating), \
             patch("app.db.client.get_db", return_value=AsyncMock()):
            rate_resp = await authed_client.post(
                "/api/v1/kb/articles/art-1/rate",
                json={"helpful": True, "feedback": "Very helpful!"}
            )
        assert rate_resp.status_code == 201
        assert rate_resp.json()["data"]["helpful"] is True
