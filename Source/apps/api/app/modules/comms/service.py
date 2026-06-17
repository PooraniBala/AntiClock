"""Communications module — service layer (COMM-3, COMM-4, COMM-5, COMM-6, COMM-7)."""
from __future__ import annotations
import re
from typing import Optional, List, Dict, Any

from prisma import Prisma

from app.core.errors import NotFoundError
from app.modules.auth.audit import audit_service
from . import repository as repo
from .schemas import (
    NotificationCreate,
    CommentCreate,
    CommentUpdate,
    EmailTemplateCreate,
    EmailTemplateUpdate,
    MentionCreate,
)


# ── Notifications ──────────────────────────────────────────────────────────────

async def create_notification(
    db: Prisma,
    payload: NotificationCreate,
    actor_id: str,
) -> object:
    return await repo.create_notification(
        db,
        user_id=payload.userId,
        type=payload.type.value,
        title=payload.title,
        body=payload.body,
        entity_type=payload.entityType,
        entity_id=payload.entityId,
    )


async def list_notifications(
    db: Prisma,
    user_id: str,
    unread_only: bool = False,
    skip: int = 0,
    take: int = 50,
) -> List[object]:
    return await repo.list_notifications(db, user_id, unread_only, skip, take)


async def count_unread(db: Prisma, user_id: str) -> int:
    return await repo.count_unread(db, user_id)


async def mark_read(
    db: Prisma,
    notification_id: str,
    user_id: str,
    actor_id: str,
) -> object:
    notif = await repo.mark_read(db, notification_id, user_id)
    if not notif:
        raise NotFoundError(f"Notification {notification_id} not found")
    await audit_service.record_audit(
        db,
        actor_id=actor_id,
        action="UPDATE",
        resource="Notification",
        record_id=notification_id,
        changes={"after": {"isRead": True}},
    )
    return notif


async def mark_all_read(db: Prisma, user_id: str, actor_id: str) -> int:
    count = await repo.mark_all_read(db, user_id)
    await audit_service.record_audit(
        db,
        actor_id=actor_id,
        action="UPDATE",
        resource="Notification",
        record_id=user_id,
        changes={"after": {"markAllRead": True, "count": count}},
    )
    return count


# ── Mentions ───────────────────────────────────────────────────────────────────

async def process_mentions(
    db: Prisma,
    body: str,
    entity_type: str,
    entity_id: str,
    actor_id: str,
) -> List[str]:
    """Parse @mentions from body, create Mention records and notify mentioned users."""
    usernames = repo.parse_mentions(body)
    if not usernames:
        return []

    # Try to find users by exact email prefix
    users = await db.user.find_many(
        where={"OR": [{"email": {"startswith": u + "@"}} for u in usernames]}
    )
    notified_ids: List[str] = []
    for user in users:
        await repo.create_mention(
            db,
            entity_type=entity_type,
            entity_id=entity_id,
            mentioned_user_id=user.id,
        )
        await repo.create_notification(
            db,
            user_id=user.id,
            type="MENTION",
            title=f"You were mentioned in {entity_type}",
            body=body[:200],
            entity_type=entity_type,
            entity_id=entity_id,
        )
        notified_ids.append(user.id)
    return notified_ids


# ── Comments ───────────────────────────────────────────────────────────────────

async def create_comment(
    db: Prisma,
    payload: CommentCreate,
    actor_id: str,
) -> object:
    comment = await repo.create_comment(
        db,
        body=payload.body,
        entity_type=payload.entityType,
        entity_id=payload.entityId,
        author_id=actor_id,
    )
    # Process @mentions in comment body
    await process_mentions(db, payload.body, payload.entityType, payload.entityId, actor_id)
    await audit_service.record_audit(
        db,
        actor_id=actor_id,
        action="CREATE",
        resource="Comment",
        record_id=comment.id,
        changes={"after": {"entityType": payload.entityType, "entityId": payload.entityId}},
    )
    return comment


async def list_comments(
    db: Prisma,
    entity_type: str,
    entity_id: str,
    skip: int = 0,
    take: int = 100,
) -> List[object]:
    return await repo.list_comments(db, entity_type, entity_id, skip, take)


async def update_comment(
    db: Prisma,
    comment_id: str,
    payload: CommentUpdate,
    actor_id: str,
) -> object:
    comment = await repo.update_comment(db, comment_id, payload.body)
    if not comment:
        raise NotFoundError(f"Comment {comment_id} not found")
    await audit_service.record_audit(
        db,
        actor_id=actor_id,
        action="UPDATE",
        resource="Comment",
        record_id=comment_id,
        changes={"after": {"body": payload.body}},
    )
    return comment


async def delete_comment(db: Prisma, comment_id: str, actor_id: str) -> None:
    deleted = await repo.delete_comment(db, comment_id)
    if not deleted:
        raise NotFoundError(f"Comment {comment_id} not found")
    await audit_service.record_audit(
        db,
        actor_id=actor_id,
        action="DELETE",
        resource="Comment",
        record_id=comment_id,
        changes={"after": {"deleted": True}},
    )


# ── Email Templates ────────────────────────────────────────────────────────────

async def create_email_template(
    db: Prisma,
    payload: EmailTemplateCreate,
    actor_id: str,
) -> object:
    template = await repo.create_email_template(
        db,
        name=payload.name,
        subject=payload.subject,
        body=payload.body,
        variables=payload.variables,
        is_active=payload.isActive if payload.isActive is not None else True,
    )
    await audit_service.record_audit(
        db,
        actor_id=actor_id,
        action="CREATE",
        resource="EmailTemplate",
        record_id=template.id,
        changes={"after": {"name": template.name}},
    )
    return template


async def list_email_templates(
    db: Prisma,
    active_only: bool = False,
    skip: int = 0,
    take: int = 50,
) -> List[object]:
    return await repo.list_email_templates(db, active_only, skip, take)


async def get_email_template(db: Prisma, template_id: str) -> object:
    template = await repo.get_email_template(db, template_id)
    if not template:
        raise NotFoundError(f"Email template {template_id} not found")
    return template


async def update_email_template(
    db: Prisma,
    template_id: str,
    payload: EmailTemplateUpdate,
    actor_id: str,
) -> object:
    update_data = payload.model_dump(exclude_none=True)
    template = await repo.update_email_template(db, template_id, **update_data)
    if not template:
        raise NotFoundError(f"Email template {template_id} not found")
    await audit_service.record_audit(
        db,
        actor_id=actor_id,
        action="UPDATE",
        resource="EmailTemplate",
        record_id=template_id,
        changes={"after": update_data},
    )
    return template


async def delete_email_template(db: Prisma, template_id: str, actor_id: str) -> None:
    deleted = await repo.delete_email_template(db, template_id)
    if not deleted:
        raise NotFoundError(f"Email template {template_id} not found")
    await audit_service.record_audit(
        db,
        actor_id=actor_id,
        action="DELETE",
        resource="EmailTemplate",
        record_id=template_id,
        changes={"after": {"deleted": True}},
    )


def render_template(subject: str, body: str, variables: Dict[str, str]) -> tuple[str, str]:
    """Replace {{variable}} placeholders with provided values."""
    def replace_vars(text: str, vars: Dict[str, str]) -> str:
        for key, value in vars.items():
            text = text.replace(f"{{{{{key}}}}}", value)
        return text

    rendered_subject = replace_vars(subject, variables)
    rendered_body = replace_vars(body, variables)
    return rendered_subject, rendered_body


# ── Unified Communication Log ──────────────────────────────────────────────────

async def get_comm_log(
    db: Prisma,
    contact_id: Optional[str] = None,
    account_id: Optional[str] = None,
    skip: int = 0,
    take: int = 50,
) -> Dict[str, Any]:
    """Aggregate activities (email/call/meeting/chat) for a contact or account."""
    where: dict = {}
    if contact_id:
        where["relatedToId"] = contact_id
        where["relatedToType"] = "contact"
    elif account_id:
        where["relatedToId"] = account_id
        where["relatedToType"] = "account"

    activities = await db.activity.find_many(
        where=where,
        order={"occurredAt": "desc"},
        skip=skip,
        take=take,
    )
    total = await db.activity.count(where=where)

    entries = []
    for a in activities:
        entries.append({
            "id": a.id,
            "type": a.type,
            "subject": a.subject,
            "description": getattr(a, "body", None),
            "occurredAt": a.occurredAt.isoformat() if a.occurredAt else None,
            "createdAt": a.createdAt.isoformat(),
        })

    return {
        "contactId": contact_id,
        "accountId": account_id,
        "entries": entries,
        "total": total,
    }


# ── Slack/Teams integration ────────────────────────────────────────────────────

def build_slack_message(event_type: str, payload: Dict[str, Any]) -> Dict[str, Any]:
    """Build Slack message blocks for CRM events. Returns a dict payload for Slack API."""
    event_labels = {
        "DEAL_STAGE_CHANGED": "Deal Stage Changed",
        "TICKET_UPDATED": "Ticket Updated",
        "MENTION": "Mention",
        "SLA_BREACH": "SLA Breach",
        "CONTRACT_EXPIRING": "Contract Expiring",
    }
    label = event_labels.get(event_type, event_type)
    text = f"*{label}*\n" + "\n".join(
        f"• {k}: {v}" for k, v in payload.items() if k not in ("event_type",)
    )
    return {
        "text": text,
        "blocks": [
            {"type": "section", "text": {"type": "mrkdwn", "text": text}}
        ],
    }


async def post_to_slack(
    db: Prisma,
    event_type: str,
    payload: Dict[str, Any],
    webhook_url: Optional[str] = None,
) -> bool:
    """
    Post a CRM event notification to Slack via webhook.
    Returns True if successful, False otherwise.
    Uses httpx for async HTTP. If webhook_url is None, looks up integration config.
    """
    import httpx

    url = webhook_url
    if not url:
        # Look up configured Slack webhook from integration settings
        integration = await db.integrationconnection.find_first(
            where={"provider": "SLACK"}
        )
        if not integration:
            return False
        config = integration.config or {}
        url = config.get("webhookUrl") if isinstance(config, dict) else None
        if not url:
            return False

    message = build_slack_message(event_type, payload)
    try:
        async with httpx.AsyncClient(timeout=10) as client:
            resp = await client.post(url, json=message)
            return resp.status_code == 200
    except Exception:  # noqa: BLE001 — external call, tolerate failures
        return False
