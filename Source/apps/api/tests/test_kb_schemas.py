"""Unit tests for KB Pydantic schemas (KB-2)."""
import pytest
from pydantic import ValidationError
from app.modules.kb.schemas import (
    ArticleCreate,
    ArticleUpdate,
    ArticleRatingCreate,
    KbCategoryCreate,
)


def test_article_create_valid():
    a = ArticleCreate(title="Hello", slug="hello", body="Body text")
    assert a.title == "Hello"
    assert a.isPublished is False
    assert a.tags == []


def test_article_create_missing_required():
    with pytest.raises(ValidationError):
        ArticleCreate(title="", slug="x", body="b")


def test_article_create_with_tags():
    a = ArticleCreate(title="T", slug="t", body="b", tags=["python", "crm"])
    assert "python" in a.tags


def test_article_update_partial():
    u = ArticleUpdate(title="New Title")
    assert u.title == "New Title"
    assert u.body is None


def test_rating_create_valid():
    r = ArticleRatingCreate(helpful=True, feedback="Great!")
    assert r.helpful is True


def test_rating_create_no_feedback():
    r = ArticleRatingCreate(helpful=False)
    assert r.feedback is None


def test_category_create_valid():
    c = KbCategoryCreate(name="Support", slug="support")
    assert c.name == "Support"
    assert c.order == 0


def test_category_create_missing_slug():
    with pytest.raises(ValidationError):
        KbCategoryCreate(name="Support", slug="")
