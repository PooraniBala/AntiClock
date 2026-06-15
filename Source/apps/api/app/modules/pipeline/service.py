"""Pipeline service layer (PIPE-3 through PIPE-9)."""
from __future__ import annotations
import logging
import uuid
from datetime import datetime, timezone
from decimal import Decimal
from typing import Any, Dict, List, Optional

from prisma import Prisma

from app.core.errors import NotFoundError, DomainError
from . import repository as repo
from .schemas import (
    ColorMeta,
    ForecastPeriod,
    ForecastResponse,
    APPROVAL_THRESHOLD,
)

logger = logging.getLogger(__name__)

# ─── Helpers ─────────────────────────────────────────────────────────────────

async def _safe_audit(
    db: Prisma,
    actor_id: Optional[str],
    action: str,
    entity_type: str,
    entity_id: Optional[str] = None,
    changes: Optional[dict] = None,
    ip_address: Optional[str] = None,
) -> None:
    try:
        await repo.write_audit_log(
            db,
            actor_id=actor_id,
            action=action,
            entity_type=entity_type,
            entity_id=entity_id,
            old_value=changes.get("before") if changes else None,
            new_value=changes.get("after") if changes else None,
            ip_address=ip_address,
        )
    except Exception as exc:
        logger.warning("Audit log failed: %s", exc)


def _compute_color_meta(opp: Any) -> ColorMeta:
    """Derive color-coding metadata for deal cards (PIPE-4)."""
    value = Decimal(str(opp.value or 0))
    if value < Decimal("100000"):
        value_bucket = "low"
    elif value < Decimal("1000000"):
        value_bucket = "medium"
    else:
        value_bucket = "high"

    now = datetime.now(timezone.utc)
    age_days = (now - opp.createdAt.replace(tzinfo=timezone.utc)).days if opp.createdAt else 0
    if age_days < 14:
        age_bucket = "fresh"
    elif age_days < 60:
        age_bucket = "aging"
    else:
        age_bucket = "stale"

    prob = Decimal(str(opp.probability or 0))
    if prob >= 70:
        priority_color = "green"
    elif prob >= 40:
        priority_color = "yellow"
    elif prob >= 20:
        priority_color = "orange"
    else:
        priority_color = "red"

    return ColorMeta(
        value_bucket=value_bucket,
        age_bucket=age_bucket,
        priority_color=priority_color,
    )


def _quote_total(line_items: List[Any]) -> Dict[str, Decimal]:
    """Calculate subtotal, GST, and total for a list of line items."""
    subtotal = Decimal("0")
    gst_amount = Decimal("0")
    for item in line_items:
        qty = Decimal(str(item.get("quantity", 1)))
        price = Decimal(str(item.get("unit_price", 0)))
        discount_pct = Decimal(str(item.get("discount", 0)))
        gst_rate = Decimal(str(item.get("gst_rate", 18)))
        line_net = qty * price * (1 - discount_pct / 100)
        line_gst = line_net * gst_rate / 100
        subtotal += line_net
        gst_amount += line_gst
    return {
        "subtotal": subtotal.quantize(Decimal("0.01")),
        "gst_amount": gst_amount.quantize(Decimal("0.01")),
        "total": (subtotal + gst_amount).quantize(Decimal("0.01")),
    }


# ─── Pipeline CRUD (PIPE-5) ──────────────────────────────────────────────────

async def list_pipelines(db: Prisma) -> List[Any]:
    return await repo.list_pipelines(db)


async def get_pipeline(db: Prisma, pipeline_id: str) -> Any:
    pl = await repo.get_pipeline(db, pipeline_id)
    if not pl:
        raise NotFoundError(f"Pipeline {pipeline_id} not found")
    return pl


async def create_pipeline(
    db: Prisma,
    name: str,
    description: Optional[str],
    is_default: bool,
    is_active: bool,
    stages: Optional[List[Dict]] = None,
    actor_id: Optional[str] = None,
) -> Any:
    pl = await repo.create_pipeline(db, {
        "name": name,
        "description": description,
        "isDefault": is_default,
        "isActive": is_active,
    })
    if stages:
        for s in stages:
            await repo.create_stage(db, pl.id, {
                "name": s["name"],
                "order": s["order"],
                "probability": s.get("probability", 0),
                "color": s.get("color"),
                "isActive": s.get("is_active", True),
            })
    await _safe_audit(db, actor_id, "CREATE", "Pipeline", pl.id, {"after": {"name": name}})
    return await repo.get_pipeline(db, pl.id)


async def update_pipeline(
    db: Prisma,
    pipeline_id: str,
    data: Dict[str, Any],
    actor_id: Optional[str] = None,
) -> Any:
    pl = await repo.get_pipeline(db, pipeline_id)
    if not pl:
        raise NotFoundError(f"Pipeline {pipeline_id} not found")
    await repo.update_pipeline(db, pipeline_id, data)
    await _safe_audit(db, actor_id, "UPDATE", "Pipeline", pipeline_id, {"after": data})
    return await repo.get_pipeline(db, pipeline_id)


async def delete_pipeline(db: Prisma, pipeline_id: str, actor_id: Optional[str] = None) -> None:
    pl = await repo.get_pipeline(db, pipeline_id)
    if not pl:
        raise NotFoundError(f"Pipeline {pipeline_id} not found")
    await repo.soft_delete_pipeline(db, pipeline_id)
    await _safe_audit(db, actor_id, "DELETE", "Pipeline", pipeline_id)


# ─── Stage CRUD (PIPE-5) ─────────────────────────────────────────────────────

async def list_stages(db: Prisma, pipeline_id: str) -> List[Any]:
    return await repo.list_stages(db, pipeline_id)


async def create_stage(
    db: Prisma,
    pipeline_id: str,
    data: Dict[str, Any],
    actor_id: Optional[str] = None,
) -> Any:
    stage = await repo.create_stage(db, pipeline_id, data)
    await _safe_audit(db, actor_id, "CREATE", "Stage", stage.id, {"after": data})
    return stage


async def update_stage(
    db: Prisma,
    stage_id: str,
    data: Dict[str, Any],
    actor_id: Optional[str] = None,
) -> Any:
    stage = await repo.get_stage(db, stage_id)
    if not stage:
        raise NotFoundError(f"Stage {stage_id} not found")
    updated = await repo.update_stage(db, stage_id, data)
    await _safe_audit(db, actor_id, "UPDATE", "Stage", stage_id, {"after": data})
    return updated


async def delete_stage(
    db: Prisma,
    stage_id: str,
    actor_id: Optional[str] = None,
) -> None:
    stage = await repo.get_stage(db, stage_id)
    if not stage:
        raise NotFoundError(f"Stage {stage_id} not found")
    await repo.delete_stage(db, stage_id)
    await _safe_audit(db, actor_id, "DELETE", "Stage", stage_id)


# ─── Opportunity CRUD (PIPE-3) ───────────────────────────────────────────────

async def list_opportunities(
    db: Prisma,
    pipeline_id: Optional[str] = None,
    stage_id: Optional[str] = None,
    status: Optional[str] = None,
    account_id: Optional[str] = None,
    skip: int = 0,
    take: int = 50,
) -> Dict[str, Any]:
    items, total = await repo.list_opportunities(
        db, pipeline_id, stage_id, status, account_id, skip, take
    )
    enriched = []
    for opp in items:
        color_meta = _compute_color_meta(opp)
        opp_dict = opp.__dict__.copy()
        opp_dict["color_meta"] = color_meta
        enriched.append(opp_dict)
    return {"items": enriched, "total": total, "skip": skip, "take": take}


async def get_opportunity(db: Prisma, opp_id: str) -> Any:
    opp = await repo.get_opportunity(db, opp_id)
    if not opp:
        raise NotFoundError(f"Opportunity {opp_id} not found")
    return opp


async def create_opportunity(
    db: Prisma,
    data: Dict[str, Any],
    actor_id: Optional[str] = None,
    ip_address: Optional[str] = None,
) -> Any:
    opp = await repo.create_opportunity(db, data)
    # Record initial stage history
    if data.get("stageId"):
        await repo.append_stage_history(db, opp.id, data["stageId"], None)
    await _safe_audit(
        db, actor_id, "CREATE", "Opportunity", opp.id,
        {"after": {"title": data.get("title")}}, ip_address
    )
    return await repo.get_opportunity(db, opp.id)


async def update_opportunity(
    db: Prisma,
    opp_id: str,
    data: Dict[str, Any],
    actor_id: Optional[str] = None,
    ip_address: Optional[str] = None,
) -> Any:
    opp = await repo.get_opportunity(db, opp_id)
    if not opp:
        raise NotFoundError(f"Opportunity {opp_id} not found")
    await repo.update_opportunity(db, opp_id, data)
    await _safe_audit(db, actor_id, "UPDATE", "Opportunity", opp_id, {"after": data}, ip_address)
    return await repo.get_opportunity(db, opp_id)


async def delete_opportunity(
    db: Prisma,
    opp_id: str,
    actor_id: Optional[str] = None,
) -> None:
    opp = await repo.get_opportunity(db, opp_id)
    if not opp:
        raise NotFoundError(f"Opportunity {opp_id} not found")
    await repo.soft_delete_opportunity(db, opp_id)
    await _safe_audit(db, actor_id, "DELETE", "Opportunity", opp_id)


# ─── Stage Move (PIPE-6) ─────────────────────────────────────────────────────

async def move_stage(
    db: Prisma,
    opp_id: str,
    new_stage_id: str,
    actor_id: Optional[str] = None,
) -> Any:
    opp = await repo.get_opportunity(db, opp_id)
    if not opp:
        raise NotFoundError(f"Opportunity {opp_id} not found")
    stage = await repo.get_stage(db, new_stage_id)
    if not stage:
        raise NotFoundError(f"Stage {new_stage_id} not found")

    old_stage_id = opp.stageId
    # Update probability from stage
    new_prob = stage.probability
    await repo.update_opportunity(db, opp_id, {
        "stageId": new_stage_id,
        "probability": new_prob,
    })
    await repo.append_stage_history(db, opp_id, new_stage_id, old_stage_id)
    await _safe_audit(
        db, actor_id, "UPDATE", "Opportunity", opp_id,
        {"before": {"stageId": old_stage_id}, "after": {"stageId": new_stage_id}},
    )
    return await repo.get_opportunity(db, opp_id)


# ─── Forecast (PIPE-7) ───────────────────────────────────────────────────────

async def get_forecast(
    db: Prisma,
    group_by: str = "month",
    pipeline_id: Optional[str] = None,
) -> ForecastResponse:
    """Weighted Σ(value × probability) grouped by close_date month or quarter."""
    opps = await repo.get_open_opportunities_for_forecast(db, pipeline_id)

    buckets: Dict[str, Dict[str, Any]] = {}
    total_weighted = Decimal("0")

    for opp in opps:
        if not opp.closeDate:
            continue
        close = opp.closeDate
        if hasattr(close, "replace"):
            close = close.replace(tzinfo=timezone.utc) if close.tzinfo is None else close
        if group_by == "quarter":
            q = (close.month - 1) // 3 + 1
            key = f"{close.year}-Q{q}"
        else:
            key = f"{close.year}-{close.month:02d}"

        value = Decimal(str(opp.value or 0))
        prob = Decimal(str(opp.probability or 0)) / 100
        weighted = value * prob

        if key not in buckets:
            buckets[key] = {"weighted": Decimal("0"), "count": 0}
        buckets[key]["weighted"] += weighted
        buckets[key]["count"] += 1
        total_weighted += weighted

    periods = [
        ForecastPeriod(
            period=k,
            weighted_value=v["weighted"].quantize(Decimal("0.01")),
            deal_count=v["count"],
        )
        for k, v in sorted(buckets.items())
    ]

    return ForecastResponse(
        periods=periods,
        total_weighted=total_weighted.quantize(Decimal("0.01")),
    )


# ─── Product CRUD ────────────────────────────────────────────────────────────

async def list_products(db: Prisma, is_active: Optional[bool] = True) -> List[Any]:
    return await repo.list_products(db, is_active)


async def get_product(db: Prisma, product_id: str) -> Any:
    p = await repo.get_product(db, product_id)
    if not p:
        raise NotFoundError(f"Product {product_id} not found")
    return p


async def create_product(
    db: Prisma,
    data: Dict[str, Any],
    actor_id: Optional[str] = None,
) -> Any:
    p = await repo.create_product(db, data)
    await _safe_audit(db, actor_id, "CREATE", "Product", p.id, {"after": data})
    return p


async def update_product(
    db: Prisma,
    product_id: str,
    data: Dict[str, Any],
    actor_id: Optional[str] = None,
) -> Any:
    p = await repo.get_product(db, product_id)
    if not p:
        raise NotFoundError(f"Product {product_id} not found")
    updated = await repo.update_product(db, product_id, data)
    await _safe_audit(db, actor_id, "UPDATE", "Product", product_id, {"after": data})
    return updated


# ─── Proposal & Quote (PIPE-8, PIPE-9) ──────────────────────────────────────

async def list_proposals(db: Prisma, opp_id: str) -> List[Any]:
    return await repo.list_proposals(db, opp_id)


async def get_proposal(db: Prisma, proposal_id: str) -> Any:
    p = await repo.get_proposal(db, proposal_id)
    if not p:
        raise NotFoundError(f"Proposal {proposal_id} not found")
    return p


async def create_proposal(
    db: Prisma,
    opp_id: str,
    title: str,
    content: Optional[dict],
    expires_at: Optional[datetime],
    actor_id: Optional[str] = None,
) -> Any:
    version = await repo.get_next_proposal_version(db, opp_id)
    proposal = await repo.create_proposal(db, {
        "opportunityId": opp_id,
        "title": title,
        "version": version,
        "content": content,
        "status": "DRAFT",
        "expiresAt": expires_at,
    })
    await _safe_audit(db, actor_id, "CREATE", "Proposal", proposal.id, {"after": {"title": title}})
    return await repo.get_proposal(db, proposal.id)


async def update_proposal(
    db: Prisma,
    proposal_id: str,
    data: Dict[str, Any],
    actor_id: Optional[str] = None,
) -> Any:
    p = await repo.get_proposal(db, proposal_id)
    if not p:
        raise NotFoundError(f"Proposal {proposal_id} not found")
    updated = await repo.update_proposal(db, proposal_id, data)
    await _safe_audit(db, actor_id, "UPDATE", "Proposal", proposal_id, {"after": data})
    return await repo.get_proposal(db, proposal_id)


async def submit_proposal_for_approval(
    db: Prisma,
    proposal_id: str,
    actor_id: Optional[str] = None,
) -> Any:
    """Submit for approval — required if total quote > APPROVAL_THRESHOLD (PIPE-8)."""
    proposal = await repo.get_proposal(db, proposal_id)
    if not proposal:
        raise NotFoundError(f"Proposal {proposal_id} not found")
    if proposal.status not in ("DRAFT",):
        raise DomainError(f"Cannot submit proposal in status '{proposal.status}'")

    # Compute total from linked quotes
    total = Decimal("0")
    if proposal.quotes:
        for q in proposal.quotes:
            total += Decimal(str(q.total or 0))

    if total > APPROVAL_THRESHOLD:
        new_status = "PENDING_APPROVAL"
    else:
        new_status = "APPROVED"

    updated = await repo.update_proposal(db, proposal_id, {"status": new_status})
    await _safe_audit(
        db, actor_id, "UPDATE", "Proposal", proposal_id,
        {"before": {"status": "DRAFT"}, "after": {"status": new_status}},
    )
    return await repo.get_proposal(db, proposal_id)


async def send_proposal(
    db: Prisma,
    proposal_id: str,
    actor_id: Optional[str] = None,
) -> Any:
    """Mark proposal as SENT and record sentAt (PIPE-9)."""
    proposal = await repo.get_proposal(db, proposal_id)
    if not proposal:
        raise NotFoundError(f"Proposal {proposal_id} not found")
    if proposal.status not in ("APPROVED", "DRAFT"):
        raise DomainError(f"Cannot send proposal in status '{proposal.status}'")

    now = datetime.now(timezone.utc)
    updated = await repo.update_proposal(db, proposal_id, {
        "status": "SENT",
        "sentAt": now,
    })
    await _safe_audit(db, actor_id, "UPDATE", "Proposal", proposal_id, {"after": {"status": "SENT"}})
    return await repo.get_proposal(db, proposal_id)


async def create_quote(
    db: Prisma,
    opp_id: str,
    proposal_id: Optional[str],
    valid_until: Optional[datetime],
    notes: Optional[str],
    currency: str,
    line_items: List[Dict[str, Any]],
    actor_id: Optional[str] = None,
) -> Any:
    totals = _quote_total(line_items)
    quote_number = f"QT-{uuid.uuid4().hex[:8].upper()}"

    quote_data: Dict[str, Any] = {
        "quoteNumber": quote_number,
        "opportunityId": opp_id,
        "proposalId": proposal_id,
        "validUntil": valid_until,
        "notes": notes,
        "currency": currency,
        "subtotal": totals["subtotal"],
        "gstAmount": totals["gst_amount"],
        "total": totals["total"],
        "status": "DRAFT",
        "lineItems": {
            "create": [
                {
                    "description": li["description"],
                    "quantity": Decimal(str(li.get("quantity", 1))),
                    "unitPrice": Decimal(str(li["unit_price"])),
                    "discount": Decimal(str(li.get("discount", 0))),
                    "gstRate": Decimal(str(li.get("gst_rate", 18))),
                    "totalPrice": (
                        Decimal(str(li.get("quantity", 1))) *
                        Decimal(str(li["unit_price"])) *
                        (1 - Decimal(str(li.get("discount", 0))) / 100) *
                        (1 + Decimal(str(li.get("gst_rate", 18))) / 100)
                    ).quantize(Decimal("0.01")),
                    "productId": li.get("product_id"),
                }
                for li in line_items
            ]
        },
    }

    quote = await repo.create_quote(db, quote_data)
    await _safe_audit(db, actor_id, "CREATE", "Quote", quote.id, {"after": {"quoteNumber": quote_number}})
    return await repo.get_quote(db, quote.id)
