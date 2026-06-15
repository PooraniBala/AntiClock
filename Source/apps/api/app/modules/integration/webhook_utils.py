"""Webhook signature verification + retry/backoff utilities."""
import hashlib
import hmac
import asyncio
import logging
from typing import Callable, Awaitable, Any

logger = logging.getLogger(__name__)


def verify_webhook_signature(
    payload: bytes,
    received_sig: str,
    secret: str,
    algorithm: str = "sha256",
) -> bool:
    """Verify HMAC signature sent by an external provider (e.g. GitHub, Stripe style)."""
    expected = hmac.new(secret.encode(), payload, getattr(hashlib, algorithm)).hexdigest()
    # Providers often prefix with 'sha256='
    recv = received_sig.replace(f"{algorithm}=", "")
    return hmac.compare_digest(expected, recv)


async def with_retry(
    coro_fn: Callable[[], Awaitable[Any]],
    max_attempts: int = 3,
    base_delay: float = 1.0,
) -> Any:
    """Call an async coroutine with exponential back-off on failure."""
    last_exc: Exception | None = None
    for attempt in range(1, max_attempts + 1):
        try:
            return await coro_fn()
        except Exception as exc:  # noqa: BLE001
            last_exc = exc
            if attempt < max_attempts:
                delay = base_delay * (2 ** (attempt - 1))
                logger.warning("Retry %d/%d after %.1fs — %s", attempt, max_attempts, delay, exc)
                await asyncio.sleep(delay)
    raise RuntimeError(f"All {max_attempts} attempts failed") from last_exc
