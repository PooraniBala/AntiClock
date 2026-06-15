"""KB service layer (KB-3/4/5)."""
from __future__ import annotations

import logging
import re
from datetime import datetime, timezone
from typing import Optional, Any

from prisma import Prisma
from prisma.models import Article, KbCategory, ArticleRating

from app.core.errors import NotFoundError, ConflictError
from app.modules.auth.audit import audit_service
from . import repository as repo

logger = logging.getLogger(__name__)


# ── Helpers ───────────────────────────────────────────────────────────────────

def _slugify(text: str) -> str:
    text = text.lower()
    text = re.sub(r"[^\w\s-]", "", text)
    text = re.sub(r"[\s_-]+", "-", text)
    return text.strip("-")


# ── Category CRUD ─────────────────────────────────────────────────────────────

async def create_category(
    db: Prisma,
    data: dict[str, Any],
    actor_id: Optional[str] = None,
) -> KbCategory:
    existing = await repo.find_category_by_slug(db, data["slug"])
    if existing:
        raise ConflictError(f"Category slug '{data['slug']}' already exists")
    cat = await repo.create_category(db, data)
    await audit_service.record_audit(db, actor_id, "CREATE", "KbCategory", str(cat.id))
    return cat


async def get_category(db: Prisma, cat_id: str) -> KbCategory:
    cat = await repo.find_category_by_id(db, cat_id)
    if not cat:
        raise NotFoundError(f"Category {cat_id} not found")
    return cat


async def list_categories(db: Prisma) -> list[KbCategory]:
    return await repo.list_categories(db)


async def update_category(
    db: Prisma,
    cat_id: str,
    data: dict[str, Any],
    actor_id: Optional[str] = None,
) -> KbCategory:
    await get_category(db, cat_id)  # raises 404 if missing
    cat = await repo.update_category(db, cat_id, data)
    await audit_service.record_audit(db, actor_id, "UPDATE", "KbCategory", cat_id)
    return cat


async def delete_category(
    db: Prisma,
    cat_id: str,
    actor_id: Optional[str] = None,
) -> None:
    await get_category(db, cat_id)
    await repo.delete_category(db, cat_id)
    await audit_service.record_audit(db, actor_id, "DELETE", "KbCategory", cat_id)


# ── Article CRUD ──────────────────────────────────────────────────────────────

async def create_article(
    db: Prisma,
    data: dict[str, Any],
    actor_id: Optional[str] = None,
    ip: Optional[str] = None,
) -> Article:
    existing = await repo.find_article_by_slug(db, data["slug"])
    if existing:
        raise ConflictError(f"Article slug '{data['slug']}' already exists")

    prisma_data: dict[str, Any] = {
        "title": data["title"],
        "slug": data["slug"],
        "body": data["body"],
        "excerpt": data.get("excerpt"),
        "isPublished": data.get("isPublished", False),
        "tags": data.get("tags", []),
    }
    if data.get("categoryId"):
        prisma_data["categoryId"] = data["categoryId"]
    if data.get("isPublished"):
        prisma_data["publishedAt"] = datetime.now(timezone.utc)

    article = await repo.create_article(db, prisma_data)
    await audit_service.record_audit(
        db, actor_id, "CREATE", "Article", str(article.id),
        changes={"after": {"title": article.title}},
        ip_address=ip,
    )
    return article


async def get_article(db: Prisma, article_id: str) -> Article:
    article = await repo.find_article_by_id(db, article_id)
    if not article:
        raise NotFoundError(f"Article {article_id} not found")
    return article


async def list_articles(
    db: Prisma,
    page: int = 1,
    page_size: int = 20,
    category_id: Optional[str] = None,
    published_only: bool = False,
    search: Optional[str] = None,
    tags: Optional[list[str]] = None,
) -> tuple[list[Article], int]:
    skip = (page - 1) * page_size
    return await repo.list_articles(
        db,
        skip=skip,
        take=page_size,
        category_id=category_id,
        published_only=published_only,
        search=search,
        tags=tags,
    )


async def update_article(
    db: Prisma,
    article_id: str,
    data: dict[str, Any],
    actor_id: Optional[str] = None,
    ip: Optional[str] = None,
) -> Article:
    await get_article(db, article_id)
    update_data: dict[str, Any] = {k: v for k, v in data.items() if v is not None}
    if update_data.get("isPublished") is True:
        update_data.setdefault("publishedAt", datetime.now(timezone.utc))
    article = await repo.update_article(db, article_id, update_data)
    await audit_service.record_audit(
        db, actor_id, "UPDATE", "Article", article_id, ip_address=ip
    )
    return article


async def delete_article(
    db: Prisma,
    article_id: str,
    actor_id: Optional[str] = None,
    ip: Optional[str] = None,
) -> None:
    await get_article(db, article_id)
    await repo.soft_delete_article(db, article_id)
    await audit_service.record_audit(
        db, actor_id, "DELETE", "Article", article_id, ip_address=ip
    )


# ── Suggestion engine (KB-4) ──────────────────────────────────────────────────

async def suggest_articles(
    db: Prisma,
    subject: str,
    category_id: Optional[str] = None,
    limit: int = 5,
) -> list[dict[str, Any]]:
    """Return ranked articles based on keyword overlap with subject."""
    keywords = [w.lower() for w in re.split(r"\W+", subject) if len(w) > 2]
    if not keywords:
        return []

    articles, _ = await repo.list_articles(
        db,
        skip=0,
        take=100,
        category_id=category_id,
        published_only=True,
    )

    scored: list[tuple[float, Article]] = []
    for article in articles:
        body_lower = article.title.lower() + " " + (article.excerpt or "").lower()
        score = sum(1.0 for kw in keywords if kw in body_lower)
        # boost by helpful ratio
        total_ratings = article.helpfulYes + article.helpfulNo
        if total_ratings > 0:
            score += (article.helpfulYes / total_ratings) * 0.5
        if score > 0:
            scored.append((score, article))

    scored.sort(key=lambda x: x[0], reverse=True)

    return [
        {
            "id": str(a.id),
            "title": a.title,
            "slug": a.slug,
            "excerpt": a.excerpt,
            "score": round(s, 2),
        }
        for s, a in scored[:limit]
    ]


# ── Usage + helpfulness (KB-5) ────────────────────────────────────────────────

async def record_view(db: Prisma, article_id: str) -> None:
    """Increment article view counter."""
    article = await repo.find_article_by_id(db, article_id)
    if not article:
        raise NotFoundError(f"Article {article_id} not found")
    await repo.increment_views(db, article_id)


async def rate_article(
    db: Prisma,
    article_id: str,
    helpful: bool,
    feedback: Optional[str] = None,
    actor_id: Optional[str] = None,
) -> ArticleRating:
    """Record a helpfulness rating and update aggregate counters."""
    article = await repo.find_article_by_id(db, article_id)
    if not article:
        raise NotFoundError(f"Article {article_id} not found")

    rating = await repo.create_rating(db, {
        "articleId": article_id,
        "helpful": helpful,
        "feedback": feedback,
    })

    # update aggregate counters
    if helpful:
        await repo.update_article(db, article_id, {"helpfulYes": {"increment": 1}})
    else:
        await repo.update_article(db, article_id, {"helpfulNo": {"increment": 1}})

    await audit_service.record_audit(
        db, actor_id, "CREATE", "ArticleRating", str(rating.id),
        changes={"after": {"helpful": helpful}},
    )
    return rating
