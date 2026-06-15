"""Pipeline router — /api/v1/pipeline/* endpoints (PIPE-3 through PIPE-9)."""
from __future__ import annotations
from typing import Optional

from fastapi import APIRouter, Depends, Request, Query

from app.db.client import get_db
from app.core.errors import ForbiddenError
from app.modules.auth.dependencies import require_auth, require_role

from . import service
from .schemas import (
    PipelineCreate,
    PipelineUpdate,
    OpportunityCreate,
    OpportunityUpdate,
    StageMoveRequest,
    StageCreate,
    StageUpdate,
    ProductCreate,
    ProductUpdate,
    ProposalCreate,
    ProposalUpdate,
    QuoteCreate,
)

router = APIRouter(prefix="/api/v1/pipeline", tags=["pipeline"])


def _envelope(data=None, error=None, meta=None):
    return {"data": data, "error": error, "meta": meta}


# ─── Pipelines (PIPE-5) ──────────────────────────────────────────────────────

@router.get("/pipelines")
async def list_pipelines(current_user=Depends(require_auth)):
    db = get_db()
    items = await service.list_pipelines(db)
    return _envelope(data=[_pipeline_to_dict(p) for p in items])


@router.post("/pipelines", status_code=201)
async def create_pipeline(
    body: PipelineCreate,
    request: Request,
    current_user=Depends(require_role("SUPER_ADMIN", "ADMIN", "SALES_MANAGER")),
):
    db = get_db()
    pl = await service.create_pipeline(
        db,
        name=body.name,
        description=body.description,
        is_default=body.is_default,
        is_active=body.is_active,
        stages=[s.model_dump() for s in body.stages] if body.stages else None,
        actor_id=current_user.id,
    )
    return _envelope(data=_pipeline_to_dict(pl))


@router.get("/pipelines/{pipeline_id}")
async def get_pipeline(pipeline_id: str, current_user=Depends(require_auth)):
    db = get_db()
    pl = await service.get_pipeline(db, pipeline_id)
    return _envelope(data=_pipeline_to_dict(pl))


@router.patch("/pipelines/{pipeline_id}")
async def update_pipeline(
    pipeline_id: str,
    body: PipelineUpdate,
    current_user=Depends(require_role("SUPER_ADMIN", "ADMIN", "SALES_MANAGER")),
):
    db = get_db()
    update_data = {k: v for k, v in body.model_dump().items() if v is not None}
    # camelCase mapping
    mapped = {}
    for k, v in update_data.items():
        mapped[_to_camel(k)] = v
    pl = await service.update_pipeline(db, pipeline_id, mapped, current_user.id)
    return _envelope(data=_pipeline_to_dict(pl))


@router.delete("/pipelines/{pipeline_id}", status_code=204)
async def delete_pipeline(
    pipeline_id: str,
    current_user=Depends(require_role("SUPER_ADMIN", "ADMIN")),
):
    db = get_db()
    await service.delete_pipeline(db, pipeline_id, current_user.id)
    return _envelope(data=None)


# ─── Stages (PIPE-5) ─────────────────────────────────────────────────────────

@router.get("/pipelines/{pipeline_id}/stages")
async def list_stages(pipeline_id: str, current_user=Depends(require_auth)):
    db = get_db()
    stages = await service.list_stages(db, pipeline_id)
    return _envelope(data=[_stage_to_dict(s) for s in stages])


@router.post("/pipelines/{pipeline_id}/stages", status_code=201)
async def create_stage(
    pipeline_id: str,
    body: StageCreate,
    current_user=Depends(require_role("SUPER_ADMIN", "ADMIN", "SALES_MANAGER")),
):
    db = get_db()
    data = {
        "name": body.name,
        "order": body.order,
        "probability": body.probability,
        "color": body.color,
        "isActive": body.is_active,
    }
    stage = await service.create_stage(db, pipeline_id, data, current_user.id)
    return _envelope(data=_stage_to_dict(stage))


@router.patch("/stages/{stage_id}")
async def update_stage(
    stage_id: str,
    body: StageUpdate,
    current_user=Depends(require_role("SUPER_ADMIN", "ADMIN", "SALES_MANAGER")),
):
    db = get_db()
    update_data = {k: v for k, v in body.model_dump().items() if v is not None}
    mapped = {_to_camel(k): v for k, v in update_data.items()}
    stage = await service.update_stage(db, stage_id, mapped, current_user.id)
    return _envelope(data=_stage_to_dict(stage))


@router.delete("/stages/{stage_id}", status_code=204)
async def delete_stage(
    stage_id: str,
    current_user=Depends(require_role("SUPER_ADMIN", "ADMIN", "SALES_MANAGER")),
):
    db = get_db()
    await service.delete_stage(db, stage_id, current_user.id)
    return _envelope(data=None)


# ─── Opportunities (PIPE-3) ──────────────────────────────────────────────────

@router.get("/opportunities")
async def list_opportunities(
    current_user=Depends(require_auth),
    pipeline_id: Optional[str] = Query(None),
    stage_id: Optional[str] = Query(None),
    status: Optional[str] = Query(None),
    account_id: Optional[str] = Query(None),
    skip: int = Query(0, ge=0),
    take: int = Query(50, ge=1, le=200),
):
    db = get_db()
    result = await service.list_opportunities(
        db, pipeline_id, stage_id, status, account_id, skip, take
    )
    return _envelope(data=result["items"], meta={"total": result["total"], "skip": skip, "take": take})


@router.post("/opportunities", status_code=201)
async def create_opportunity(
    body: OpportunityCreate,
    request: Request,
    current_user=Depends(require_role("SUPER_ADMIN", "ADMIN", "SALES_MANAGER", "SALES_REP")),
):
    db = get_db()
    data = {
        "title": body.title,
        "value": body.value,
        "currency": body.currency,
        "probability": body.probability,
        "closeDate": body.close_date,
        "serviceType": body.service_type,
        "description": body.description,
        "pipelineId": body.pipeline_id,
        "stageId": body.stage_id,
        "accountId": body.account_id,
        "contactId": body.contact_id,
    }
    opp = await service.create_opportunity(db, data, current_user.id, request.client.host if request.client else None)
    return _envelope(data=_opp_to_dict(opp))


@router.get("/opportunities/{opp_id}")
async def get_opportunity(opp_id: str, current_user=Depends(require_auth)):
    db = get_db()
    opp = await service.get_opportunity(db, opp_id)
    return _envelope(data=_opp_to_dict(opp))


@router.patch("/opportunities/{opp_id}")
async def update_opportunity(
    opp_id: str,
    body: OpportunityUpdate,
    request: Request,
    current_user=Depends(require_role("SUPER_ADMIN", "ADMIN", "SALES_MANAGER", "SALES_REP")),
):
    db = get_db()
    update_data = {k: v for k, v in body.model_dump().items() if v is not None}
    field_map = {
        "close_date": "closeDate",
        "service_type": "serviceType",
        "lost_reason": "lostReason",
        "pipeline_id": "pipelineId",
        "stage_id": "stageId",
        "account_id": "accountId",
        "contact_id": "contactId",
    }
    mapped = {field_map.get(k, k): v for k, v in update_data.items()}
    opp = await service.update_opportunity(
        db, opp_id, mapped, current_user.id, request.client.host if request.client else None
    )
    return _envelope(data=_opp_to_dict(opp))


@router.delete("/opportunities/{opp_id}", status_code=204)
async def delete_opportunity(
    opp_id: str,
    current_user=Depends(require_role("SUPER_ADMIN", "ADMIN", "SALES_MANAGER")),
):
    db = get_db()
    await service.delete_opportunity(db, opp_id, current_user.id)
    return _envelope(data=None)


# ─── Stage Move (PIPE-6) ─────────────────────────────────────────────────────

@router.post("/opportunities/{opp_id}/stage")
async def move_stage(
    opp_id: str,
    body: StageMoveRequest,
    current_user=Depends(require_role("SUPER_ADMIN", "ADMIN", "SALES_MANAGER", "SALES_REP")),
):
    db = get_db()
    opp = await service.move_stage(db, opp_id, body.stage_id, current_user.id)
    return _envelope(data=_opp_to_dict(opp))


@router.get("/opportunities/{opp_id}/stage-history")
async def get_stage_history(opp_id: str, current_user=Depends(require_auth)):
    from . import repository as repo
    db = get_db()
    history = await repo.get_stage_history(db, opp_id)
    return _envelope(data=[_history_to_dict(h) for h in history])


# ─── Forecast (PIPE-7) ───────────────────────────────────────────────────────

@router.get("/forecast")
async def get_forecast(
    current_user=Depends(require_auth),
    group_by: str = Query("month", pattern="^(month|quarter)$"),
    pipeline_id: Optional[str] = Query(None),
):
    db = get_db()
    forecast = await service.get_forecast(db, group_by, pipeline_id)
    return _envelope(data=forecast.model_dump())


# ─── Products ────────────────────────────────────────────────────────────────

@router.get("/products")
async def list_products(
    current_user=Depends(require_auth),
    is_active: Optional[bool] = Query(True),
):
    db = get_db()
    products = await service.list_products(db, is_active)
    return _envelope(data=[_product_to_dict(p) for p in products])


@router.post("/products", status_code=201)
async def create_product(
    body: ProductCreate,
    current_user=Depends(require_role("SUPER_ADMIN", "ADMIN", "SALES_MANAGER")),
):
    db = get_db()
    data = {
        "name": body.name,
        "code": body.code,
        "description": body.description,
        "unitPrice": body.unit_price,
        "currency": body.currency,
        "isActive": body.is_active,
    }
    p = await service.create_product(db, data, current_user.id)
    return _envelope(data=_product_to_dict(p))


@router.get("/products/{product_id}")
async def get_product(product_id: str, current_user=Depends(require_auth)):
    db = get_db()
    p = await service.get_product(db, product_id)
    return _envelope(data=_product_to_dict(p))


@router.patch("/products/{product_id}")
async def update_product(
    product_id: str,
    body: ProductUpdate,
    current_user=Depends(require_role("SUPER_ADMIN", "ADMIN", "SALES_MANAGER")),
):
    db = get_db()
    update_data = {k: v for k, v in body.model_dump().items() if v is not None}
    field_map = {"unit_price": "unitPrice", "is_active": "isActive"}
    mapped = {field_map.get(k, k): v for k, v in update_data.items()}
    p = await service.update_product(db, product_id, mapped, current_user.id)
    return _envelope(data=_product_to_dict(p))


# ─── Proposals (PIPE-8, PIPE-9) ──────────────────────────────────────────────

@router.get("/opportunities/{opp_id}/proposals")
async def list_proposals(opp_id: str, current_user=Depends(require_auth)):
    db = get_db()
    proposals = await service.list_proposals(db, opp_id)
    return _envelope(data=[_proposal_to_dict(p) for p in proposals])


@router.post("/opportunities/{opp_id}/proposals", status_code=201)
async def create_proposal(
    opp_id: str,
    body: ProposalCreate,
    current_user=Depends(require_role("SUPER_ADMIN", "ADMIN", "SALES_MANAGER", "SALES_REP")),
):
    db = get_db()
    proposal = await service.create_proposal(
        db, opp_id, body.title, body.content, body.expires_at, current_user.id
    )
    return _envelope(data=_proposal_to_dict(proposal))


@router.get("/proposals/{proposal_id}")
async def get_proposal(proposal_id: str, current_user=Depends(require_auth)):
    db = get_db()
    p = await service.get_proposal(db, proposal_id)
    return _envelope(data=_proposal_to_dict(p))


@router.patch("/proposals/{proposal_id}")
async def update_proposal(
    proposal_id: str,
    body: ProposalUpdate,
    current_user=Depends(require_role("SUPER_ADMIN", "ADMIN", "SALES_MANAGER", "SALES_REP")),
):
    db = get_db()
    update_data = {k: v for k, v in body.model_dump().items() if v is not None}
    field_map = {"expires_at": "expiresAt"}
    mapped = {field_map.get(k, k): v for k, v in update_data.items()}
    p = await service.update_proposal(db, proposal_id, mapped, current_user.id)
    return _envelope(data=_proposal_to_dict(p))


@router.post("/proposals/{proposal_id}/submit-for-approval")
async def submit_for_approval(
    proposal_id: str,
    current_user=Depends(require_role("SUPER_ADMIN", "ADMIN", "SALES_MANAGER", "SALES_REP")),
):
    db = get_db()
    p = await service.submit_proposal_for_approval(db, proposal_id, current_user.id)
    return _envelope(data=_proposal_to_dict(p))


@router.post("/proposals/{proposal_id}/send")
async def send_proposal(
    proposal_id: str,
    current_user=Depends(require_role("SUPER_ADMIN", "ADMIN", "SALES_MANAGER")),
):
    db = get_db()
    p = await service.send_proposal(db, proposal_id, current_user.id)
    return _envelope(data=_proposal_to_dict(p))


# ─── Quotes ──────────────────────────────────────────────────────────────────

@router.post("/quotes", status_code=201)
async def create_quote(
    body: QuoteCreate,
    current_user=Depends(require_role("SUPER_ADMIN", "ADMIN", "SALES_MANAGER", "SALES_REP")),
):
    db = get_db()
    quote = await service.create_quote(
        db,
        opp_id=body.opportunity_id,
        proposal_id=body.proposal_id,
        valid_until=body.valid_until,
        notes=body.notes,
        currency=body.currency,
        line_items=[li.model_dump() for li in body.line_items],
        actor_id=current_user.id,
    )
    return _envelope(data=_quote_to_dict(quote))


# ─── Serialization helpers ────────────────────────────────────────────────────

def _to_camel(snake: str) -> str:
    parts = snake.split("_")
    return parts[0] + "".join(p.capitalize() for p in parts[1:])


def _pipeline_to_dict(p: object) -> dict:
    d = {
        "id": p.id,
        "name": p.name,
        "description": p.description,
        "isDefault": p.isDefault,
        "isActive": p.isActive,
        "createdAt": p.createdAt.isoformat() if p.createdAt else None,
        "updatedAt": p.updatedAt.isoformat() if p.updatedAt else None,
    }
    if hasattr(p, "stages") and p.stages is not None:
        d["stages"] = [_stage_to_dict(s) for s in p.stages]
    return d


def _stage_to_dict(s: object) -> dict:
    return {
        "id": s.id,
        "name": s.name,
        "order": s.order,
        "probability": float(s.probability),
        "color": s.color,
        "isActive": s.isActive,
        "pipelineId": s.pipelineId,
        "createdAt": s.createdAt.isoformat() if s.createdAt else None,
        "updatedAt": s.updatedAt.isoformat() if s.updatedAt else None,
    }


def _opp_to_dict(o: object) -> dict:
    from .service import _compute_color_meta
    color = _compute_color_meta(o)
    d = {
        "id": o.id,
        "title": o.title,
        "value": float(o.value),
        "currency": o.currency,
        "probability": float(o.probability),
        "closeDate": o.closeDate.isoformat() if o.closeDate else None,
        "serviceType": o.serviceType,
        "status": o.status.value if hasattr(o.status, "value") else str(o.status),
        "description": o.description,
        "lostReason": o.lostReason,
        "pipelineId": o.pipelineId,
        "stageId": o.stageId,
        "accountId": o.accountId,
        "contactId": o.contactId,
        "createdAt": o.createdAt.isoformat() if o.createdAt else None,
        "updatedAt": o.updatedAt.isoformat() if o.updatedAt else None,
        "colorMeta": color.model_dump(),
    }
    if hasattr(o, "stageHistory") and o.stageHistory is not None:
        d["stageHistory"] = [_history_to_dict(h) for h in o.stageHistory]
    return d


def _history_to_dict(h: object) -> dict:
    return {
        "id": h.id,
        "opportunityId": h.opportunityId,
        "stageId": h.stageId,
        "fromStageId": h.fromStageId,
        "enteredAt": h.enteredAt.isoformat() if h.enteredAt else None,
        "exitedAt": h.exitedAt.isoformat() if h.exitedAt else None,
    }


def _product_to_dict(p: object) -> dict:
    return {
        "id": p.id,
        "name": p.name,
        "code": p.code,
        "description": p.description,
        "unitPrice": float(p.unitPrice),
        "currency": p.currency,
        "isActive": p.isActive,
        "createdAt": p.createdAt.isoformat() if p.createdAt else None,
        "updatedAt": p.updatedAt.isoformat() if p.updatedAt else None,
    }


def _proposal_to_dict(p: object) -> dict:
    from .schemas import APPROVAL_THRESHOLD
    from decimal import Decimal
    total = Decimal("0")
    if hasattr(p, "quotes") and p.quotes:
        for q in p.quotes:
            total += Decimal(str(q.total or 0))
    d = {
        "id": p.id,
        "opportunityId": p.opportunityId,
        "title": p.title,
        "version": p.version,
        "content": p.content,
        "status": p.status,
        "sentAt": p.sentAt.isoformat() if p.sentAt else None,
        "expiresAt": p.expiresAt.isoformat() if p.expiresAt else None,
        "createdAt": p.createdAt.isoformat() if p.createdAt else None,
        "updatedAt": p.updatedAt.isoformat() if p.updatedAt else None,
        "requiresApproval": total > APPROVAL_THRESHOLD,
    }
    if hasattr(p, "quotes") and p.quotes is not None:
        d["quotes"] = [_quote_to_dict(q) for q in p.quotes]
    return d


def _quote_to_dict(q: object) -> dict:
    d = {
        "id": q.id,
        "quoteNumber": q.quoteNumber,
        "opportunityId": q.opportunityId,
        "proposalId": q.proposalId,
        "subtotal": float(q.subtotal),
        "gstAmount": float(q.gstAmount),
        "total": float(q.total),
        "currency": q.currency,
        "status": q.status,
        "validUntil": q.validUntil.isoformat() if q.validUntil else None,
        "notes": q.notes,
        "createdAt": q.createdAt.isoformat() if q.createdAt else None,
        "updatedAt": q.updatedAt.isoformat() if q.updatedAt else None,
    }
    if hasattr(q, "lineItems") and q.lineItems is not None:
        d["lineItems"] = [
            {
                "id": li.id,
                "description": li.description,
                "quantity": float(li.quantity),
                "unitPrice": float(li.unitPrice),
                "discount": float(li.discount),
                "gstRate": float(li.gstRate),
                "totalPrice": float(li.totalPrice),
                "productId": li.productId,
            }
            for li in q.lineItems
        ]
    return d
