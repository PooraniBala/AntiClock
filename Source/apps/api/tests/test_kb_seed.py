"""Tests for KB seed/fixture idempotency (KB-10)."""
import pytest
from unittest.mock import AsyncMock, MagicMock, patch


@pytest.mark.asyncio
async def test_seed_kb_categories_idempotent():
    """seed_kb_categories should find existing or create; no duplicates."""
    db = MagicMock()

    cats = {}
    def make_cat(name, slug):
        c = MagicMock()
        c.id = f"cat-{slug}"
        c.name = name
        c.slug = slug
        return c

    # first run: not found → create
    db.kbcategory = MagicMock()
    db.kbcategory.find_first = AsyncMock(return_value=None)
    created_cats = []

    async def create_cat(data):
        c = make_cat(data["name"], data["slug"])
        cats[data["slug"]] = c.id
        created_cats.append(c)
        return c

    db.kbcategory.create = AsyncMock(side_effect=create_cat)

    import sys, os
    sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "prisma"))

    import importlib
    seed_mod = importlib.import_module("seed")
    cat_map = await seed_mod.seed_kb_categories(db)

    assert len(cat_map) == 5  # 5 categories in seed
    assert "getting-started" in cat_map
    assert db.kbcategory.create.call_count == 5


@pytest.mark.asyncio
async def test_seed_articles_idempotent():
    """seed_articles finds existing articles; creates only new ones."""
    db = MagicMock()
    cat_map = {
        "getting-started": "cat-gs",
        "best-practices": "cat-bp",
        "api-integrations": "cat-api",
        "billing-invoicing": "cat-bi",
        "troubleshooting": "cat-ts",
    }

    existing_art = MagicMock()
    existing_art.id = "art-existing"

    # Simulate: first article exists, rest don't
    call_count = [0]
    async def find_first(**kwargs):
        call_count[0] += 1
        if call_count[0] == 1:
            return existing_art
        return None

    async def create_art(data):
        a = MagicMock()
        a.id = f"art-new-{call_count[0]}"
        return a

    db.article = MagicMock()
    db.article.find_first = AsyncMock(side_effect=find_first)
    db.article.create = AsyncMock(side_effect=create_art)

    import sys, os
    sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "prisma"))
    import importlib
    seed_mod2 = importlib.import_module("seed")
    article_ids = await seed_mod2.seed_articles(db, cat_map)

    # Should have 4 total (1 existing + 3 created)
    assert len(article_ids) == 4
    assert article_ids[0] == "art-existing"
