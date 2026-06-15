from fastapi import APIRouter
from app.core.response import ok

router = APIRouter(tags=["Health"])


@router.get("/health")
async def health_check() -> dict:
    return ok({"status": "ok"})
