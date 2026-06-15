"""Pipeline repository — Prisma data access layer (PIPE-1, PIPE-3, PIPE-5, PIPE-6, PIPE-7, PIPE-8)."""
from __future__ import annotations
from datetime import datetime, timezone
from decimal import Decimal
from typing import Any, Dict, List, Optional, Tuple
from prisma import Prisma


# ─── Pipeline ────────────────────────────────────────────────────────────────

async def list_pipelines(db: Prisma, include_stages: bool = True) -> List[Any]:
    return await db.pipeline.find_many(
        where={"deletedAt": None},
        include={"stages": include_stages},
        order={"createdAt": "asc"},
    )


async def get_pipeline(db: Prisma, pipeline_id: str) -> Optional[Any]:
    return await db.pipeline.find_first(
        where={"id": pipeline_id, "deletedAt": None},
        include={"stages": True},
    )


async def create_pipeline(db: Prisma, data: Dict[str, Any]) -> Any:
    return await db.pipeline.create(data=data)


async def update_pipeline(db: Prisma, pipeline_id: str, data: Dict[str, Any]) -> Any:
    return await db.pipeline.update(where={"id": pipeline_id}, data=data)


async def soft_delete_pipeline(db: Prisma, pipeline_id: str) -> Any:
    return await db.pipeline.update(
        where={"id": pipeline_id},
        data={"deletedAt": datetime.now(timezone.utc)},
    )


# ─── Stage ───────────────────────────────────────────────────────────────────

async def list_stages(db: Prisma, pipeline_id: str) -> List[Any]:
    return await db.stage.find_many(
        where={"pipelineId": pipeline_id, "isActive": True},
        order={"order": "asc"},
    )


async def get_stage(db: Prisma, stage_id: str) -> Optional[Any]:
    return await db.stage.find_first(where={"id": stage_id})


async def create_stage(db: Prisma, pipeline_id: str, data: Dict[str, Any]) -> Any:
    return await db.stage.create(data={"pipelineId": pipeline_id, **data})


async def update_stage(db: Prisma, stage_id: str, data: Dict[str, Any]) -> Any:
    return await db.stage.update(where={"id": stage_id}, data=data)


async def delete_stage(db: Prisma, stage_id: str) -> Any:
    return await db.stage.delete(where={"id": stage_id})


# ─── Opportunity ─────────────────────────────────────────────────────────────

async def list_opportunities(
    db: Prisma,
    pipeline_id: Optional[str] = None,
    stage_id: Optional[str] = None,
    status: Optional[str] = None,
    account_id: Optional[str] = None,
    skip: int = 0,
    take: int = 50,
) -> Tuple[List[Any], int]:
    where: Dict[str, Any] = {"deletedAt": None}
    if pipeline_id:
        where["pipelineId"] = pipeline_id
    if stage_id:
        where["stageId"] = stage_id
    if status:
        where["status"] = status
    if account_id:
        where["accountId"] = account_id

    total = await db.opportunity.count(where=where)
    items = await db.opportunity.find_many(
        where=where,
        skip=skip,
        take=take,
        order={"updatedAt": "desc"},
        include={"stage": True, "pipeline": True},
    )
    return items, total


async def get_opportunity(db: Prisma, opp_id: str) -> Optional[Any]:
    return await db.opportunity.find_first(
        where={"id": opp_id, "deletedAt": None},
        include={
            "stage": True,
            "pipeline": True,
            "stageHistory": {"include": {"stage": True}},
            "proposals": {"include": {"quotes": {"include": {"lineItems": True}}}},
        },
    )


async def create_opportunity(db: Prisma, data: Dict[str, Any]) -> Any:
    return await db.opportunity.create(data=data)


async def update_opportunity(db: Prisma, opp_id: str, data: Dict[str, Any]) -> Any:
    return await db.opportunity.update(where={"id": opp_id}, data=data)


async def soft_delete_opportunity(db: Prisma, opp_id: str) -> Any:
    return await db.opportunity.update(
        where={"id": opp_id},
        data={"deletedAt": datetime.now(timezone.utc)},
    )


# ─── Stage History ───────────────────────────────────────────────────────────

async def get_stage_history(db: Prisma, opp_id: str) -> List[Any]:
    return await db.stagehistory.find_many(
        where={"opportunityId": opp_id},
        order={"enteredAt": "asc"},
    )


async def append_stage_history(
    db: Prisma,
    opp_id: str,
    stage_id: str,
    from_stage_id: Optional[str],
) -> Any:
    # Close the previous open history entry
    open_entries = await db.stagehistory.find_many(
        where={"opportunityId": opp_id, "exitedAt": None},
    )
    now = datetime.now(timezone.utc)
    for entry in open_entries:
        await db.stagehistory.update(
            where={"id": entry.id},
            data={"exitedAt": now},
        )
    return await db.stagehistory.create(
        data={
            "opportunityId": opp_id,
            "stageId": stage_id,
            "fromStageId": from_stage_id,
            "enteredAt": now,
        }
    )


# ─── Forecast ────────────────────────────────────────────────────────────────

async def get_open_opportunities_for_forecast(
    db: Prisma,
    pipeline_id: Optional[str] = None,
) -> List[Any]:
    where: Dict[str, Any] = {"deletedAt": None, "status": "OPEN"}
    if pipeline_id:
        where["pipelineId"] = pipeline_id
    return await db.opportunity.find_many(where=where)


# ─── Product ─────────────────────────────────────────────────────────────────

async def list_products(db: Prisma, is_active: Optional[bool] = True) -> List[Any]:
    where: Dict[str, Any] = {}
    if is_active is not None:
        where["isActive"] = is_active
    return await db.product.find_many(where=where, order={"name": "asc"})


async def get_product(db: Prisma, product_id: str) -> Optional[Any]:
    return await db.product.find_first(where={"id": product_id})


async def create_product(db: Prisma, data: Dict[str, Any]) -> Any:
    return await db.product.create(data=data)


async def update_product(db: Prisma, product_id: str, data: Dict[str, Any]) -> Any:
    return await db.product.update(where={"id": product_id}, data=data)


# ─── Proposal ────────────────────────────────────────────────────────────────

async def list_proposals(db: Prisma, opp_id: str) -> List[Any]:
    return await db.proposal.find_many(
        where={"opportunityId": opp_id},
        include={"quotes": {"include": {"lineItems": True}}},
        order={"version": "desc"},
    )


async def get_proposal(db: Prisma, proposal_id: str) -> Optional[Any]:
    return await db.proposal.find_first(
        where={"id": proposal_id},
        include={"quotes": {"include": {"lineItems": True}}},
    )


async def create_proposal(db: Prisma, data: Dict[str, Any]) -> Any:
    return await db.proposal.create(data=data)


async def update_proposal(db: Prisma, proposal_id: str, data: Dict[str, Any]) -> Any:
    return await db.proposal.update(where={"id": proposal_id}, data=data)


async def get_next_proposal_version(db: Prisma, opp_id: str) -> int:
    latest = await db.proposal.find_first(
        where={"opportunityId": opp_id},
        order={"version": "desc"},
    )
    return (latest.version + 1) if latest else 1


# ─── Quote ───────────────────────────────────────────────────────────────────

async def get_quote(db: Prisma, quote_id: str) -> Optional[Any]:
    return await db.quote.find_first(
        where={"id": quote_id},
        include={"lineItems": True},
    )


async def create_quote(db: Prisma, data: Dict[str, Any]) -> Any:
    return await db.quote.create(data=data)


async def update_quote(db: Prisma, quote_id: str, data: Dict[str, Any]) -> Any:
    return await db.quote.update(where={"id": quote_id}, data=data)


async def write_audit_log(
    db: Prisma,
    actor_id: Optional[str],
    action: str,
    entity_type: str,
    entity_id: Optional[str] = None,
    old_value: Optional[dict] = None,
    new_value: Optional[dict] = None,
    ip_address: Optional[str] = None,
) -> None:
    await db.auditlog.create(
        data={
            "userId": actor_id,
            "action": action,
            "entityType": entity_type,
            "entityId": entity_id,
            "oldValue": old_value,
            "newValue": new_value,
            "ipAddress": ip_address,
        }
    )
