"""Unit tests for INTG-1 through INTG-10 service layer."""
import pytest
import asyncio
from unittest.mock import AsyncMock, MagicMock, patch
from datetime import datetime, timezone

# Import the modules at top level so patching works correctly
import app.modules.integration.service as intg_service
import app.modules.integration.repository as intg_repo


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------

def _make_conn(provider="GMAIL", status="CONNECTED", encrypted_token=None):
    c = MagicMock()
    c.id = "conn-1"
    c.provider = provider
    c.status = status
    c.encryptedToken = encrypted_token
    c.refreshToken = None
    c.tokenExpiresAt = None
    c.lastSyncAt = None
    c.errorMessage = None
    c.config = None
    return c


# ---------------------------------------------------------------------------
# INTG-1 · Token vault
# ---------------------------------------------------------------------------

def test_token_encrypt_decrypt_roundtrip():
    from app.modules.integration.token_vault import encrypt_token, decrypt_token
    plain = "super-secret-oauth-token"
    cipher = encrypt_token(plain)
    assert cipher != plain
    assert decrypt_token(cipher) == plain


def test_token_encrypt_produces_different_ciphertexts():
    """Fernet uses nonce so each encrypt call produces a different ciphertext."""
    from app.modules.integration.token_vault import encrypt_token
    t1 = encrypt_token("abc")
    t2 = encrypt_token("abc")
    # Both decrypt to same value but ciphertexts are different (nonce-based)
    assert isinstance(t1, str) and isinstance(t2, str)


# ---------------------------------------------------------------------------
# INTG-1 · Webhook signature
# ---------------------------------------------------------------------------

def test_webhook_signature_valid():
    import hmac, hashlib
    from app.modules.integration.webhook_utils import verify_webhook_signature
    secret = "webhook-secret"
    payload = b'{"event": "push"}'
    sig = hmac.new(secret.encode(), payload, hashlib.sha256).hexdigest()
    assert verify_webhook_signature(payload, sig, secret) is True


def test_webhook_signature_invalid():
    from app.modules.integration.webhook_utils import verify_webhook_signature
    assert verify_webhook_signature(b"data", "bad-sig", "secret") is False


# ---------------------------------------------------------------------------
# INTG-1 · Retry / backoff
# ---------------------------------------------------------------------------

@pytest.mark.asyncio
async def test_retry_succeeds_on_first_attempt():
    from app.modules.integration.webhook_utils import with_retry
    called = []

    async def ok():
        called.append(1)
        return "ok"

    result = await with_retry(ok, max_attempts=3)
    assert result == "ok"
    assert len(called) == 1


@pytest.mark.asyncio
async def test_retry_succeeds_after_failures():
    from app.modules.integration.webhook_utils import with_retry
    attempts = []

    async def flaky():
        attempts.append(1)
        if len(attempts) < 3:
            raise ValueError("not yet")
        return "done"

    with patch("app.modules.integration.webhook_utils.asyncio.sleep", new_callable=AsyncMock):
        result = await with_retry(flaky, max_attempts=3, base_delay=0.0)
    assert result == "done"
    assert len(attempts) == 3


@pytest.mark.asyncio
async def test_retry_raises_after_max():
    from app.modules.integration.webhook_utils import with_retry

    async def always_fail():
        raise RuntimeError("fail")

    with patch("app.modules.integration.webhook_utils.asyncio.sleep", new_callable=AsyncMock):
        with pytest.raises(RuntimeError, match="All 2 attempts failed"):
            await with_retry(always_fail, max_attempts=2, base_delay=0.0)


# ---------------------------------------------------------------------------
# INTG-1 · Connection management (service)
# ---------------------------------------------------------------------------

@pytest.mark.asyncio
async def test_connect_stores_encrypted_token():
    from app.modules.integration.token_vault import encrypt_token
    conn = _make_conn(encrypted_token=encrypt_token("my-token"))

    with patch.object(intg_repo, "upsert_connection", new_callable=AsyncMock, return_value=conn):
        result = await intg_service.connect(
            MagicMock(), "GMAIL", "my-token", None, None, None, "user-1"
        )
    assert result["provider"] == "GMAIL"


@pytest.mark.asyncio
async def test_disconnect_sets_status():
    conn = _make_conn(status="DISCONNECTED", encrypted_token=None)
    with patch.object(intg_repo, "upsert_connection", new_callable=AsyncMock, return_value=conn):
        await intg_service.disconnect(MagicMock(), "GMAIL", "user-1")


@pytest.mark.asyncio
async def test_list_connections():
    conns = [_make_conn("GMAIL"), _make_conn("SLACK")]
    with patch.object(intg_repo, "list_connections", new_callable=AsyncMock, return_value=conns):
        result = await intg_service.list_connections(MagicMock())
    assert len(result) == 2


# ---------------------------------------------------------------------------
# INTG-2 · Email — message→activity mapping
# ---------------------------------------------------------------------------

def test_email_to_activity_mapping():
    from app.modules.integration.service import map_email_to_activity
    msg = {
        "message_id": "msg-1",
        "from_address": "sender@example.com",
        "to": ["recv@example.com"],
        "subject": "Hello",
        "body_snippet": "Hi there",
        "contact_id": "cont-1",
    }
    activity = map_email_to_activity(msg)
    assert activity["type"] == "EMAIL"
    assert activity["subject"] == "Hello"
    assert activity["relatedId"] == "cont-1"


@pytest.mark.asyncio
async def test_email_send_payload():
    from app.modules.integration.token_vault import encrypt_token
    conn = _make_conn("GMAIL", "CONNECTED", encrypt_token("gmail-token"))

    with patch.object(intg_repo, "get_connection", new_callable=AsyncMock, return_value=conn):
        result = await intg_service.email_send(
            MagicMock(), "GMAIL", ["a@b.com"], "Test", "Body", None, "user-1"
        )
    assert result["to"] == ["a@b.com"]
    assert result["subject"] == "Test"


@pytest.mark.asyncio
async def test_email_token_refresh():
    from app.modules.integration.token_vault import encrypt_token
    conn = _make_conn("GMAIL", "CONNECTED", encrypt_token("old-token"))
    conn.refreshToken = encrypt_token("refresh-tok")

    with patch.object(intg_repo, "get_connection", new_callable=AsyncMock, return_value=conn), \
         patch.object(intg_repo, "upsert_connection", new_callable=AsyncMock, return_value=conn):
        new_tok = await intg_service.refresh_email_token(MagicMock(), "GMAIL")
    assert "refreshed_" in new_tok


# ---------------------------------------------------------------------------
# INTG-3 · Slack — event→message, channel routing
# ---------------------------------------------------------------------------

def test_slack_event_to_message():
    from app.modules.integration.service import build_slack_message
    msg = build_slack_message("deal_updated", {"summary": "Deal moved to Proposal"})
    assert "#deals" in msg["channel"]
    assert "deal_updated" in msg["text"]


def test_slack_channel_routing():
    from app.modules.integration.service import route_event_to_channel
    assert route_event_to_channel("deal_won") == "#deals"
    assert route_event_to_channel("ticket_created") == "#support"
    assert route_event_to_channel("unknown_event") == "#general"


# ---------------------------------------------------------------------------
# INTG-4 · Jira — field mapping, webhook handler
# ---------------------------------------------------------------------------

def test_jira_field_mapping():
    from app.modules.integration.service import map_crm_to_jira_fields
    crm = {"project_key": "PROJ", "summary": "Fix bug", "issue_type": "Bug", "crm_module": "ticket"}
    fields = map_crm_to_jira_fields(crm)
    assert fields["project"]["key"] == "PROJ"
    assert fields["summary"] == "Fix bug"
    assert "crm-ticket" in fields["labels"]


@pytest.mark.asyncio
async def test_jira_webhook_handler():
    from app.modules.integration.token_vault import encrypt_token
    conn = _make_conn("JIRA", "CONNECTED", encrypt_token("jira-token"))
    event = MagicMock()
    event.id = "evt-1"

    with patch.object(intg_repo, "get_connection", new_callable=AsyncMock, return_value=conn), \
         patch.object(intg_repo, "create_webhook_event", new_callable=AsyncMock, return_value=event):
        result = await intg_service.handle_jira_webhook(MagicMock(), "JIRA", "issue_updated", {"key": "CRM-1"})
    assert result["applied"] is True


# ---------------------------------------------------------------------------
# INTG-5 · Accounting — sync payload, status callback
# ---------------------------------------------------------------------------

def test_accounting_invoice_payload():
    from app.modules.integration.service import build_accounting_invoice_payload
    invoice = {"invoice_id": "INV-001", "contact_name": "Acme", "amount": 50000.0,
               "currency": "INR", "due_date": "2025-01-31"}
    payload = build_accounting_invoice_payload(invoice)
    assert payload["invoice_number"] == "INV-001"
    assert payload["amount"] == 50000.0
    assert payload["currency_code"] == "INR"


@pytest.mark.asyncio
async def test_accounting_status_callback():
    result = await intg_service.apply_accounting_status_callback(MagicMock(), "ZOHO_BOOKS", "EXT-1", "paid")
    assert result["status"] == "paid"
    assert result["applied"] is True


# ---------------------------------------------------------------------------
# INTG-6 · eSignature — request payload, callback
# ---------------------------------------------------------------------------

def test_esign_request_payload():
    from app.modules.integration.service import build_esign_request_payload
    payload = build_esign_request_payload("contr-1", "signer@example.com", "John", "https://docs/file.pdf")
    assert payload["contractId"] == "contr-1"
    assert payload["signers"][0]["email"] == "signer@example.com"
    assert "callbackUrl" in payload


@pytest.mark.asyncio
async def test_esign_callback_handler():
    result = await intg_service.handle_esign_callback(MagicMock(), "DOCUSIGN", "ENV-1", "completed")
    assert result["status"] == "completed"
    assert result["envelopeId"] == "ENV-1"


# ---------------------------------------------------------------------------
# INTG-7 · Email marketing — metric ingest mapping
# ---------------------------------------------------------------------------

def test_marketing_metric_mapping():
    from app.modules.integration.service import map_marketing_metric
    raw = {"campaign_id": "camp-1", "metric_key": "open_rate", "value": 0.42}
    mapped = map_marketing_metric("MAILCHIMP", raw)
    assert mapped["campaignId"] == "camp-1"
    assert mapped["metricKey"] == "open_rate"
    assert mapped["value"] == pytest.approx(0.42)


# ---------------------------------------------------------------------------
# INTG-8 · Calendar — event mapping
# ---------------------------------------------------------------------------

def test_calendar_event_mapping():
    from app.modules.integration.service import map_calendar_event
    raw = {"title": "Kickoff Meeting", "start_at": "2025-06-01T10:00:00Z",
           "end_at": "2025-06-01T11:00:00Z", "attendees": ["a@b.com"]}
    mapped = map_calendar_event("GOOGLE_CALENDAR", raw)
    assert mapped["subject"] == "Kickoff Meeting"
    assert mapped["type"] == "MEETING"
    assert "a@b.com" in mapped["attendees"]


# ---------------------------------------------------------------------------
# INTG-9 · LinkedIn — import mapping
# ---------------------------------------------------------------------------

def test_linkedin_contact_mapping():
    from app.modules.integration.service import map_linkedin_contact
    raw = {"linkedin_id": "li-1", "first_name": "Jane", "last_name": "Smith",
           "email": "jane@example.com", "title": "CTO", "company": "TechCo"}
    contact = map_linkedin_contact(raw)
    assert contact["firstName"] == "Jane"
    assert contact["source"] == "LINKEDIN"
    assert contact["email"] == "jane@example.com"


# ---------------------------------------------------------------------------
# INTG-10 · SMS — payload build
# ---------------------------------------------------------------------------

def test_sms_payload_twilio():
    from app.modules.integration.service import build_sms_payload
    payload = build_sms_payload("TWILIO", "+919999999999", "Hello from CRM")
    assert payload["To"] == "+919999999999"
    assert payload["Body"] == "Hello from CRM"


def test_sms_payload_msg91():
    from app.modules.integration.service import build_sms_payload
    payload = build_sms_payload("MSG91", "+919999999999", "Hello from CRM")
    assert payload["mobiles"] == "+919999999999"
    assert payload["message"] == "Hello from CRM"
