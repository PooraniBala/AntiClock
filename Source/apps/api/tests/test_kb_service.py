"""Unit tests for KB service layer (KB-3/4/5)."""
import pytest
from unittest.mock import AsyncMock, MagicMock, patch
from datetime import datetime, timezone

from app.core.errors import NotFoundError, ConflictError


def _make_article(
    id="art-1",
    title="How to reset password",
    slug="how-to-reset-password",
    body="Step 1...",
    excerpt="Reset your password easily",
    is_published=True,
    views=10,
    helpful_yes=8,
    helpful_no=2,
    tags=None,
    category_id=None,
):
    a = MagicMock()
    a.id = id
    a.title = title
    a.slug = slug
    a.body = body
    a.excerpt = excerpt
    a.isPublished = is_published
    a.views = views
    a.helpfulYes = helpful_yes
    a.helpfulNo = helpful_no
    a.tags = tags or []
    a.categoryId = category_id
    a.publishedAt = None
    a.createdAt = datetime(2024, 1, 1, tzinfo=timezone.utc)
    a.updatedAt = datetime(2024, 1, 1, tzinfo=timezone.utc)
    a.deletedAt = None
    return a


def _make_category(id="cat-1", name="General", slug="general"):
    c = MagicMock()
    c.id = id
    c.name = name
    c.slug = slug
    c.description = None
    c.parentId = None
    c.order = 0
    c.createdAt = datetime(2024, 1, 1, tzinfo=timezone.utc)
    c.updatedAt = datetime(2024, 1, 1, tzinfo=timezone.utc)
    return c


@pytest.mark.asyncio
async def test_create_article_success():
    db = MagicMock()
    article = _make_article()

    with patch("app.modules.kb.service.repo.find_article_by_slug", new_callable=AsyncMock, return_value=None), \
         patch("app.modules.kb.service.repo.create_article", new_callable=AsyncMock, return_value=article), \
         patch("app.modules.kb.service.audit_service.record_audit", new_callable=AsyncMock):
        from app.modules.kb import service
        result = await service.create_article(db, {
            "title": "How to reset password",
            "slug": "how-to-reset-password",
            "body": "Step 1...",
            "isPublished": False,
            "tags": [],
        })
    assert result.title == "How to reset password"


@pytest.mark.asyncio
async def test_create_article_duplicate_slug():
    db = MagicMock()
    existing = _make_article()

    with patch("app.modules.kb.service.repo.find_article_by_slug", new_callable=AsyncMock, return_value=existing):
        from app.modules.kb import service
        with pytest.raises(ConflictError):
            await service.create_article(db, {
                "title": "T", "slug": "how-to-reset-password", "body": "b"
            })


@pytest.mark.asyncio
async def test_get_article_not_found():
    db = MagicMock()
    with patch("app.modules.kb.service.repo.find_article_by_id", new_callable=AsyncMock, return_value=None):
        from app.modules.kb import service
        with pytest.raises(NotFoundError):
            await service.get_article(db, "nonexistent")


@pytest.mark.asyncio
async def test_list_articles():
    db = MagicMock()
    articles = [_make_article(), _make_article(id="art-2", slug="art-2")]

    with patch("app.modules.kb.service.repo.list_articles", new_callable=AsyncMock, return_value=(articles, 2)):
        from app.modules.kb import service
        items, total = await service.list_articles(db, page=1, page_size=20)
    assert total == 2
    assert len(items) == 2


@pytest.mark.asyncio
async def test_suggest_articles_ranked():
    db = MagicMock()
    articles = [
        _make_article(id="1", title="password reset guide", excerpt="Reset password", helpful_yes=9, helpful_no=1),
        _make_article(id="2", title="billing issues", excerpt="Payment help", helpful_yes=5, helpful_no=5),
    ]

    with patch("app.modules.kb.service.repo.list_articles", new_callable=AsyncMock, return_value=(articles, 2)):
        from app.modules.kb import service
        results = await service.suggest_articles(db, subject="password reset problem")
    assert len(results) >= 1
    assert results[0]["id"] == "1"  # password reset should rank first


@pytest.mark.asyncio
async def test_suggest_articles_no_match():
    db = MagicMock()
    articles = [
        _make_article(id="1", title="billing issues", excerpt="Payment"),
    ]

    with patch("app.modules.kb.service.repo.list_articles", new_callable=AsyncMock, return_value=(articles, 1)):
        from app.modules.kb import service
        results = await service.suggest_articles(db, subject="xyz abc def")
    assert results == []


@pytest.mark.asyncio
async def test_record_view():
    db = MagicMock()
    article = _make_article()

    with patch("app.modules.kb.service.repo.find_article_by_id", new_callable=AsyncMock, return_value=article), \
         patch("app.modules.kb.service.repo.increment_views", new_callable=AsyncMock) as mock_inc:
        from app.modules.kb import service
        await service.record_view(db, "art-1")
    mock_inc.assert_called_once_with(db, "art-1")


@pytest.mark.asyncio
async def test_rate_article_helpful():
    db = MagicMock()
    article = _make_article()
    rating = MagicMock()
    rating.id = "rat-1"
    rating.helpful = True

    with patch("app.modules.kb.service.repo.find_article_by_id", new_callable=AsyncMock, return_value=article), \
         patch("app.modules.kb.service.repo.create_rating", new_callable=AsyncMock, return_value=rating), \
         patch("app.modules.kb.service.repo.update_article", new_callable=AsyncMock), \
         patch("app.modules.kb.service.audit_service.record_audit", new_callable=AsyncMock):
        from app.modules.kb import service
        result = await service.rate_article(db, "art-1", helpful=True)
    assert result.helpful is True


@pytest.mark.asyncio
async def test_rate_article_not_found():
    db = MagicMock()
    with patch("app.modules.kb.service.repo.find_article_by_id", new_callable=AsyncMock, return_value=None):
        from app.modules.kb import service
        with pytest.raises(NotFoundError):
            await service.rate_article(db, "nonexistent", helpful=True)


@pytest.mark.asyncio
async def test_delete_article():
    db = MagicMock()
    article = _make_article()

    with patch("app.modules.kb.service.repo.find_article_by_id", new_callable=AsyncMock, return_value=article), \
         patch("app.modules.kb.service.repo.soft_delete_article", new_callable=AsyncMock) as mock_del, \
         patch("app.modules.kb.service.audit_service.record_audit", new_callable=AsyncMock):
        from app.modules.kb import service
        await service.delete_article(db, "art-1", actor_id="user-1")
    mock_del.assert_called_once()


@pytest.mark.asyncio
async def test_create_category_duplicate_slug():
    db = MagicMock()
    cat = _make_category()

    with patch("app.modules.kb.service.repo.find_category_by_slug", new_callable=AsyncMock, return_value=cat):
        from app.modules.kb import service
        with pytest.raises(ConflictError):
            await service.create_category(db, {"name": "General", "slug": "general"})


@pytest.mark.asyncio
async def test_create_category_success():
    db = MagicMock()
    cat = _make_category()

    with patch("app.modules.kb.service.repo.find_category_by_slug", new_callable=AsyncMock, return_value=None), \
         patch("app.modules.kb.service.repo.create_category", new_callable=AsyncMock, return_value=cat), \
         patch("app.modules.kb.service.audit_service.record_audit", new_callable=AsyncMock):
        from app.modules.kb import service
        result = await service.create_category(db, {"name": "General", "slug": "general", "order": 0})
    assert result.name == "General"
