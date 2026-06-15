"""Contact repository — direct Prisma access layer (CONT-1)."""
from typing import Optional
from prisma import Prisma
from prisma.models import Contact, ContactAccount, Interaction


# ──────────────────────────────────────────────
# Contact CRUD
# ──────────────────────────────────────────────

async def create_contact(db: Prisma, data: dict) -> Contact:
    return await db.contact.create(data=data)


async def find_contact_by_id(db: Prisma, contact_id: str) -> Optional[Contact]:
    return await db.contact.find_first(
        where={"id": contact_id, "deletedAt": None},
        include={"accounts": {"include": {"account": True}}, "interactions": True},
    )


async def find_contacts(
    db: Prisma,
    skip: int = 0,
    take: int = 20,
    search: Optional[str] = None,
    account_id: Optional[str] = None,
    role_tag: Optional[str] = None,
) -> tuple[list[Contact], int]:
    where: dict = {"deletedAt": None}
    if search:
        where["OR"] = [
            {"firstName": {"contains": search, "mode": "insensitive"}},
            {"lastName": {"contains": search, "mode": "insensitive"}},
            {"email": {"contains": search, "mode": "insensitive"}},
            {"jobTitle": {"contains": search, "mode": "insensitive"}},
        ]
    if account_id:
        where["accounts"] = {"some": {"accountId": account_id}}
    if role_tag:
        where["accounts"] = {"some": {"role": role_tag}}

    total = await db.contact.count(where=where)
    contacts = await db.contact.find_many(
        where=where,
        skip=skip,
        take=take,
        order_by={"createdAt": "desc"},
        include={"accounts": {"include": {"account": True}}, "interactions": True},
    )
    return contacts, total


async def update_contact(db: Prisma, contact_id: str, data: dict) -> Optional[Contact]:
    return await db.contact.update(
        where={"id": contact_id},
        data=data,
        include={"accounts": {"include": {"account": True}}, "interactions": True},
    )


async def soft_delete_contact(db: Prisma, contact_id: str) -> Optional[Contact]:
    from datetime import datetime, timezone
    return await db.contact.update(
        where={"id": contact_id},
        data={"deletedAt": datetime.now(timezone.utc)},
    )


# ──────────────────────────────────────────────
# ContactAccount M2M
# ──────────────────────────────────────────────

async def attach_account(
    db: Prisma,
    contact_id: str,
    account_id: str,
    role: Optional[str] = None,
    is_primary: bool = False,
) -> ContactAccount:
    # If setting as primary, clear existing primary first
    if is_primary:
        await db.contactaccount.update_many(
            where={"contactId": contact_id, "isPrimary": True},
            data={"isPrimary": False},
        )
    return await db.contactaccount.create(
        data={
            "contactId": contact_id,
            "accountId": account_id,
            "role": role,
            "isPrimary": is_primary,
        }
    )


async def detach_account(db: Prisma, contact_id: str, account_id: str) -> int:
    result = await db.contactaccount.delete_many(
        where={"contactId": contact_id, "accountId": account_id}
    )
    return result


async def update_account_association(
    db: Prisma, contact_id: str, account_id: str, role: Optional[str], is_primary: bool
) -> Optional[ContactAccount]:
    if is_primary:
        await db.contactaccount.update_many(
            where={"contactId": contact_id, "isPrimary": True},
            data={"isPrimary": False},
        )
    return await db.contactaccount.update(
        where={"contactId_accountId": {"contactId": contact_id, "accountId": account_id}},
        data={"role": role, "isPrimary": is_primary},
    )


async def list_contact_accounts(db: Prisma, contact_id: str) -> list[ContactAccount]:
    return await db.contactaccount.find_many(
        where={"contactId": contact_id},
        include={"account": True},
    )


# ──────────────────────────────────────────────
# Interaction / history
# ──────────────────────────────────────────────

async def create_interaction(db: Prisma, data: dict) -> Interaction:
    return await db.interaction.create(data=data)


async def list_interactions(
    db: Prisma, contact_id: str, skip: int = 0, take: int = 50
) -> list[Interaction]:
    return await db.interaction.find_many(
        where={"contactId": contact_id},
        order_by={"occurredAt": "desc"},
        skip=skip,
        take=take,
    )


async def get_interaction(db: Prisma, interaction_id: str) -> Optional[Interaction]:
    return await db.interaction.find_unique(where={"id": interaction_id})
