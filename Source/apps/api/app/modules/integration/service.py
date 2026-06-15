"""Integration service — connector business logic for all INTG tickets."""
from __future__ import annotations

import logging
from datetime import datetime, timezone
from typing import Any, Optional

from prisma import Prisma

from app.core.errors import NotFoundError, DomainError
from . import repository as repo
from .token_vault import encrypt_token, decrypt_token
from .webhook_utils import verify_webhook_signature, with_retry

logger = logging.getLogger(__name__)

# ---------------------------------------------------------------------------
# INTG-1 · Connector framework
# ---------------------------------------------------------------------------

async def connect(db: Prisma, provider: str, access_token: str, refresh_token: Optional[str],
                  token_expires_at: Optional[datetime], config: Optional[dict],
                  actor_id: str) -> dict:
    """Register/update an integration connection with encrypted tokens."""
    data: dict[str, Any] = {
        "status": "CONNECTED",
        "encryptedToken": encrypt_token(access_token),
        "lastSyncAt": datetime.now(timezone.utc),
    }
    if refresh_token:
        data["refreshToken"] = encrypt_token(refresh_token)
    if token_expires_at:
        data["tokenExpiresAt"] = token_expires_at
    if config:
        data["config"] = config

    conn = await repo.upsert_connection(db, provider, data)
    logger.info("Integration connected: provider=%s actor=%s", provider, actor_id)
    return _conn_to_dict(conn)


async def disconnect(db: Prisma, provider: str, actor_id: str) -> None:
    """Disconnect an integration (clear tokens, set status DISCONNECTED)."""
    await repo.upsert_connection(db, provider, {
        "status": "DISCONNECTED",
        "encryptedToken": None,
        "refreshToken": None,
        "tokenExpiresAt": None,
        "errorMessage": None,
    })
    logger.info("Integration disconnected: provider=%s actor=%s", provider, actor_id)


async def list_connections(db: Prisma) -> list[dict]:
    conns = await repo.list_connections(db)
    return [_conn_to_dict(c) for c in conns]


async def get_connection_status(db: Prisma, provider: str) -> dict:
    conn = await repo.get_connection(db, provider)
    if not conn:
        return {"provider": provider, "status": "DISCONNECTED", "connected": False}
    return _conn_to_dict(conn)


async def ingest_webhook(db: Prisma, provider: str, event_type: str, payload: dict,
                         signature: Optional[str], webhook_secret: Optional[str]) -> dict:
    """Receive, verify and store a webhook event."""
    if signature and webhook_secret:
        raw = str(payload).encode()
        if not verify_webhook_signature(raw, signature, webhook_secret):
            raise DomainError("Webhook signature verification failed")

    conn = await repo.get_connection(db, provider)
    if not conn:
        raise NotFoundError(f"No connection registered for provider: {provider}")

    event = await repo.create_webhook_event(db, str(conn.id), event_type, payload)
    return {"eventId": str(event.id), "processed": False}


def get_plain_token(conn) -> str:
    """Decrypt and return the access token for an active connection."""
    if not conn or not conn.encryptedToken:
        raise DomainError("Integration not connected or token missing")
    return decrypt_token(conn.encryptedToken)


def _conn_to_dict(conn) -> dict:
    return {
        "id": str(conn.id),
        "provider": conn.provider.value if hasattr(conn.provider, "value") else conn.provider,
        "status": conn.status.value if hasattr(conn.status, "value") else conn.status,
        "lastSyncAt": conn.lastSyncAt.isoformat() if conn.lastSyncAt else None,
        "tokenExpiresAt": conn.tokenExpiresAt.isoformat() if conn.tokenExpiresAt else None,
        "errorMessage": conn.errorMessage,
        "config": conn.config,
        "connected": (conn.status.value if hasattr(conn.status, "value") else conn.status) == "CONNECTED",
    }


# ---------------------------------------------------------------------------
# INTG-2 · Email sync (Gmail / Outlook)
# ---------------------------------------------------------------------------

async def email_send(db: Prisma, provider: str, to: list[str], subject: str, body: str,
                     contact_id: Optional[str], actor_id: str) -> dict:
    """Send an email via connected provider (mock HTTP call — real impl uses provider SDK)."""
    conn = await repo.get_connection(db, provider)
    token = get_plain_token(conn)

    payload = {"to": to, "subject": subject, "body": body, "token_used": bool(token)}

    async def _send():
        # In production: call Gmail API / Microsoft Graph with `token`
        logger.info("EMAIL SEND mock — provider=%s to=%s subject=%s", provider, to, subject)
        return payload

    result = await with_retry(_send)
    logger.info("Email sent: provider=%s actor=%s", provider, actor_id)
    return result


def map_email_to_activity(message: dict) -> dict:
    """Map a raw email message dict to an Activity-compatible dict."""
    return {
        "type": "EMAIL",
        "subject": message.get("subject", "(no subject)"),
        "description": message.get("body_snippet", ""),
        "relatedType": "CONTACT",
        "relatedId": message.get("contact_id"),
        "metadata": {
            "messageId": message.get("message_id"),
            "from": message.get("from_address"),
            "to": message.get("to", []),
        },
    }


async def refresh_email_token(db: Prisma, provider: str) -> str:
    """Refresh OAuth token for email provider and store encrypted result."""
    conn = await repo.get_connection(db, provider)
    if not conn or not conn.refreshToken:
        raise DomainError("No refresh token available")
    refresh_tok = decrypt_token(conn.refreshToken)

    # Mock refresh — real impl calls provider token endpoint
    new_token = f"refreshed_{refresh_tok[:8]}"
    await repo.upsert_connection(db, provider, {
        "encryptedToken": encrypt_token(new_token),
        "lastSyncAt": datetime.now(timezone.utc),
    })
    return new_token


# ---------------------------------------------------------------------------
# INTG-3 · Slack / Teams
# ---------------------------------------------------------------------------

SLACK_CHANNEL_ROUTING: dict[str, str] = {
    "deal": "#deals",
    "ticket": "#support",
    "mention": "#general",
}


def route_event_to_channel(event_type: str) -> str:
    """Return the Slack/Teams channel for a given event type."""
    for key, channel in SLACK_CHANNEL_ROUTING.items():
        if key in event_type.lower():
            return channel
    return "#general"


def build_slack_message(event_type: str, payload: dict) -> dict:
    """Build a Slack message block from a CRM event."""
    channel = route_event_to_channel(event_type)
    text = f"[{event_type}] {payload.get('summary', str(payload))}"
    return {"channel": channel, "text": text, "event_type": event_type}


async def post_to_slack(db: Prisma, provider: str, channel: str, text: str) -> dict:
    conn = await repo.get_connection(db, provider)
    token = get_plain_token(conn)

    async def _post():
        logger.info("SLACK POST mock — provider=%s channel=%s text=%s", provider, channel, text)
        return {"ok": True, "channel": channel, "text": text}

    return await with_retry(_post)


# ---------------------------------------------------------------------------
# INTG-4 · Jira / Azure DevOps
# ---------------------------------------------------------------------------

def map_crm_to_jira_fields(crm_data: dict) -> dict:
    """Map CRM record fields to Jira issue fields."""
    return {
        "project": {"key": crm_data.get("project_key", "CRM")},
        "summary": crm_data.get("summary", ""),
        "description": crm_data.get("description", ""),
        "issuetype": {"name": crm_data.get("issue_type", "Task")},
        "labels": [f"crm-{crm_data.get('crm_module', 'general')}"],
    }


async def create_jira_issue(db: Prisma, provider: str, issue_data: dict) -> dict:
    conn = await repo.get_connection(db, provider)
    token = get_plain_token(conn)
    fields = map_crm_to_jira_fields(issue_data)

    async def _create():
        logger.info("JIRA CREATE ISSUE mock — provider=%s fields=%s", provider, fields)
        return {"key": "CRM-001", "id": "10001", "fields": fields}

    return await with_retry(_create)


async def handle_jira_webhook(db: Prisma, provider: str, event_type: str, payload: dict) -> dict:
    """Ingest a Jira webhook event and apply field updates to CRM records."""
    conn = await repo.get_connection(db, provider)
    if not conn:
        raise NotFoundError(f"No {provider} connection found")

    event = await repo.create_webhook_event(db, str(conn.id), event_type, payload)
    # In production: parse payload and update linked CRM record (Project/Task)
    logger.info("Jira webhook ingested: event=%s id=%s", event_type, event.id)
    return {"eventId": str(event.id), "applied": True}


# ---------------------------------------------------------------------------
# INTG-5 · Accounting (Zoho Books / QuickBooks)
# ---------------------------------------------------------------------------

def build_accounting_invoice_payload(invoice: dict) -> dict:
    """Build the provider-agnostic accounting invoice sync payload."""
    return {
        "customer_name": invoice.get("contact_name"),
        "invoice_number": invoice.get("invoice_id"),
        "amount": invoice.get("amount"),
        "currency_code": invoice.get("currency", "INR"),
        "due_date": invoice.get("due_date"),
        "line_items": invoice.get("line_items", []),
    }


async def sync_invoice_to_accounting(db: Prisma, provider: str, invoice: dict) -> dict:
    conn = await repo.get_connection(db, provider)
    token = get_plain_token(conn)
    payload = build_accounting_invoice_payload(invoice)

    async def _sync():
        logger.info("ACCOUNTING SYNC mock — provider=%s payload=%s", provider, payload)
        return {"externalId": "EXT-INV-001", "status": "created", "payload": payload}

    return await with_retry(_sync)


async def apply_accounting_status_callback(db: Prisma, provider: str, external_id: str, status: str) -> dict:
    """Handle a payment-status callback from the accounting system."""
    logger.info("Accounting callback: provider=%s externalId=%s status=%s", provider, external_id, status)
    return {"externalInvoiceId": external_id, "status": status, "applied": True}


# ---------------------------------------------------------------------------
# INTG-6 · eSignature (DocuSign / Zoho Sign)
# ---------------------------------------------------------------------------

def build_esign_request_payload(contract_id: str, signer_email: str, signer_name: str,
                                 document_url: str) -> dict:
    return {
        "contractId": contract_id,
        "signers": [{"email": signer_email, "name": signer_name}],
        "documentUrl": document_url,
        "callbackUrl": "/api/v1/integrations/webhooks/esign",
    }


async def create_esign_envelope(db: Prisma, provider: str, contract_id: str,
                                 signer_email: str, signer_name: str, document_url: str) -> dict:
    conn = await repo.get_connection(db, provider)
    token = get_plain_token(conn)
    payload = build_esign_request_payload(contract_id, signer_email, signer_name, document_url)

    async def _create():
        logger.info("ESIGN CREATE mock — provider=%s contract=%s", provider, contract_id)
        return {"envelopeId": "ENV-001", "status": "sent", "payload": payload}

    return await with_retry(_create)


async def handle_esign_callback(db: Prisma, provider: str, envelope_id: str, status: str) -> dict:
    logger.info("eSign callback: provider=%s envelope=%s status=%s", provider, envelope_id, status)
    return {"envelopeId": envelope_id, "status": status, "applied": True}


# ---------------------------------------------------------------------------
# INTG-7 · Email marketing (Mailchimp / SendGrid)
# ---------------------------------------------------------------------------

async def send_marketing_campaign(db: Prisma, provider: str, campaign_id: str,
                                   list_id: str, subject: str, body_html: str) -> dict:
    conn = await repo.get_connection(db, provider)
    token = get_plain_token(conn)

    async def _send():
        logger.info("MARKETING SEND mock — provider=%s campaign=%s", provider, campaign_id)
        return {"campaignId": campaign_id, "sent": True, "provider": provider}

    return await with_retry(_send)


def map_marketing_metric(provider: str, raw: dict) -> dict:
    """Normalise a raw marketing metric webhook payload."""
    return {
        "provider": provider,
        "campaignId": raw.get("campaign_id") or raw.get("campaignId"),
        "metricKey": raw.get("metric_key") or raw.get("event", "open_rate"),
        "value": float(raw.get("value", 0)),
    }


async def ingest_marketing_metrics(db: Prisma, provider: str, campaign_id: str,
                                    metric_key: str, value: float) -> dict:
    mapped = map_marketing_metric(provider, {"campaign_id": campaign_id, "metric_key": metric_key, "value": value})
    logger.info("Marketing metric ingested: %s", mapped)
    return mapped


# ---------------------------------------------------------------------------
# INTG-8 · Calendar sync (Google Calendar / Outlook)
# ---------------------------------------------------------------------------

def map_calendar_event(provider: str, raw: dict) -> dict:
    """Map a raw calendar event to CRM Activity format."""
    return {
        "type": "MEETING",
        "subject": raw.get("title", "Meeting"),
        "scheduledAt": raw.get("start_at"),
        "endAt": raw.get("end_at"),
        "attendees": raw.get("attendees", []),
        "provider": provider,
        "externalEventId": raw.get("external_id"),
        "crm_activity_id": raw.get("crm_activity_id"),
    }


async def sync_calendar_event(db: Prisma, provider: str, event: dict) -> dict:
    conn = await repo.get_connection(db, provider)
    token = get_plain_token(conn)
    mapped = map_calendar_event(provider, event)

    async def _sync():
        logger.info("CALENDAR SYNC mock — provider=%s title=%s", provider, mapped["subject"])
        return {"externalEventId": "EVT-001", "synced": True, "event": mapped}

    return await with_retry(_sync)


# ---------------------------------------------------------------------------
# INTG-9 · LinkedIn Sales Navigator
# ---------------------------------------------------------------------------

def map_linkedin_contact(raw: dict) -> dict:
    """Map LinkedIn profile data to CRM Contact format."""
    return {
        "firstName": raw.get("first_name", ""),
        "lastName": raw.get("last_name", ""),
        "email": raw.get("email"),
        "jobTitle": raw.get("title"),
        "company": raw.get("company"),
        "linkedinId": raw.get("linkedin_id"),
        "source": "LINKEDIN",
    }


async def import_linkedin_contacts(db: Prisma, linkedin_ids: list[str]) -> list[dict]:
    conn = await repo.get_connection(db, "LINKEDIN")
    token = get_plain_token(conn)

    # Mock: return dummy profiles for each ID
    results = []
    for lid in linkedin_ids:
        raw = {"linkedin_id": lid, "first_name": "John", "last_name": "Doe",
               "email": f"{lid}@example.com", "title": "Manager", "company": "Acme"}
        results.append(map_linkedin_contact(raw))
    logger.info("LinkedIn import: %d contacts", len(results))
    return results


# ---------------------------------------------------------------------------
# INTG-10 · Twilio / MSG91 SMS & Telephony
# ---------------------------------------------------------------------------

def build_sms_payload(provider: str, to: str, body: str) -> dict:
    """Build provider-specific SMS send payload."""
    if provider == "TWILIO":
        return {"To": to, "Body": body, "From": "+1234567890"}
    # MSG91
    return {"mobiles": to, "message": body, "authkey": "__token__", "route": "4"}


async def send_sms(db: Prisma, provider: str, to: str, body: str, contact_id: Optional[str]) -> dict:
    conn = await repo.get_connection(db, provider)
    token = get_plain_token(conn)
    payload = build_sms_payload(provider, to, body)

    async def _send():
        logger.info("SMS SEND mock — provider=%s to=%s", provider, to)
        return {"messageId": "MSG-001", "status": "queued", "payload": payload}

    return await with_retry(_send)


async def log_call(db: Prisma, provider: str, from_number: str, to_number: str,
                   duration_seconds: int, contact_id: Optional[str],
                   recording_url: Optional[str]) -> dict:
    logger.info("CALL LOG — provider=%s from=%s to=%s dur=%ds", provider, from_number, to_number, duration_seconds)
    return {
        "provider": provider,
        "from": from_number,
        "to": to_number,
        "durationSeconds": duration_seconds,
        "contactId": contact_id,
        "recordingUrl": recording_url,
        "loggedAt": datetime.now(timezone.utc).isoformat(),
    }
