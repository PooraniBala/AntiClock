"""Unit tests for account service (ACCT-1 to ACCT-7)."""
import pytest
from unittest.mock import AsyncMock, MagicMock, patch


def _make_account(**kwargs):
    """Build a mock account object."""
    acc = MagicMock()
    acc.id = kwargs.get("id", "acc-1")
    acc.name = kwargs.get("name", "Test Corp")
    acc.industry = kwargs.get("industry", "IT")
    acc.website = kwargs.get("website", None)
    acc.phone = kwargs.get("phone", None)
    acc.email = kwargs.get("email", None)
    acc.address = kwargs.get("address", None)
    acc.tier = MagicMock()
    acc.tier.value = kwargs.get("tier", "SMB")
    acc.annualRevenue = kwargs.get("annualRevenue", None)
    acc.employeeCount = kwargs.get("employeeCount", None)
    acc.healthScore = kwargs.get("healthScore", 50)
    acc.notes = kwargs.get("notes", None)
    acc.parentId = kwargs.get("parentId", None)
    from datetime import datetime, timezone
    acc.createdAt = kwargs.get("createdAt", datetime.now(timezone.utc))
    acc.updatedAt = kwargs.get("updatedAt", datetime.now(timezone.utc))
    acc.children = kwargs.get("children", [])
    return acc


@pytest.mark.asyncio
async def test_list_accounts():
    db = AsyncMock()
    acc = _make_account()
    with patch("app.modules.account.repository.find_all", new_callable=AsyncMock) as mock_find, \
         patch("app.modules.account.repository.count_all", new_callable=AsyncMock) as mock_count:
        mock_find.return_value = [acc]
        mock_count.return_value = 1
        from app.modules.account.service import list_accounts
        result, total = await list_accounts(db)
        assert total == 1
        assert len(result) == 1
        assert result[0]["name"] == "Test Corp"


@pytest.mark.asyncio
async def test_get_account_not_found():
    db = AsyncMock()
    with patch("app.modules.account.repository.find_by_id", new_callable=AsyncMock) as mock_find:
        mock_find.return_value = None
        from app.modules.account.service import get_account
        from app.core.errors import NotFoundError
        with pytest.raises(NotFoundError):
            await get_account(db, "bad-id")


@pytest.mark.asyncio
async def test_get_account_found():
    db = AsyncMock()
    acc = _make_account()
    with patch("app.modules.account.repository.find_by_id", new_callable=AsyncMock) as mock_find:
        mock_find.return_value = acc
        from app.modules.account.service import get_account
        result = await get_account(db, "acc-1")
        assert result["id"] == "acc-1"
        assert result["name"] == "Test Corp"


@pytest.mark.asyncio
async def test_create_account():
    db = AsyncMock()
    acc = _make_account()
    with patch("app.modules.account.repository.create", new_callable=AsyncMock) as mock_create:
        mock_create.return_value = acc
        from app.modules.account.service import create_account
        result = await create_account(db, {"name": "Test Corp", "tier": "SMB"})
        assert result["name"] == "Test Corp"


@pytest.mark.asyncio
async def test_create_account_with_parent():
    db = AsyncMock()
    parent = _make_account(id="parent-1", name="Parent Corp")
    child = _make_account(id="child-1", name="Child Corp", parentId="parent-1")
    with patch("app.modules.account.repository.find_by_id", new_callable=AsyncMock) as mock_find, \
         patch("app.modules.account.repository.create", new_callable=AsyncMock) as mock_create:
        mock_find.return_value = parent
        mock_create.return_value = child
        from app.modules.account.service import create_account
        result = await create_account(db, {"name": "Child Corp", "parentId": "parent-1"})
        assert result["parentId"] == "parent-1"


@pytest.mark.asyncio
async def test_update_account_cycle_rejected():
    """Setting parentId to the account itself should raise DomainError."""
    db = AsyncMock()
    acc = _make_account(id="acc-1")
    with patch("app.modules.account.repository.find_by_id", new_callable=AsyncMock) as mock_find, \
         patch("app.modules.account.repository.find_ancestors", new_callable=AsyncMock) as mock_anc:
        mock_find.return_value = acc
        mock_anc.return_value = []
        from app.modules.account.service import update_account
        from app.core.errors import DomainError
        with pytest.raises(DomainError):
            await update_account(db, "acc-1", {"parentId": "acc-1"})


@pytest.mark.asyncio
async def test_set_tier_valid():
    db = AsyncMock()
    acc = _make_account()
    updated = _make_account(tier="STRATEGIC")
    with patch("app.modules.account.repository.find_by_id", new_callable=AsyncMock) as mock_find, \
         patch("app.modules.account.repository.update", new_callable=AsyncMock) as mock_update:
        mock_find.return_value = acc
        mock_update.return_value = updated
        from app.modules.account.service import set_tier
        result = await set_tier(db, "acc-1", "STRATEGIC")
        assert result["tier"] == "STRATEGIC"


@pytest.mark.asyncio
async def test_set_parent_cycle_prevention():
    """Account A cannot have itself as parent."""
    db = AsyncMock()
    acc = _make_account(id="acc-1")
    with patch("app.modules.account.repository.find_by_id", new_callable=AsyncMock) as mock_find, \
         patch("app.modules.account.repository.find_ancestors", new_callable=AsyncMock):
        mock_find.return_value = acc
        from app.modules.account.service import set_parent
        from app.core.errors import DomainError
        with pytest.raises(DomainError):
            await set_parent(db, "acc-1", "acc-1")


@pytest.mark.asyncio
async def test_compute_health_score_no_activity():
    """When there's no activity, score should be 50 baseline minus open tickets."""
    db = AsyncMock()
    db.contract.count = AsyncMock(return_value=0)
    db.ticket.count = AsyncMock(return_value=3)
    db.activity.count = AsyncMock(return_value=0)
    db.opportunity.count = AsyncMock(return_value=0)
    from app.modules.account.service import compute_health_score
    score = await compute_health_score(db, "acc-1")
    assert score == 20  # 50 - 3*10 = 20


@pytest.mark.asyncio
async def test_compute_health_score_with_contracts():
    """Active contracts boost score."""
    db = AsyncMock()
    db.contract.count = AsyncMock(return_value=2)
    db.ticket.count = AsyncMock(return_value=0)
    db.activity.count = AsyncMock(return_value=0)
    db.opportunity.count = AsyncMock(return_value=0)
    from app.modules.account.service import compute_health_score
    score = await compute_health_score(db, "acc-1")
    assert score == 90  # 50 + min(2*20, 40) = 90


@pytest.mark.asyncio
async def test_compute_health_score_max():
    """Score is capped at 100."""
    db = AsyncMock()
    db.contract.count = AsyncMock(return_value=5)
    db.ticket.count = AsyncMock(return_value=0)
    db.activity.count = AsyncMock(return_value=10)
    db.opportunity.count = AsyncMock(return_value=5)
    from app.modules.account.service import compute_health_score
    score = await compute_health_score(db, "acc-1")
    assert score == 100  # capped


@pytest.mark.asyncio
async def test_hierarchy_tree_built():
    """get_hierarchy_tree builds a nested structure."""
    db = AsyncMock()
    child = _make_account(id="child-1", name="Child", parentId="acc-1", children=[])
    acc = _make_account(id="acc-1", children=[child])
    with patch("app.modules.account.repository.find_by_id", new_callable=AsyncMock) as mock_find:
        mock_find.return_value = acc
        from app.modules.account.service import get_hierarchy_tree
        tree = await get_hierarchy_tree(db, "acc-1")
        assert tree["id"] == "acc-1"
        assert len(tree["children"]) == 1
        assert tree["children"][0]["id"] == "child-1"


@pytest.mark.asyncio
async def test_get_account_360_shape():
    """get_account_360 returns the expected keys."""
    db = AsyncMock()
    acc = _make_account()
    db.contactaccount.find_many = AsyncMock(return_value=[])
    db.opportunity.find_many = AsyncMock(return_value=[])
    db.ticket.find_many = AsyncMock(return_value=[])
    db.contract.find_many = AsyncMock(return_value=[])
    db.activity.find_many = AsyncMock(return_value=[])
    with patch("app.modules.account.repository.find_by_id", new_callable=AsyncMock) as mock_find:
        mock_find.return_value = acc
        from app.modules.account.service import get_account_360
        result = await get_account_360(db, "acc-1")
        assert "account" in result
        assert "contacts" in result
        assert "deals" in result
        assert "tickets" in result
        assert "contracts" in result
        assert "activities" in result
