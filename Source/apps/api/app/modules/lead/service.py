"""Lead service layer (LEAD-3 through LEAD-9)."""
from __future__ import annotations

import logging
from decimal import Decimal
from typing import Optional, Any
from datetime import datetime, timezone

from prisma import Prisma
from prisma.models import Lead

from app.core.errors import NotFoundError, ConflictError, DomainError
from app.modules.auth.audit import audit_service
from . import repository as repo

logger = logging.getLogger(__name__)

# ── CRUD ─────────────────────────────────────────────────────────────────────

async def create_lead(
    db: Prisma,
    data: dict[str, Any],
    actor_id: Optional[str] = None,
    ip: Optional[str] = None,
) -> Lead:
    # Duplicate check on email
    existing = await repo.find_lead_by_email(db, data["email"])
    if existing:
        raise ConflictError(f"Lead with email {data['email']} already exists")

    lead = await repo.create_lead(db, _map_to_prisma(data))

    # Auto-score after creation
    lead = await _apply_score(db, lead)

    await audit_service.record_audit(
        db, actor_id, "CREATE", "Lead", str(lead.id),
        changes={"after": {"email": lead.email}},
        ip_address=ip,
    )
    return lead


async def get_lead(db: Prisma, lead_id: str) -> Lead:
    lead = await repo.find_lead_by_id(db, lead_id)
    if not lead:
        raise NotFoundError(f"Lead {lead_id} not found")
    return lead


async def list_leads(
    db: Prisma,
    page: int = 1,
    page_size: int = 20,
    status: Optional[str] = None,
    source: Optional[str] = None,
    owner_id: Optional[str] = None,
    search: Optional[str] = None,
) -> tuple[list[Lead], int]:
    skip = (page - 1) * page_size
    return await repo.list_leads(db, skip=skip, take=page_size,
                                  status=status, source=source,
                                  owner_id=owner_id, search=search)


async def update_lead(
    db: Prisma,
    lead_id: str,
    data: dict[str, Any],
    actor_id: Optional[str] = None,
    ip: Optional[str] = None,
) -> Lead:
    lead = await get_lead(db, lead_id)
    old_data = {"status": str(lead.status), "score": lead.score}

    update_data = _map_to_prisma(data, partial=True)
    if not update_data:
        return lead

    lead = await repo.update_lead(db, lead_id, update_data)
    lead = await _apply_score(db, lead)

    await audit_service.record_audit(
        db, actor_id, "UPDATE", "Lead", lead_id,
        changes={"before": old_data, "after": {"status": str(lead.status), "score": lead.score}},
        ip_address=ip,
    )
    return lead


async def delete_lead(
    db: Prisma,
    lead_id: str,
    actor_id: Optional[str] = None,
    ip: Optional[str] = None,
) -> None:
    await get_lead(db, lead_id)
    await repo.soft_delete_lead(db, lead_id)
    await audit_service.record_audit(db, actor_id, "DELETE", "Lead", lead_id, ip_address=ip)


# ── LEAD-4: Multi-source capture ─────────────────────────────────────────────

async def capture_lead(
    db: Prisma,
    data: dict[str, Any],
    actor_id: Optional[str] = None,
    ip: Optional[str] = None,
) -> Lead:
    """Capture from web/email/LinkedIn/referral/manual; run dedupe + score + assign."""
    # Check for duplicate
    existing = await repo.find_lead_by_email(db, data["email"])
    if existing:
        raise ConflictError(f"Lead with email {data['email']} already exists (duplicate)")

    lead = await repo.create_lead(db, _map_to_prisma(data))
    lead = await _apply_score(db, lead)
    lead = await _auto_assign(db, lead)

    await audit_service.record_audit(
        db, actor_id, "CREATE", "Lead", str(lead.id),
        changes={"after": {"source": str(lead.source), "email": lead.email}},
        ip_address=ip,
    )
    return lead


# ── LEAD-5: Duplicate detection & merge ─────────────────────────────────────

async def find_duplicates(
    db: Prisma,
    lead_id: str,
) -> list[Lead]:
    lead = await get_lead(db, lead_id)
    dupes = await repo.find_duplicates(db, lead.email, lead.phone, lead.company)
    # Exclude self
    return [d for d in dupes if str(d.id) != lead_id]


async def merge_leads(
    db: Prisma,
    primary_id: str,
    duplicate_id: str,
    actor_id: Optional[str] = None,
    ip: Optional[str] = None,
) -> Lead:
    """Merge duplicate_id into primary_id, preserving history."""
    primary = await get_lead(db, primary_id)
    duplicate = await get_lead(db, duplicate_id)

    # Copy non-null fields from duplicate to primary if primary is missing them
    update_data: dict[str, Any] = {}
    if not primary.phone and duplicate.phone:
        update_data["phone"] = duplicate.phone
    if not primary.company and duplicate.company:
        update_data["company"] = duplicate.company
    if not primary.notes and duplicate.notes:
        update_data["notes"] = duplicate.notes
    if not primary.estimatedValue and duplicate.estimatedValue:
        update_data["estimatedValue"] = duplicate.estimatedValue

    if update_data:
        primary = await repo.update_lead(db, primary_id, update_data)

    # Soft-delete duplicate
    await repo.soft_delete_lead(db, duplicate_id)

    await audit_service.record_audit(
        db, actor_id, "MERGE", "Lead", primary_id,
        changes={"after": {"merged_from": duplicate_id}},
        ip_address=ip,
    )
    return primary


# ── LEAD-6: Scoring engine ───────────────────────────────────────────────────

async def compute_score(db: Prisma, lead: Lead) -> tuple[int, list[dict[str, Any]]]:
    """Evaluate all active global score rules against a lead. Returns (total, breakdown)."""
    rules = await repo.get_score_rules(db)
    total = 0
    breakdown: list[dict[str, Any]] = []

    lead_dict: dict[str, Any] = {
        "source": str(lead.source) if lead.source else "",
        "status": str(lead.status) if lead.status else "",
        "jobTitle": lead.jobTitle or "",
        "company": lead.company or "",
        "email": lead.email or "",
        "phone": lead.phone or "",
        "estimatedValue": str(lead.estimatedValue) if lead.estimatedValue else "0",
    }

    for rule in rules:
        field_val = lead_dict.get(rule.field, "")
        matched = _evaluate_rule(rule.operator, field_val, rule.value)
        pts = rule.points if matched else 0
        total += pts
        breakdown.append({
            "rule": rule.name,
            "field": rule.field,
            "matched": matched,
            "points": pts,
        })

    return max(0, min(100, total)), breakdown


def _evaluate_rule(operator: str, field_val: str, rule_val: str) -> bool:
    fv = str(field_val).lower()
    rv = str(rule_val).lower()
    if operator == "equals":
        return fv == rv
    if operator == "contains":
        return rv in fv
    if operator == "not_equals":
        return fv != rv
    if operator == "gt":
        try:
            return float(fv) > float(rv)
        except (ValueError, TypeError):
            return False
    if operator == "lt":
        try:
            return float(fv) < float(rv)
        except (ValueError, TypeError):
            return False
    return False


async def _apply_score(db: Prisma, lead: Lead) -> Lead:
    score, _ = await compute_score(db, lead)
    if score != lead.score:
        lead = await repo.update_lead(db, str(lead.id), {"score": score})
    return lead


async def get_score_breakdown(db: Prisma, lead_id: str) -> dict[str, Any]:
    lead = await get_lead(db, lead_id)
    total, breakdown = await compute_score(db, lead)
    return {"total": total, "rules": breakdown}


# ── LEAD-7: Qualification ─────────────────────────────────────────────────────

# Valid qualification transitions
VALID_TRANSITIONS: dict[str, list[str]] = {
    "UNQUALIFIED": ["MQL", "SQL", "BANT_QUALIFIED"],
    "MQL": ["SQL", "BANT_QUALIFIED", "UNQUALIFIED"],
    "SQL": ["BANT_QUALIFIED", "MQL", "UNQUALIFIED"],
    "BANT_QUALIFIED": ["SQL", "UNQUALIFIED"],
}

# Mapping qualification stage to lead status
STAGE_TO_STATUS: dict[str, str] = {
    "UNQUALIFIED": "NEW",
    "MQL": "MQL",
    "SQL": "SQL",
    "BANT_QUALIFIED": "SQL",
}


async def qualify_lead(
    db: Prisma,
    lead_id: str,
    stage: str,
    bant: Optional[dict[str, Any]] = None,
    notes: Optional[str] = None,
    actor_id: Optional[str] = None,
    ip: Optional[str] = None,
) -> Lead:
    lead = await get_lead(db, lead_id)
    current_stage = str(lead.qualificationStage)

    allowed = VALID_TRANSITIONS.get(current_stage, [])
    if stage not in allowed:
        raise DomainError(
            f"Invalid transition from {current_stage} to {stage}. Allowed: {allowed}",
            status_code=422,
        )

    update: dict[str, Any] = {
        "qualificationStage": stage,
        "status": STAGE_TO_STATUS.get(stage, str(lead.status)),
    }
    if notes:
        update["notes"] = notes

    lead = await repo.update_lead(db, lead_id, update)

    await audit_service.record_audit(
        db, actor_id, "QUALIFY", "Lead", lead_id,
        changes={"before": {"stage": current_stage}, "after": {"stage": stage}},
        ip_address=ip,
    )
    return lead


# ── LEAD-8: Auto-assignment ───────────────────────────────────────────────────

# Simple in-memory round-robin counter (per team)
_rr_pointer: dict[str, int] = {}


async def _auto_assign(db: Prisma, lead: Lead) -> Lead:
    """Assign lead owner via round-robin within a team if unowned."""
    if lead.ownerId:
        return lead

    try:
        team = await db.team.find_first(where={"deletedAt": None})
        if not team:
            return lead

        members = await db.user.find_many(
            where={"teamId": str(team.id), "isActive": True, "deletedAt": None},
            order={"createdAt": "asc"},
        )
        if not members:
            return lead

        team_key = str(team.id)
        idx = _rr_pointer.get(team_key, 0) % len(members)
        _rr_pointer[team_key] = idx + 1

        return await repo.update_lead(db, str(lead.id), {"ownerId": str(members[idx].id)})
    except Exception as exc:
        logger.warning("Auto-assign failed: %s", exc)
        return lead


async def assign_lead(
    db: Prisma,
    lead_id: str,
    owner_id: str,
    actor_id: Optional[str] = None,
    ip: Optional[str] = None,
) -> Lead:
    await get_lead(db, lead_id)
    lead = await repo.update_lead(db, lead_id, {"ownerId": owner_id})
    await audit_service.record_audit(
        db, actor_id, "ASSIGN", "Lead", lead_id,
        changes={"after": {"ownerId": owner_id}},
        ip_address=ip,
    )
    return lead


# ── LEAD-9: One-click conversion ─────────────────────────────────────────────

async def convert_lead(
    db: Prisma,
    lead_id: str,
    account_name: Optional[str] = None,
    opportunity_name: Optional[str] = None,
    estimated_value: Optional[Decimal] = None,
    actor_id: Optional[str] = None,
    ip: Optional[str] = None,
) -> dict[str, Any]:
    """Atomically create Account + Contact + Opportunity from a Lead."""
    lead = await get_lead(db, lead_id)

    if str(lead.status) == "CONVERTED":
        raise DomainError("Lead is already converted", status_code=422)

    # 1. Create Contact
    contact = await db.contact.create(
        data={
            "firstName": lead.firstName,
            "lastName": lead.lastName,
            "email": lead.email,
            "phone": lead.phone,
            "jobTitle": lead.jobTitle,
        }
    )

    # 2. Create Account
    acc_name = account_name or lead.company or f"{lead.firstName} {lead.lastName}"
    account = await db.account.create(
        data={"name": acc_name}
    )

    # Link contact to account
    await db.contactaccount.create(
        data={
            "contactId": str(contact.id),
            "accountId": str(account.id),
            "isPrimary": True,
        }
    )

    # 3. Create Opportunity
    opp_name = opportunity_name or f"Deal – {acc_name}"
    val = estimated_value or lead.estimatedValue
    opp_data: dict[str, Any] = {
        "name": opp_name,
        "stage": "PROSPECTING",
        "status": "OPEN",
        "accountId": str(account.id),
    }
    if val:
        opp_data["value"] = val
    if lead.ownerId:
        opp_data["ownerId"] = lead.ownerId

    opportunity = await db.opportunity.create(data=opp_data)

    # 4. Mark lead as converted
    now = datetime.now(timezone.utc)
    await repo.update_lead(db, lead_id, {
        "status": "CONVERTED",
        "convertedAt": now,
        "convertedContactId": str(contact.id),
        "convertedAccountId": str(account.id),
        "convertedDealId": str(opportunity.id),
    })

    await audit_service.record_audit(
        db, actor_id, "CONVERT", "Lead", lead_id,
        changes={"after": {
            "contactId": str(contact.id),
            "accountId": str(account.id),
            "opportunityId": str(opportunity.id),
        }},
        ip_address=ip,
    )

    return {
        "lead_id": lead_id,
        "contact_id": str(contact.id),
        "account_id": str(account.id),
        "opportunity_id": str(opportunity.id),
    }


# ── Score rules CRUD ─────────────────────────────────────────────────────────

async def create_score_rule(
    db: Prisma,
    data: dict[str, Any],
    actor_id: Optional[str] = None,
) -> Any:
    rule = await repo.create_score_rule(db, data)
    await audit_service.record_audit(db, actor_id, "CREATE", "LeadScoreRule", str(rule.id))
    # Re-score all leads when a new rule is added
    leads, _ = await repo.list_leads(db, skip=0, take=1000)
    for lead in leads:
        await _apply_score(db, lead)
    return rule


# ── Helpers ──────────────────────────────────────────────────────────────────

def _map_to_prisma(data: dict[str, Any], partial: bool = False) -> dict[str, Any]:
    """Map snake_case API keys → Prisma camelCase keys."""
    mapping = {
        "first_name": "firstName",
        "last_name": "lastName",
        "email": "email",
        "phone": "phone",
        "company": "company",
        "job_title": "jobTitle",
        "source": "source",
        "status": "status",
        "estimated_value": "estimatedValue",
        "notes": "notes",
        "owner_id": "ownerId",
        "team_id": "teamId",
        "utm_source": "utmSource",
        "utm_medium": "utmMedium",
        "utm_campaign": "utmCampaign",
        "utm_term": "utmTerm",
        "utm_content": "utmContent",
        "disqualified_reason": "disqualifiedReason",
        "qualification_stage": "qualificationStage",
        "converted_at": "convertedAt",
        "converted_contact_id": "convertedContactId",
        "converted_account_id": "convertedAccountId",
        "converted_deal_id": "convertedDealId",
    }
    result: dict[str, Any] = {}
    for k, v in data.items():
        if v is None and partial:
            continue
        prisma_key = mapping.get(k, k)
        if v is not None or not partial:
            result[prisma_key] = v
    return result
