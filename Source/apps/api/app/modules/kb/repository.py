"""KB repository — Prisma access layer (KB-1/3)."""
from __future__ import annotations

from typing import Optional, Any
from prisma import Prisma
from prisma.models import Article, KbCategory, ArticleRating


# ── Category ─────────────────────────────────────────────────────────────────

async def create_category(db: Prisma, data: dict[str, Any]) -> KbCategory:
    return await db.kbcategory.create(data=data)


async def find_category_by_id(db: Prisma, cat_id: str) -> Optional[KbCategory]:
    return await db.kbcategory.find_unique(where={"id": cat_id})


async def find_category_by_slug(db: Prisma, slug: str) -> Optional[KbCategory]:
    return await db.kbcategory.find_unique(where={"slug": slug})


async def list_categories(db: Prisma) -> list[KbCategory]:
    return await db.kbcategory.find_many(order={"order": "asc"})


async def update_category(db: Prisma, cat_id: str, data: dict[str, Any]) -> KbCategory:
    return await db.kbcategory.update(where={"id": cat_id}, data=data)


async def delete_category(db: Prisma, cat_id: str) -> None:
    await db.kbcategory.delete(where={"id": cat_id})


# ── Article ───────────────────────────────────────────────────────────────────

async def create_article(db: Prisma, data: dict[str, Any]) -> Article:
    return await db.article.create(data=data)


async def find_article_by_id(db: Prisma, article_id: str) -> Optional[Article]:
    return await db.article.find_first(
        where={"id": article_id, "deletedAt": None},
        include={"category": True},
    )


async def find_article_by_slug(db: Prisma, slug: str) -> Optional[Article]:
    return await db.article.find_first(where={"slug": slug, "deletedAt": None})


async def list_articles(
    db: Prisma,
    skip: int = 0,
    take: int = 20,
    category_id: Optional[str] = None,
    published_only: bool = False,
    search: Optional[str] = None,
    tags: Optional[list[str]] = None,
) -> tuple[list[Article], int]:
    where: dict[str, Any] = {"deletedAt": None}
    if category_id:
        where["categoryId"] = category_id
    if published_only:
        where["isPublished"] = True
    if search:
        where["OR"] = [
            {"title": {"contains": search, "mode": "insensitive"}},
            {"body": {"contains": search, "mode": "insensitive"}},
            {"excerpt": {"contains": search, "mode": "insensitive"}},
        ]
    if tags:
        where["tags"] = {"has_every": tags}

    total = await db.article.count(where=where)
    items = await db.article.find_many(
        where=where,
        skip=skip,
        take=take,
        order={"createdAt": "desc"},
    )
    return items, total


async def update_article(db: Prisma, article_id: str, data: dict[str, Any]) -> Article:
    return await db.article.update(where={"id": article_id}, data=data)


async def soft_delete_article(db: Prisma, article_id: str) -> None:
    from datetime import datetime, timezone
    await db.article.update(
        where={"id": article_id},
        data={"deletedAt": datetime.now(timezone.utc)},
    )


async def increment_views(db: Prisma, article_id: str) -> None:
    await db.article.update(
        where={"id": article_id},
        data={"views": {"increment": 1}},
    )


# ── Rating ────────────────────────────────────────────────────────────────────

async def create_rating(db: Prisma, data: dict[str, Any]) -> ArticleRating:
    return await db.articlerating.create(data=data)


async def list_ratings(db: Prisma, article_id: str) -> list[ArticleRating]:
    return await db.articlerating.find_many(where={"articleId": article_id})
