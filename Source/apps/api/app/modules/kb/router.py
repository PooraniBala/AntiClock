"""KB router — /api/v1/kb endpoints (KB-3/4/5)."""
from __future__ import annotations

from typing import Optional, List

from fastapi import APIRouter, Depends, Query, Request

from app.db.client import get_db
from app.modules.auth.dependencies import require_auth, require_role
from .schemas import (
    ArticleCreate,
    ArticleUpdate,
    ArticleRatingCreate,
    KbCategoryCreate,
    KbCategoryUpdate,
)
from . import service

router = APIRouter(prefix="/api/v1/kb", tags=["knowledge-base"])

READ_ROLES = ("ADMIN", "SUPER_ADMIN", "SALES_MANAGER", "SALES_REP", "SUPPORT_AGENT", "SUPPORT_MANAGER", "PROJECT_MANAGER", "FINANCE", "MARKETING", "VIEWER")
WRITE_ROLES = ("ADMIN", "SUPER_ADMIN", "SUPPORT_MANAGER", "SUPPORT_AGENT")
ADMIN_ROLES = ("ADMIN", "SUPER_ADMIN", "SUPPORT_MANAGER")


def _envelope(data=None, error=None, meta=None):
    return {"data": data, "error": error, "meta": meta}


def _category_out(cat) -> dict:
    return {
        "id": str(cat.id),
        "name": cat.name,
        "slug": cat.slug,
        "description": cat.description,
        "parentId": str(cat.parentId) if cat.parentId else None,
        "order": cat.order,
        "createdAt": cat.createdAt.isoformat(),
        "updatedAt": cat.updatedAt.isoformat(),
    }


def _article_out(article) -> dict:
    return {
        "id": str(article.id),
        "title": article.title,
        "slug": article.slug,
        "body": article.body,
        "excerpt": article.excerpt,
        "isPublished": article.isPublished,
        "views": article.views,
        "helpfulYes": article.helpfulYes,
        "helpfulNo": article.helpfulNo,
        "tags": article.tags,
        "categoryId": str(article.categoryId) if article.categoryId else None,
        "publishedAt": article.publishedAt.isoformat() if article.publishedAt else None,
        "createdAt": article.createdAt.isoformat(),
        "updatedAt": article.updatedAt.isoformat(),
    }


def _rating_out(rating) -> dict:
    return {
        "id": str(rating.id),
        "articleId": str(rating.articleId),
        "helpful": rating.helpful,
        "feedback": rating.feedback,
        "createdAt": rating.createdAt.isoformat(),
    }


# ── Category routes ───────────────────────────────────────────────────────────

@router.get("/categories")
async def list_categories(
    db=Depends(get_db),
    current_user=Depends(require_auth),
):
    cats = await service.list_categories(db)
    return _envelope(data=[_category_out(c) for c in cats])


@router.post("/categories", status_code=201)
async def create_category(
    payload: KbCategoryCreate,
    request: Request,
    db=Depends(get_db),
    current_user=Depends(require_role(*ADMIN_ROLES)),
):
    cat = await service.create_category(db, payload.model_dump(), actor_id=str(current_user.id))
    return _envelope(data=_category_out(cat))


@router.patch("/categories/{cat_id}")
async def update_category(
    cat_id: str,
    payload: KbCategoryUpdate,
    db=Depends(get_db),
    current_user=Depends(require_role(*ADMIN_ROLES)),
):
    data = {k: v for k, v in payload.model_dump().items() if v is not None}
    cat = await service.update_category(db, cat_id, data, actor_id=str(current_user.id))
    return _envelope(data=_category_out(cat))


@router.delete("/categories/{cat_id}", status_code=200)
async def delete_category(
    cat_id: str,
    db=Depends(get_db),
    current_user=Depends(require_role(*ADMIN_ROLES)),
):
    await service.delete_category(db, cat_id, actor_id=str(current_user.id))
    return _envelope(data={"deleted": True})


# ── Article routes ────────────────────────────────────────────────────────────

@router.get("/articles")
async def list_articles(
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    category_id: Optional[str] = Query(None),
    published_only: bool = Query(False),
    search: Optional[str] = Query(None),
    tags: Optional[List[str]] = Query(None),
    db=Depends(get_db),
    current_user=Depends(require_auth),
):
    items, total = await service.list_articles(
        db,
        page=page,
        page_size=page_size,
        category_id=category_id,
        published_only=published_only,
        search=search,
        tags=tags,
    )
    return _envelope(
        data=[_article_out(a) for a in items],
        meta={"total": total, "page": page, "page_size": page_size},
    )


@router.post("/articles", status_code=201)
async def create_article(
    payload: ArticleCreate,
    request: Request,
    db=Depends(get_db),
    current_user=Depends(require_role(*WRITE_ROLES)),
):
    article = await service.create_article(
        db,
        payload.model_dump(),
        actor_id=str(current_user.id),
        ip=request.client.host if request.client else None,
    )
    return _envelope(data=_article_out(article))


@router.get("/articles/{article_id}")
async def get_article(
    article_id: str,
    db=Depends(get_db),
    current_user=Depends(require_auth),
):
    article = await service.get_article(db, article_id)
    return _envelope(data=_article_out(article))


@router.patch("/articles/{article_id}")
async def update_article(
    article_id: str,
    payload: ArticleUpdate,
    request: Request,
    db=Depends(get_db),
    current_user=Depends(require_role(*WRITE_ROLES)),
):
    data = {k: v for k, v in payload.model_dump().items() if v is not None}
    article = await service.update_article(
        db,
        article_id,
        data,
        actor_id=str(current_user.id),
        ip=request.client.host if request.client else None,
    )
    return _envelope(data=_article_out(article))


@router.delete("/articles/{article_id}", status_code=200)
async def delete_article(
    article_id: str,
    request: Request,
    db=Depends(get_db),
    current_user=Depends(require_role(*WRITE_ROLES)),
):
    await service.delete_article(
        db,
        article_id,
        actor_id=str(current_user.id),
        ip=request.client.host if request.client else None,
    )
    return _envelope(data={"deleted": True})


# ── Suggest route (KB-4) ──────────────────────────────────────────────────────

@router.get("/suggest")
async def suggest_articles(
    subject: str = Query(..., min_length=1),
    category_id: Optional[str] = Query(None),
    limit: int = Query(5, ge=1, le=20),
    db=Depends(get_db),
    current_user=Depends(require_auth),
):
    suggestions = await service.suggest_articles(db, subject, category_id=category_id, limit=limit)
    return _envelope(data=suggestions)


# ── View tracking (KB-5) ──────────────────────────────────────────────────────

@router.post("/articles/{article_id}/view", status_code=200)
async def record_view(
    article_id: str,
    db=Depends(get_db),
    current_user=Depends(require_auth),
):
    await service.record_view(db, article_id)
    return _envelope(data={"ok": True})


# ── Rating routes (KB-5) ──────────────────────────────────────────────────────

@router.post("/articles/{article_id}/rate", status_code=201)
async def rate_article(
    article_id: str,
    payload: ArticleRatingCreate,
    db=Depends(get_db),
    current_user=Depends(require_auth),
):
    rating = await service.rate_article(
        db,
        article_id,
        helpful=payload.helpful,
        feedback=payload.feedback,
        actor_id=str(current_user.id),
    )
    return _envelope(data=_rating_out(rating))
