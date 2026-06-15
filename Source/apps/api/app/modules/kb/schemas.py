"""KB Pydantic schemas (KB-2)."""
from __future__ import annotations

from datetime import datetime
from typing import Optional, List
from pydantic import BaseModel, Field


# ── Category ─────────────────────────────────────────────────────────────────

class KbCategoryCreate(BaseModel):
    name: str = Field(..., min_length=1, max_length=100)
    slug: str = Field(..., min_length=1, max_length=100)
    description: Optional[str] = None
    parentId: Optional[str] = None
    order: int = 0


class KbCategoryUpdate(BaseModel):
    name: Optional[str] = Field(None, min_length=1, max_length=100)
    description: Optional[str] = None
    order: Optional[int] = None


class KbCategoryOut(BaseModel):
    id: str
    name: str
    slug: str
    description: Optional[str]
    parentId: Optional[str]
    order: int
    createdAt: datetime
    updatedAt: datetime


# ── Article ───────────────────────────────────────────────────────────────────

class ArticleCreate(BaseModel):
    title: str = Field(..., min_length=1, max_length=255)
    slug: str = Field(..., min_length=1, max_length=255)
    body: str = Field(..., min_length=1)
    excerpt: Optional[str] = None
    isPublished: bool = False
    tags: List[str] = []
    categoryId: Optional[str] = None


class ArticleUpdate(BaseModel):
    title: Optional[str] = Field(None, min_length=1, max_length=255)
    body: Optional[str] = None
    excerpt: Optional[str] = None
    isPublished: Optional[bool] = None
    tags: Optional[List[str]] = None
    categoryId: Optional[str] = None


class ArticleOut(BaseModel):
    id: str
    title: str
    slug: str
    body: str
    excerpt: Optional[str]
    isPublished: bool
    views: int
    helpfulYes: int
    helpfulNo: int
    tags: List[str]
    categoryId: Optional[str]
    publishedAt: Optional[datetime]
    createdAt: datetime
    updatedAt: datetime


class ArticleSummaryOut(BaseModel):
    id: str
    title: str
    slug: str
    excerpt: Optional[str]
    isPublished: bool
    views: int
    helpfulYes: int
    helpfulNo: int
    tags: List[str]
    categoryId: Optional[str]
    createdAt: datetime


# ── Rating ────────────────────────────────────────────────────────────────────

class ArticleRatingCreate(BaseModel):
    helpful: bool
    feedback: Optional[str] = None


class ArticleRatingOut(BaseModel):
    id: str
    articleId: str
    helpful: bool
    feedback: Optional[str]
    createdAt: datetime


# ── Suggest ───────────────────────────────────────────────────────────────────

class SuggestOut(BaseModel):
    id: str
    title: str
    slug: str
    excerpt: Optional[str]
    score: float
