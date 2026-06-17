"""Communications module — FastAPI router (COMM-3, COMM-4, COMM-5, COMM-6, COMM-7)."""
from __future__ import annotations
from typing import Optional

from fastapi import APIRouter, Depends, Query, Request

from app.db.client import get_db
from app.modules.auth.dependencies import require_auth
from prisma.models import User
from .schemas import (
    NotificationCreate,
    NotificationOut,
    CommentCreate,
    CommentUpdate,
    CommentOut,
    EmailTemplateCreate,
    EmailTemplateUpdate,
    EmailTemplateOut,
    EmailTemplatePreviewRequest,
    EmailTemplatePreviewOut,
    MentionCreate,
    MentionOut,
)
from . import service

router = APIRouter(prefix="/api/v1/comms", tags=["Communications"])


def _envelope(data, meta: Optional[dict] = None) -> dict:
    return {"data": data, "error": None, "meta": meta or {}}


# ── Notifications ──────────────────────────────────────────────────────────────

@router.get("/notifications", response_model=dict)
async def list_notifications(
    unread_only: bool = Query(False),
    skip: int = Query(0, ge=0),
    take: int = Query(50, ge=1, le=200),
    current_user: User = Depends(require_auth),
):
    db = get_db()
    items = await service.list_notifications(
        db, user_id=current_user.id, unread_only=unread_only, skip=skip, take=take
    )
    count = await service.count_unread(db, current_user.id)
    data = [NotificationOut.model_validate(n).model_dump() for n in items]
    return _envelope(data, {"unreadCount": count, "total": len(data)})


@router.post("/notifications", status_code=201, response_model=dict)
async def create_notification(
    payload: NotificationCreate,
    current_user: User = Depends(require_auth),
):
    db = get_db()
    notif = await service.create_notification(db, payload, actor_id=current_user.id)
    return _envelope(NotificationOut.model_validate(notif).model_dump(), {"created": True})


@router.patch("/notifications/{notification_id}/read", response_model=dict)
async def mark_notification_read(
    notification_id: str,
    current_user: User = Depends(require_auth),
):
    db = get_db()
    notif = await service.mark_read(db, notification_id, current_user.id, actor_id=current_user.id)
    return _envelope(NotificationOut.model_validate(notif).model_dump())


@router.post("/notifications/mark-all-read", response_model=dict)
async def mark_all_read(current_user: User = Depends(require_auth)):
    db = get_db()
    count = await service.mark_all_read(db, current_user.id, actor_id=current_user.id)
    return _envelope({"count": count})


# ── Mentions ───────────────────────────────────────────────────────────────────

@router.post("/mentions", status_code=201, response_model=dict)
async def create_mention(
    payload: MentionCreate,
    current_user: User = Depends(require_auth),
):
    db = get_db()
    from . import repository as repo
    mention = await repo.create_mention(
        db,
        entity_type=payload.entityType,
        entity_id=payload.entityId,
        mentioned_user_id=payload.mentionedUserId,
    )
    # Also create a notification for the mentioned user
    await repo.create_notification(
        db,
        user_id=payload.mentionedUserId,
        type="MENTION",
        title=f"You were mentioned in {payload.entityType}",
        entity_type=payload.entityType,
        entity_id=payload.entityId,
    )
    return _envelope(MentionOut.model_validate(mention).model_dump(), {"created": True})


# ── Unified Communication Log ──────────────────────────────────────────────────

@router.get("/log", response_model=dict)
async def get_comm_log(
    contact_id: Optional[str] = Query(None),
    account_id: Optional[str] = Query(None),
    skip: int = Query(0, ge=0),
    take: int = Query(50, ge=1, le=200),
    current_user: User = Depends(require_auth),
):
    db = get_db()
    result = await service.get_comm_log(
        db, contact_id=contact_id, account_id=account_id, skip=skip, take=take
    )
    return _envelope(result)


# ── Comments ───────────────────────────────────────────────────────────────────

@router.post("/comments", status_code=201, response_model=dict)
async def create_comment(
    payload: CommentCreate,
    current_user: User = Depends(require_auth),
):
    db = get_db()
    comment = await service.create_comment(db, payload, actor_id=current_user.id)
    return _envelope(CommentOut.model_validate(comment).model_dump(), {"created": True})


@router.get("/comments", response_model=dict)
async def list_comments(
    entity_type: str = Query(...),
    entity_id: str = Query(...),
    skip: int = Query(0, ge=0),
    take: int = Query(100, ge=1, le=500),
    current_user: User = Depends(require_auth),
):
    db = get_db()
    comments = await service.list_comments(db, entity_type, entity_id, skip, take)
    data = [CommentOut.model_validate(c).model_dump() for c in comments]
    return _envelope(data, {"total": len(data)})


@router.patch("/comments/{comment_id}", response_model=dict)
async def update_comment(
    comment_id: str,
    payload: CommentUpdate,
    current_user: User = Depends(require_auth),
):
    db = get_db()
    comment = await service.update_comment(db, comment_id, payload, actor_id=current_user.id)
    return _envelope(CommentOut.model_validate(comment).model_dump())


@router.delete("/comments/{comment_id}", status_code=204)
async def delete_comment(
    comment_id: str,
    current_user: User = Depends(require_auth),
):
    db = get_db()
    await service.delete_comment(db, comment_id, actor_id=current_user.id)
    return None


# ── Email Templates ────────────────────────────────────────────────────────────

@router.get("/email-templates", response_model=dict)
async def list_email_templates(
    active_only: bool = Query(False),
    skip: int = Query(0, ge=0),
    take: int = Query(50, ge=1, le=200),
    current_user: User = Depends(require_auth),
):
    db = get_db()
    templates = await service.list_email_templates(db, active_only, skip, take)
    data = [EmailTemplateOut.model_validate(t).model_dump() for t in templates]
    return _envelope(data, {"total": len(data)})


@router.post("/email-templates", status_code=201, response_model=dict)
async def create_email_template(
    payload: EmailTemplateCreate,
    current_user: User = Depends(require_auth),
):
    db = get_db()
    template = await service.create_email_template(db, payload, actor_id=current_user.id)
    return _envelope(EmailTemplateOut.model_validate(template).model_dump(), {"created": True})


@router.get("/email-templates/{template_id}", response_model=dict)
async def get_email_template(
    template_id: str,
    current_user: User = Depends(require_auth),
):
    db = get_db()
    template = await service.get_email_template(db, template_id)
    return _envelope(EmailTemplateOut.model_validate(template).model_dump())


@router.patch("/email-templates/{template_id}", response_model=dict)
async def update_email_template(
    template_id: str,
    payload: EmailTemplateUpdate,
    current_user: User = Depends(require_auth),
):
    db = get_db()
    template = await service.update_email_template(db, template_id, payload, actor_id=current_user.id)
    return _envelope(EmailTemplateOut.model_validate(template).model_dump())


@router.delete("/email-templates/{template_id}", status_code=204)
async def delete_email_template(
    template_id: str,
    current_user: User = Depends(require_auth),
):
    db = get_db()
    await service.delete_email_template(db, template_id, actor_id=current_user.id)
    return None


@router.post("/email-templates/{template_id}/preview", response_model=dict)
async def preview_email_template(
    template_id: str,
    payload: EmailTemplatePreviewRequest,
    current_user: User = Depends(require_auth),
):
    db = get_db()
    template = await service.get_email_template(db, template_id)
    rendered_subject, rendered_body = service.render_template(
        template.subject, template.body, payload.variables
    )
    return _envelope(EmailTemplatePreviewOut(subject=rendered_subject, body=rendered_body).model_dump())


# ── Slack/Teams Event Dispatch ─────────────────────────────────────────────────

@router.post("/slack/notify", response_model=dict)
async def notify_slack(
    request: Request,
    current_user: User = Depends(require_auth),
):
    """Manually trigger a Slack notification for a CRM event."""
    body = await request.json()
    event_type = body.get("eventType", "GENERAL")
    payload = body.get("payload", {})
    db = get_db()
    success = await service.post_to_slack(db, event_type, payload)
    return _envelope({"sent": success})
