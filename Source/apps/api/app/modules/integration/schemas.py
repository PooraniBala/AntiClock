"""Pydantic schemas for Integration module."""
from __future__ import annotations
from typing import Optional, Any
from datetime import datetime
from pydantic import BaseModel, field_validator


VALID_PROVIDERS = {
    "GMAIL", "OUTLOOK", "SLACK", "TEAMS", "JIRA", "AZURE_DEVOPS",
    "ZOHO_BOOKS", "QUICKBOOKS", "DOCUSIGN", "ZOHO_SIGN",
    "MAILCHIMP", "SENDGRID", "GOOGLE_CALENDAR", "LINKEDIN", "TWILIO", "MSG91",
}


class ConnectRequest(BaseModel):
    """Used to save/update an integration connection (e.g. after OAuth)."""
    provider: str
    access_token: str
    refresh_token: Optional[str] = None
    token_expires_at: Optional[datetime] = None
    config: Optional[dict[str, Any]] = None

    @field_validator("provider")
    @classmethod
    def validate_provider(cls, v: str) -> str:
        if v.upper() not in VALID_PROVIDERS:
            raise ValueError(f"Unknown provider: {v}")
        return v.upper()


class DisconnectRequest(BaseModel):
    provider: str


class WebhookIngestRequest(BaseModel):
    provider: str
    event_type: str
    payload: dict[str, Any]
    signature: Optional[str] = None


# ── Email (INTG-2) ──────────────────────────────────────────────────────────

class EmailSendRequest(BaseModel):
    provider: str  # GMAIL | OUTLOOK
    to: list[str]
    subject: str
    body: str
    contact_id: Optional[str] = None


class EmailMessage(BaseModel):
    message_id: str
    from_address: str
    to: list[str]
    subject: str
    body_snippet: str
    received_at: datetime
    contact_id: Optional[str] = None


# ── Slack/Teams (INTG-3) ────────────────────────────────────────────────────

class SlackNotifyRequest(BaseModel):
    channel: str
    text: str
    event_type: Optional[str] = None


# ── Jira (INTG-4) ──────────────────────────────────────────────────────────

class JiraIssueCreate(BaseModel):
    project_key: str
    summary: str
    description: Optional[str] = None
    issue_type: str = "Task"
    crm_record_id: Optional[str] = None
    crm_module: Optional[str] = None


class JiraIssueUpdate(BaseModel):
    issue_key: str
    summary: Optional[str] = None
    status: Optional[str] = None


# ── Accounting (INTG-5) ─────────────────────────────────────────────────────

class AccountingInvoiceSync(BaseModel):
    invoice_id: str
    provider: str  # ZOHO_BOOKS | QUICKBOOKS
    amount: float
    currency: str = "INR"
    contact_name: str
    due_date: str


class AccountingStatusCallback(BaseModel):
    provider: str
    external_invoice_id: str
    status: str  # paid | overdue | void


# ── eSignature (INTG-6) ─────────────────────────────────────────────────────

class ESignEnvelopeCreate(BaseModel):
    provider: str  # DOCUSIGN | ZOHO_SIGN
    contract_id: str
    signer_email: str
    signer_name: str
    document_url: str


class ESignStatusCallback(BaseModel):
    provider: str
    envelope_id: str
    status: str  # completed | declined | voided


# ── Email marketing (INTG-7) ────────────────────────────────────────────────

class MarketingCampaignSend(BaseModel):
    provider: str  # MAILCHIMP | SENDGRID
    campaign_id: str
    list_id: str
    subject: str
    body_html: str


class MarketingMetricIngest(BaseModel):
    provider: str
    campaign_id: str
    metric_key: str  # open_rate | click_rate | bounce_rate
    value: float


# ── Calendar (INTG-8) ────────────────────────────────────────────────────────

class CalendarEventSync(BaseModel):
    provider: str  # GOOGLE_CALENDAR | OUTLOOK
    title: str
    start_at: datetime
    end_at: datetime
    attendees: list[str] = []
    crm_activity_id: Optional[str] = None


# ── LinkedIn (INTG-9) ────────────────────────────────────────────────────────

class LinkedInImportRequest(BaseModel):
    linkedin_ids: list[str]


class LinkedInContactData(BaseModel):
    linkedin_id: str
    first_name: str
    last_name: str
    email: Optional[str] = None
    company: Optional[str] = None
    title: Optional[str] = None


# ── SMS/Telephony (INTG-10) ─────────────────────────────────────────────────

class SmsSendRequest(BaseModel):
    provider: str  # TWILIO | MSG91
    to: str
    body: str
    crm_contact_id: Optional[str] = None


class CallLogRequest(BaseModel):
    provider: str
    from_number: str
    to_number: str
    duration_seconds: int
    crm_contact_id: Optional[str] = None
    recording_url: Optional[str] = None
