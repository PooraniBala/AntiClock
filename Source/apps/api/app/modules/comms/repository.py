"""Communications module — data access layer (COMM-1, COMM-3, COMM-4, COMM-6, COMM-7)."""
from __future__ import annotations
import re
from datetime import datetime, timezone
from typing import Optional, List

from prisma import Prisma
from prisma.models import Notification, Comment, Mention, EmailTemplate


# ── Notifications ──────────────────────────────────────────────────────────────

async def create_notification(
    db: Prisma,
    *,
    user_id: str,
    type: str,
    title: str,
    body: Optional[str] = None,
    entity_type: Optional[str] = None,
    entity_id: Optional[str] = None,
) -> Notification:
    return await db.notification.create(data={
        "userId": user_id,
        "type": type,
        "title": title,
        "body": body,
        "entityType": entity_type,
        "entityId": entity_id,
    })


async def list_notifications(
    db: Prisma,
    user_id: str,
    unread_only: bool = False,
    skip: int = 0,
    take: int = 50,
) -> List[Notification]:
    where: dict = {"userId": user_id}
    if unread_only:
        where["isRead"] = False
    return await db.notification.find_many(
        where=where,
        order={"createdAt": "desc"},
        skip=skip,
        take=take,
    )


async def count_unread(db: Prisma, user_id: str) -> int:
    return await db.notification.count(where={"userId": user_id, "isRead": False})


async def mark_read(db: Prisma, notification_id: str, user_id: str) -> Optional[Notification]:
    existing = await db.notification.find_first(
        where={"id": notification_id, "userId": user_id}
    )
    if not existing:
        return None
    return await db.notification.update(
        where={"id": notification_id},
        data={"isRead": True, "readAt": datetime.now(timezone.utc)},
    )


async def mark_all_read(db: Prisma, user_id: str) -> int:
    result = await db.notification.update_many(
        where={"userId": user_id, "isRead": False},
        data={"isRead": True, "readAt": datetime.now(timezone.utc)},
    )
    return result.count


# ── Mentions ───────────────────────────────────────────────────────────────────

async def create_mention(
    db: Prisma,
    *,
    entity_type: str,
    entity_id: str,
    mentioned_user_id: str,
) -> Mention:
    return await db.mention.create(data={
        "entityType": entity_type,
        "entityId": entity_id,
        "mentionedUserId": mentioned_user_id,
    })


def parse_mentions(text: str) -> List[str]:
    """Extract @username patterns from text body. Returns list of usernames."""
    return re.findall(r"@(\w+)", text)


async def resolve_mention_user_ids(db: Prisma, usernames: List[str]) -> List[str]:
    """Look up users by email prefix (username) and return their IDs."""
    if not usernames:
        return []
    users = await db.user.find_many(
        where={"OR": [{"email": {"startswith": u}} for u in usernames]}
    )
    return [u.id for u in users]


# ── Comments ───────────────────────────────────────────────────────────────────

async def create_comment(
    db: Prisma,
    *,
    body: str,
    entity_type: str,
    entity_id: str,
    author_id: Optional[str] = None,
) -> Comment:
    return await db.comment.create(data={
        "body": body,
        "entityType": entity_type,
        "entityId": entity_id,
        "authorId": author_id,
    })


async def list_comments(
    db: Prisma,
    entity_type: str,
    entity_id: str,
    skip: int = 0,
    take: int = 100,
) -> List[Comment]:
    return await db.comment.find_many(
        where={
            "entityType": entity_type,
            "entityId": entity_id,
            "deletedAt": None,
        },
        order={"createdAt": "asc"},
        skip=skip,
        take=take,
    )


async def get_comment(db: Prisma, comment_id: str) -> Optional[Comment]:
    return await db.comment.find_first(
        where={"id": comment_id, "deletedAt": None}
    )


async def update_comment(db: Prisma, comment_id: str, body: str) -> Optional[Comment]:
    existing = await get_comment(db, comment_id)
    if not existing:
        return None
    return await db.comment.update(
        where={"id": comment_id},
        data={"body": body},
    )


async def delete_comment(db: Prisma, comment_id: str) -> bool:
    existing = await get_comment(db, comment_id)
    if not existing:
        return False
    await db.comment.update(
        where={"id": comment_id},
        data={"deletedAt": datetime.now(timezone.utc)},
    )
    return True


# ── Email Templates ────────────────────────────────────────────────────────────

async def create_email_template(
    db: Prisma,
    *,
    name: str,
    subject: str,
    body: str,
    variables: Optional[dict] = None,
    is_active: bool = True,
) -> EmailTemplate:
    return await db.emailtemplate.create(data={
        "name": name,
        "subject": subject,
        "body": body,
        "variables": variables,
        "isActive": is_active,
    })


async def list_email_templates(
    db: Prisma,
    active_only: bool = False,
    skip: int = 0,
    take: int = 50,
) -> List[EmailTemplate]:
    where: dict = {}
    if active_only:
        where["isActive"] = True
    return await db.emailtemplate.find_many(
        where=where,
        order={"createdAt": "desc"},
        skip=skip,
        take=take,
    )


async def get_email_template(db: Prisma, template_id: str) -> Optional[EmailTemplate]:
    return await db.emailtemplate.find_unique(where={"id": template_id})


async def update_email_template(
    db: Prisma,
    template_id: str,
    **kwargs: dict,
) -> Optional[EmailTemplate]:
    existing = await get_email_template(db, template_id)
    if not existing:
        return None
    data = {k: v for k, v in kwargs.items() if v is not None}
    return await db.emailtemplate.update(where={"id": template_id}, data=data)


async def delete_email_template(db: Prisma, template_id: str) -> bool:
    existing = await get_email_template(db, template_id)
    if not existing:
        return False
    await db.emailtemplate.delete(where={"id": template_id})
    return True
