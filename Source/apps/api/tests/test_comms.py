"""Unit tests for EPIC-COMM — Communications & Collaboration module."""
from __future__ import annotations
import pytest
from unittest.mock import AsyncMock, MagicMock, patch
from datetime import datetime, timezone

# ── Schemas parse tests (COMM-2) ───────────────────────────────────────────────

from app.modules.comms.schemas import (
    NotificationCreate,
    NotificationTypeEnum,
    CommentCreate,
    CommentUpdate,
    EmailTemplateCreate,
    EmailTemplateUpdate,
    EmailTemplatePreviewRequest,
    MentionCreate,
)


class TestNotificationSchema:
    def test_create_notification_defaults(self):
        n = NotificationCreate(userId="user-1", title="Hello")
        assert n.type == NotificationTypeEnum.GENERAL
        assert n.body is None

    def test_create_notification_all_fields(self):
        n = NotificationCreate(
            userId="user-1",
            type=NotificationTypeEnum.MENTION,
            title="You were mentioned",
            body="@john mentioned you",
            entityType="ticket",
            entityId="ticket-1",
        )
        assert n.type == NotificationTypeEnum.MENTION
        assert n.entityType == "ticket"

    def test_notification_type_enum_values(self):
        assert NotificationTypeEnum.MENTION == "MENTION"
        assert NotificationTypeEnum.SLA_BREACH == "SLA_BREACH"
        assert NotificationTypeEnum.INVOICE_OVERDUE == "INVOICE_OVERDUE"


class TestCommentSchema:
    def test_create_comment_valid(self):
        c = CommentCreate(body="Hello world", entityType="ticket", entityId="t-1")
        assert c.body == "Hello world"
        assert c.parentId is None

    def test_create_comment_empty_body_fails(self):
        with pytest.raises(Exception):
            CommentCreate(body="", entityType="ticket", entityId="t-1")

    def test_update_comment(self):
        u = CommentUpdate(body="Updated")
        assert u.body == "Updated"


class TestEmailTemplateSchema:
    def test_create_template(self):
        t = EmailTemplateCreate(
            name="Welcome",
            subject="Hello {{name}}",
            body="<p>Dear {{name}},</p>",
            variables={"name": "string"},
        )
        assert t.name == "Welcome"
        assert t.isActive is True

    def test_preview_request(self):
        p = EmailTemplatePreviewRequest(variables={"name": "John"})
        assert p.variables["name"] == "John"

    def test_empty_preview_request(self):
        p = EmailTemplatePreviewRequest()
        assert p.variables == {}


# ── Repository unit tests (COMM-1) ────────────────────────────────────────────

from app.modules.comms.repository import parse_mentions


class TestParseMentions:
    def test_parse_single_mention(self):
        result = parse_mentions("Hello @john, how are you?")
        assert result == ["john"]

    def test_parse_multiple_mentions(self):
        result = parse_mentions("@alice and @bob should review this")
        assert "alice" in result
        assert "bob" in result

    def test_no_mentions(self):
        result = parse_mentions("No mentions here")
        assert result == []

    def test_mention_at_start(self):
        result = parse_mentions("@admin please check")
        assert result == ["admin"]


# ── Service tests ─────────────────────────────────────────────────────────────

from app.modules.comms.service import render_template, build_slack_message


class TestRenderTemplate:
    def test_render_single_variable(self):
        subject, body = render_template(
            "Hello {{name}}", "Dear {{name}}", {"name": "John"}
        )
        assert subject == "Hello John"
        assert body == "Dear John"

    def test_render_multiple_variables(self):
        subject, body = render_template(
            "Invoice {{invoiceNumber}} for {{clientName}}",
            "<p>Amount: {{amount}}</p>",
            {"invoiceNumber": "INV-001", "clientName": "Acme", "amount": "₹10,000"},
        )
        assert "INV-001" in subject
        assert "Acme" in subject
        assert "₹10,000" in body

    def test_render_missing_variable_keeps_placeholder(self):
        subject, body = render_template("Hello {{name}}", "Hi {{name}}", {})
        assert "{{name}}" in subject

    def test_render_empty_variables(self):
        subject, body = render_template("No vars", "No vars", {})
        assert subject == "No vars"
        assert body == "No vars"


class TestBuildSlackMessage:
    def test_deal_stage_changed(self):
        payload = {"deal": "Acme Deal", "stage": "Proposal"}
        msg = build_slack_message("DEAL_STAGE_CHANGED", payload)
        assert "text" in msg
        assert "blocks" in msg
        assert "Deal Stage Changed" in msg["text"]
        assert "Acme Deal" in msg["text"]

    def test_ticket_updated(self):
        payload = {"ticket": "TKT-001", "status": "RESOLVED"}
        msg = build_slack_message("TICKET_UPDATED", payload)
        assert "Ticket Updated" in msg["text"]

    def test_unknown_event_type(self):
        msg = build_slack_message("UNKNOWN_EVENT", {"foo": "bar"})
        assert "UNKNOWN_EVENT" in msg["text"]

    def test_blocks_structure(self):
        msg = build_slack_message("GENERAL", {"info": "test"})
        assert isinstance(msg["blocks"], list)
        assert msg["blocks"][0]["type"] == "section"


# ── Notification service async tests ─────────────────────────────────────────

@pytest.mark.asyncio
async def test_process_mentions_no_users():
    """process_mentions with no @mentions returns empty list."""
    from app.modules.comms.service import process_mentions

    db = AsyncMock()
    db.user.find_many = AsyncMock(return_value=[])

    result = await process_mentions(db, "No mentions here", "ticket", "t-1", "actor-1")
    assert result == []


@pytest.mark.asyncio
async def test_process_mentions_creates_notification():
    """process_mentions with a valid user creates mention + notification."""
    from app.modules.comms.service import process_mentions

    mock_user = MagicMock()
    mock_user.id = "user-123"
    mock_user.email = "john@example.com"

    db = AsyncMock()
    db.user.find_many = AsyncMock(return_value=[mock_user])
    db.mention = AsyncMock()
    db.mention.create = AsyncMock(return_value=MagicMock(id="mention-1"))
    db.notification = AsyncMock()
    db.notification.create = AsyncMock(return_value=MagicMock(id="notif-1"))

    result = await process_mentions(db, "@john please review", "ticket", "t-1", "actor-1")
    assert "user-123" in result
    db.notification.create.assert_called_once()


@pytest.mark.asyncio
async def test_mark_all_read():
    """mark_all_read delegates to repo and calls audit."""
    from app.modules.comms.service import mark_all_read

    db = AsyncMock()
    db.notification.update_many = AsyncMock(return_value=MagicMock(count=5))
    db.auditlog = AsyncMock()
    db.auditlog.create = AsyncMock(return_value=MagicMock())

    count = await mark_all_read(db, "user-1", actor_id="user-1")
    assert count == 5


@pytest.mark.asyncio
async def test_list_notifications():
    """list_notifications returns items from repo."""
    from app.modules.comms.service import list_notifications

    mock_notif = MagicMock()
    mock_notif.id = "n-1"
    db = AsyncMock()
    db.notification.find_many = AsyncMock(return_value=[mock_notif])

    result = await list_notifications(db, "user-1")
    assert len(result) == 1


@pytest.mark.asyncio
async def test_create_comment_calls_audit():
    """create_comment creates comment + processes mentions + writes audit."""
    from app.modules.comms.service import create_comment
    from app.modules.comms.schemas import CommentCreate

    db = AsyncMock()
    mock_comment = MagicMock()
    mock_comment.id = "comment-1"
    mock_comment.body = "test"
    mock_comment.entityType = "ticket"
    mock_comment.entityId = "t-1"
    mock_comment.authorId = "user-1"
    mock_comment.createdAt = datetime.now(timezone.utc)
    mock_comment.updatedAt = datetime.now(timezone.utc)
    mock_comment.deletedAt = None

    db.comment.create = AsyncMock(return_value=mock_comment)
    db.user.find_many = AsyncMock(return_value=[])
    db.auditlog = AsyncMock()
    db.auditlog.create = AsyncMock(return_value=MagicMock())

    payload = CommentCreate(body="test comment", entityType="ticket", entityId="t-1")
    result = await create_comment(db, payload, actor_id="user-1")
    assert result.id == "comment-1"
    db.comment.create.assert_called_once()


@pytest.mark.asyncio
async def test_comm_log_aggregation():
    """get_comm_log aggregates activities by contact_id."""
    from app.modules.comms.service import get_comm_log

    mock_activity = MagicMock()
    mock_activity.id = "act-1"
    mock_activity.type = "EMAIL"
    mock_activity.subject = "Follow up"
    mock_activity.body = "Sent follow-up email"
    mock_activity.occurredAt = datetime.now(timezone.utc)
    mock_activity.createdAt = datetime.now(timezone.utc)

    db = AsyncMock()
    db.activity.find_many = AsyncMock(return_value=[mock_activity])
    db.activity.count = AsyncMock(return_value=1)

    result = await get_comm_log(db, contact_id="contact-1")
    assert result["contactId"] == "contact-1"
    assert result["total"] == 1
    assert len(result["entries"]) == 1
    assert result["entries"][0]["type"] == "EMAIL"


@pytest.mark.asyncio
async def test_comm_log_ordering():
    """get_comm_log returns entries sorted by occurredAt desc."""
    from app.modules.comms.service import get_comm_log

    act1 = MagicMock()
    act1.id = "act-1"
    act1.type = "EMAIL"
    act1.subject = "First"
    act1.body = None
    act1.occurredAt = datetime(2024, 1, 1, tzinfo=timezone.utc)
    act1.createdAt = datetime(2024, 1, 1, tzinfo=timezone.utc)

    act2 = MagicMock()
    act2.id = "act-2"
    act2.type = "CALL"
    act2.subject = "Second"
    act2.body = None
    act2.occurredAt = datetime(2024, 1, 2, tzinfo=timezone.utc)
    act2.createdAt = datetime(2024, 1, 2, tzinfo=timezone.utc)

    db = AsyncMock()
    # Prisma returns in requested order (desc), simulate that
    db.activity.find_many = AsyncMock(return_value=[act2, act1])
    db.activity.count = AsyncMock(return_value=2)

    result = await get_comm_log(db, contact_id="contact-1")
    # First entry should be the more recent one
    assert result["entries"][0]["id"] == "act-2"
    assert result["entries"][1]["id"] == "act-1"
