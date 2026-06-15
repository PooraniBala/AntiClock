"""Account repository — direct Prisma access layer."""
from typing import Optional
from prisma import Prisma
from prisma.models import Account


async def find_all(
    db: Prisma,
    skip: int = 0,
    take: int = 50,
    search: Optional[str] = None,
    tier: Optional[str] = None,
) -> list[Account]:
    where: dict = {"deletedAt": None}
    if search:
        where["OR"] = [
            {"name": {"contains": search, "mode": "insensitive"}},
            {"industry": {"contains": search, "mode": "insensitive"}},
        ]
    if tier:
        where["tier"] = tier
    return await db.account.find_many(
        where=where,
        skip=skip,
        take=take,
        order={"createdAt": "desc"},
        include={"parent": True, "children": True},
    )


async def count_all(
    db: Prisma,
    search: Optional[str] = None,
    tier: Optional[str] = None,
) -> int:
    where: dict = {"deletedAt": None}
    if search:
        where["OR"] = [
            {"name": {"contains": search, "mode": "insensitive"}},
            {"industry": {"contains": search, "mode": "insensitive"}},
        ]
    if tier:
        where["tier"] = tier
    return await db.account.count(where=where)


async def find_by_id(db: Prisma, account_id: str) -> Optional[Account]:
    return await db.account.find_first(
        where={"id": account_id, "deletedAt": None},
        include={"parent": True, "children": True},
    )


async def create(db: Prisma, data: dict) -> Account:
    return await db.account.create(data=data, include={"parent": True, "children": True})


async def update(db: Prisma, account_id: str, data: dict) -> Account:
    return await db.account.update(
        where={"id": account_id},
        data=data,
        include={"parent": True, "children": True},
    )


async def soft_delete(db: Prisma, account_id: str) -> Account:
    from datetime import datetime, timezone
    return await db.account.update(
        where={"id": account_id},
        data={"deletedAt": datetime.now(timezone.utc)},
    )


async def find_children(db: Prisma, parent_id: str) -> list[Account]:
    """Recursively fetch immediate children (one level)."""
    return await db.account.find_many(
        where={"parentId": parent_id, "deletedAt": None},
        include={"children": True},
    )


async def find_ancestors(db: Prisma, account_id: str) -> list[str]:
    """Return list of ancestor IDs to detect cycles."""
    ancestors: list[str] = []
    current_id: Optional[str] = account_id
    visited = set()
    while current_id:
        if current_id in visited:
            break
        visited.add(current_id)
        acc = await db.account.find_first(where={"id": current_id})
        if not acc:
            break
        current_id = acc.parentId
        if current_id:
            ancestors.append(current_id)
    return ancestors
