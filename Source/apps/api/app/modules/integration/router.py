"""Integration router — /api/v1/integrations/* endpoints."""
from __future__ import annotations
from typing import Optional
from fastapi import APIRouter, Depends, Request
from prisma.models import User

from app.db.client import get_db
from app.modules.auth.dependencies import require_auth, require_role

from . import service
from .schemas import (
    ConnectRequest, DisconnectRequest, WebhookIngestRequest,
    EmailSendRequest, SlackNotifyRequest,
    JiraIssueCreate, JiraIssueUpdate,
    AccountingInvoiceSync, AccountingStatusCallback,
    ESignEnvelopeCreate, ESignStatusCallback,
    MarketingCampaignSend, MarketingMetricIngest,
    CalendarEventSync,
    LinkedInImportRequest,
    SmsSendRequest, CallLogRequest,
)

router = APIRouter(prefix="/api/v1/integrations", tags=["integrations"])


def _ok(data=None, meta=None):
    return {"data": data, "error": None, "meta": meta}


# ── INTG-1 · Connector framework ────────────────────────────────────────────

@router.get("")
async def list_connections(current_user: User = Depends(require_auth)):
    db = get_db()
    return _ok(await service.list_connections(db))


@router.get("/{provider}/status")
async def connection_status(provider: str, current_user: User = Depends(require_auth)):
    db = get_db()
    return _ok(await service.get_connection_status(db, provider.upper()))


@router.post("/connect", status_code=201)
async def connect(body: ConnectRequest, current_user: User = Depends(require_role("ADMIN", "SALES_MANAGER"))):
    db = get_db()
    result = await service.connect(
        db, body.provider, body.access_token, body.refresh_token,
        body.token_expires_at, body.config, str(current_user.id)
    )
    return _ok(result)


@router.post("/disconnect")
async def disconnect(body: DisconnectRequest, current_user: User = Depends(require_role("ADMIN", "SALES_MANAGER"))):
    db = get_db()
    await service.disconnect(db, body.provider.upper(), str(current_user.id))
    return _ok({"message": "Disconnected"})


@router.post("/webhooks/ingest")
async def ingest_webhook(body: WebhookIngestRequest, request: Request):
    """Public endpoint — receives webhooks from external providers."""
    db = get_db()
    sig = request.headers.get("X-Hub-Signature-256") or body.signature
    result = await service.ingest_webhook(db, body.provider, body.event_type, body.payload, sig, None)
    return _ok(result)


# ── INTG-2 · Email sync ─────────────────────────────────────────────────────

@router.post("/email/send")
async def email_send(body: EmailSendRequest, current_user: User = Depends(require_auth)):
    db = get_db()
    result = await service.email_send(db, body.provider, body.to, body.subject, body.body,
                                       body.contact_id, str(current_user.id))
    return _ok(result)


@router.post("/email/token-refresh")
async def email_token_refresh(provider: str, current_user: User = Depends(require_role("ADMIN"))):
    db = get_db()
    new_token = await service.refresh_email_token(db, provider.upper())
    return _ok({"provider": provider, "refreshed": True, "preview": new_token[:8]})


# ── INTG-3 · Slack / Teams ──────────────────────────────────────────────────

@router.post("/slack/notify")
async def slack_notify(body: SlackNotifyRequest, current_user: User = Depends(require_auth)):
    db = get_db()
    provider = "SLACK"
    result = await service.post_to_slack(db, provider, body.channel, body.text)
    return _ok(result)


# ── INTG-4 · Jira ───────────────────────────────────────────────────────────

@router.post("/jira/issues", status_code=201)
async def jira_create_issue(body: JiraIssueCreate, current_user: User = Depends(require_auth)):
    db = get_db()
    result = await service.create_jira_issue(db, "JIRA", body.model_dump())
    return _ok(result)


@router.post("/jira/webhook")
async def jira_webhook(body: WebhookIngestRequest):
    db = get_db()
    result = await service.handle_jira_webhook(db, "JIRA", body.event_type, body.payload)
    return _ok(result)


# ── INTG-5 · Accounting ─────────────────────────────────────────────────────

@router.post("/accounting/sync-invoice", status_code=201)
async def accounting_sync_invoice(body: AccountingInvoiceSync, current_user: User = Depends(require_auth)):
    db = get_db()
    result = await service.sync_invoice_to_accounting(db, body.provider, body.model_dump())
    return _ok(result)


@router.post("/accounting/callback")
async def accounting_callback(body: AccountingStatusCallback):
    db = get_db()
    result = await service.apply_accounting_status_callback(db, body.provider, body.external_invoice_id, body.status)
    return _ok(result)


# ── INTG-6 · eSignature ─────────────────────────────────────────────────────

@router.post("/esign/envelopes", status_code=201)
async def esign_create_envelope(body: ESignEnvelopeCreate, current_user: User = Depends(require_auth)):
    db = get_db()
    result = await service.create_esign_envelope(
        db, body.provider, body.contract_id, body.signer_email, body.signer_name, body.document_url
    )
    return _ok(result)


@router.post("/esign/callback")
async def esign_callback(body: ESignStatusCallback):
    db = get_db()
    result = await service.handle_esign_callback(db, body.provider, body.envelope_id, body.status)
    return _ok(result)


# ── INTG-7 · Email marketing ─────────────────────────────────────────────────

@router.post("/marketing/send-campaign", status_code=201)
async def marketing_send(body: MarketingCampaignSend, current_user: User = Depends(require_auth)):
    db = get_db()
    result = await service.send_marketing_campaign(db, body.provider, body.campaign_id,
                                                    body.list_id, body.subject, body.body_html)
    return _ok(result)


@router.post("/marketing/metrics")
async def marketing_metrics(body: MarketingMetricIngest):
    db = get_db()
    result = await service.ingest_marketing_metrics(db, body.provider, body.campaign_id,
                                                     body.metric_key, body.value)
    return _ok(result)


# ── INTG-8 · Calendar ────────────────────────────────────────────────────────

@router.post("/calendar/sync", status_code=201)
async def calendar_sync(body: CalendarEventSync, current_user: User = Depends(require_auth)):
    db = get_db()
    result = await service.sync_calendar_event(db, body.provider, body.model_dump(mode="json"))
    return _ok(result)


# ── INTG-9 · LinkedIn ────────────────────────────────────────────────────────

@router.post("/linkedin/import")
async def linkedin_import(body: LinkedInImportRequest, current_user: User = Depends(require_auth)):
    db = get_db()
    result = await service.import_linkedin_contacts(db, body.linkedin_ids)
    return _ok(result)


# ── INTG-10 · SMS & Telephony ────────────────────────────────────────────────

@router.post("/sms/send", status_code=201)
async def sms_send(body: SmsSendRequest, current_user: User = Depends(require_auth)):
    db = get_db()
    result = await service.send_sms(db, body.provider, body.to, body.body, body.crm_contact_id)
    return _ok(result)


@router.post("/telephony/log-call", status_code=201)
async def log_call(body: CallLogRequest, current_user: User = Depends(require_auth)):
    db = get_db()
    result = await service.log_call(db, body.provider, body.from_number, body.to_number,
                                     body.duration_seconds, body.crm_contact_id, body.recording_url)
    return _ok(result)
