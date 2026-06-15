"""Integration repository — Prisma access layer."""
from __future__ import annotations
from typing import Optional
from prisma import Prisma


async def get_connection(db: Prisma, provider: str):
    return await db.integrationconnection.find_first(where={"provider": provider})


async def upsert_connection(db: Prisma, provider: str, data: dict) -> object:
    existing = await get_connection(db, provider)
    if existing:
        return await db.integrationconnection.update(where={"id": existing.id}, data=data)
    return await db.integrationconnection.create(data={"provider": provider, **data})


async def list_connections(db: Prisma) -> list:
    return await db.integrationconnection.find_many()


async def delete_connection(db: Prisma, provider: str) -> None:
    existing = await get_connection(db, provider)
    if existing:
        await db.integrationconnection.delete(where={"id": existing.id})


async def create_webhook_event(db: Prisma, integration_id: str, event_type: str, payload: dict) -> object:
    return await db.webhookevent.create(data={
        "integrationId": integration_id,
        "eventType": event_type,
        "payload": payload,
    })


async def mark_webhook_processed(db: Prisma, event_id: str, error: Optional[str] = None) -> object:
    from datetime import datetime, timezone
    return await db.webhookevent.update(
        where={"id": event_id},
        data={"processed": True, "processedAt": datetime.now(timezone.utc), "error": error},
    )


async def list_webhook_events(db: Prisma, integration_id: str, processed: Optional[bool] = None) -> list:
    where: dict = {"integrationId": integration_id}
    if processed is not None:
        where["processed"] = processed
    return await db.webhookevent.find_many(where=where, order={"createdAt": "desc"})
