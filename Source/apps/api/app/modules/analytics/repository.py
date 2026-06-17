"""Analytics repository — raw DB queries via Prisma (ANLY-1, ANLY-3)."""
from __future__ import annotations
from typing import Any, Dict, List, Optional
from prisma import Prisma


async def get_pipeline_summary(db: Prisma) -> Dict[str, Any]:
    """Pipeline summary: total deals, total value, breakdown by stage."""
    deals = await db.opportunity.find_many(
        where={"deletedAt": None},
        include={"stage": True},
    )
    by_stage: Dict[str, Dict[str, Any]] = {}
    total_value = 0.0
    for d in deals:
        stage = d.stage.name if d.stage else "Unknown"
        total_value += float(d.value or 0)
        if stage not in by_stage:
            by_stage[stage] = {"stage": stage, "count": 0, "value": 0.0}
        by_stage[stage]["count"] += 1
        by_stage[stage]["value"] += float(d.value or 0)
    return {
        "total_deals": len(deals),
        "total_value": total_value,
        "by_stage": list(by_stage.values()),
    }


async def get_lead_funnel(db: Prisma) -> Dict[str, Any]:
    """Lead conversion funnel: counts by status."""
    leads = await db.lead.find_many(where={"deletedAt": None})
    by_status: Dict[str, int] = {}
    for lead in leads:
        status = lead.status.value if hasattr(lead.status, "value") else str(lead.status)
        by_status[status] = by_status.get(status, 0) + 1
    total = len(leads)
    converted = by_status.get("CONVERTED", 0)
    conversion_rate = round(converted / total * 100, 2) if total > 0 else 0.0
    stages = [{"status": k, "count": v} for k, v in by_status.items()]
    return {"stages": stages, "conversion_rate": conversion_rate}


async def get_revenue_forecast(db: Prisma) -> Dict[str, Any]:
    """Weighted revenue forecast grouped by close-date month."""
    deals = await db.opportunity.find_many(
        where={"deletedAt": None, "status": "OPEN"},
    )
    periods: Dict[str, float] = {}
    total_weighted = 0.0
    for d in deals:
        if d.closeDate:
            period = d.closeDate.strftime("%Y-%m")
        else:
            period = "Unknown"
        prob = float(d.probability or 0) / 100
        weighted = float(d.value or 0) * prob
        total_weighted += weighted
        periods[period] = periods.get(period, 0.0) + weighted
    return {
        "periods": [{"period": k, "weighted_value": round(v, 2)} for k, v in sorted(periods.items())],
        "total_weighted": round(total_weighted, 2),
    }


async def get_rep_performance(db: Prisma) -> Dict[str, Any]:
    """Sales rep performance: won deals, total revenue."""
    deals = await db.opportunity.find_many(
        where={"deletedAt": None},
        include={"account": True},
    )
    # Group by accountId as proxy for rep performance (no direct assignedTo on Opportunity)
    reps: Dict[str, Dict[str, Any]] = {}
    for d in deals:
        rep_id = d.accountId or "unassigned"
        rep_name = d.account.name if d.account else "Unassigned"
        if rep_id not in reps:
            reps[rep_id] = {"rep": rep_name, "total_deals": 0, "won_deals": 0, "revenue": 0.0}
        reps[rep_id]["total_deals"] += 1
        status = d.status.value if hasattr(d.status, "value") else str(d.status)
        if status == "WON":
            reps[rep_id]["won_deals"] += 1
            reps[rep_id]["revenue"] += float(d.value or 0)
    return {"reps": list(reps.values())}


async def get_account_health(db: Prisma) -> Dict[str, Any]:
    """Account health scores summary."""
    accounts = await db.account.find_many(
        where={"deletedAt": None},
        take=100,
    )
    if not accounts:
        return {"accounts": [], "avg_health_score": 0.0}
    result = [
        {
            "id": a.id,
            "name": a.name,
            "health_score": float(a.healthScore or 0),
            "tier": a.tier.value if hasattr(a.tier, "value") else str(a.tier),
        }
        for a in accounts
    ]
    avg = sum(r["health_score"] for r in result) / len(result)
    return {"accounts": result, "avg_health_score": round(avg, 2)}


async def get_sla_compliance(db: Prisma) -> Dict[str, Any]:
    """SLA compliance: compliant vs breached."""
    trackers = await db.slatracker.find_many(  # prisma-client-py lowercases: SLATracker → slatracker
        include={"ticket": True},
    )
    total = len(trackers)
    breached = sum(1 for t in trackers if t.breachedAt is not None)
    compliant = total - breached
    rate = round(compliant / total * 100, 2) if total > 0 else 100.0

    by_priority: Dict[str, Dict[str, Any]] = {}
    for t in trackers:
        priority = "UNKNOWN"
        if t.ticket:
            prio = t.ticket.priority
            priority = prio.value if hasattr(prio, "value") else str(prio)
        if priority not in by_priority:
            by_priority[priority] = {"priority": priority, "total": 0, "breached": 0}
        by_priority[priority]["total"] += 1
        if t.breachedAt is not None:
            by_priority[priority]["breached"] += 1

    return {
        "total_tickets": total,
        "compliant": compliant,
        "breached": breached,
        "compliance_rate": rate,
        "by_priority": list(by_priority.values()),
    }


async def get_ticket_volume(db: Prisma) -> Dict[str, Any]:
    """Ticket volume by status and category."""
    tickets = await db.ticket.find_many(
        where={"deletedAt": None},
    )
    by_status: Dict[str, int] = {}
    by_category: Dict[str, int] = {}
    for t in tickets:
        status = t.status.value if hasattr(t.status, "value") else str(t.status)
        by_status[status] = by_status.get(status, 0) + 1
        cat = t.category.value if hasattr(t.category, "value") else str(t.category)
        by_category[cat] = by_category.get(cat, 0) + 1

    return {
        "total": len(tickets),
        "by_status": [{"status": k, "count": v} for k, v in by_status.items()],
        "by_category": [{"category": k, "count": v} for k, v in by_category.items()],
    }


async def get_campaign_roi(db: Prisma) -> Dict[str, Any]:
    """Campaign ROI from campaign metrics."""
    campaigns = await db.campaign.find_many(
        where={"deletedAt": None},
        include={"metrics": True},
    )
    result = []
    for c in campaigns:
        spend = float(c.budget or 0)
        revenue = sum(float(m.revenue or 0) for m in (c.metrics or []))
        roi = round((revenue - spend) / spend * 100, 2) if spend > 0 else 0.0
        result.append({"campaign": c.name, "spend": spend, "revenue": revenue, "roi_pct": roi})
    return {"campaigns": result}


async def get_contract_renewal_pipeline(db: Prisma) -> Dict[str, Any]:
    """Contracts renewing within 90 days."""
    from datetime import datetime, timezone, timedelta
    now = datetime.now(timezone.utc)
    cutoff = now + timedelta(days=90)
    contracts = await db.contract.find_many(
        where={
            "deletedAt": None,
            "endDate": {"lte": cutoff, "gte": now},
        },
        include={"account": True},
    )
    total_value = sum(float(c.value or 0) for c in contracts)
    return {
        "renewing_soon": [
            {
                "id": c.id,
                "title": c.title,
                "account": c.account.name if c.account else None,
                "end_date": c.endDate.isoformat() if c.endDate else None,
                "value": float(c.value or 0),
            }
            for c in contracts
        ],
        "total_value": total_value,
    }


async def get_invoice_aging(db: Prisma) -> Dict[str, Any]:
    """Invoice aging buckets: 0-30, 31-60, 61-90, 90+ days."""
    from datetime import datetime, timezone, timedelta
    now = datetime.now(timezone.utc)
    invoices = await db.invoice.find_many(
        where={"deletedAt": None, "status": {"in": ["SENT", "OVERDUE"]}},
    )
    buckets: Dict[str, Dict[str, Any]] = {
        "0-30": {"label": "0-30 days", "count": 0, "amount": 0.0},
        "31-60": {"label": "31-60 days", "count": 0, "amount": 0.0},
        "61-90": {"label": "61-90 days", "count": 0, "amount": 0.0},
        "90+": {"label": "90+ days", "count": 0, "amount": 0.0},
    }
    total_overdue = 0.0
    for inv in invoices:
        if not inv.dueDate:
            continue
        due = inv.dueDate
        if due.tzinfo is None:
            from datetime import timezone as tz
            due = due.replace(tzinfo=tz.utc)
        age = (now - due).days
        if age <= 0:
            continue  # not yet overdue
        amt = float(inv.total or 0)
        total_overdue += amt
        if age <= 30:
            key = "0-30"
        elif age <= 60:
            key = "31-60"
        elif age <= 90:
            key = "61-90"
        else:
            key = "90+"
        buckets[key]["count"] += 1
        buckets[key]["amount"] += amt
    return {"buckets": list(buckets.values()), "total_overdue": round(total_overdue, 2)}
