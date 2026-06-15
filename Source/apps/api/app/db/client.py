from prisma import Prisma
from typing import AsyncGenerator

_client: Prisma | None = None


async def connect_db() -> None:
    global _client
    _client = Prisma()
    await _client.connect()


async def disconnect_db() -> None:
    global _client
    if _client is not None:
        await _client.disconnect()
        _client = None


def get_db() -> Prisma:
    if _client is None:
        raise RuntimeError("Database not connected. Call connect_db() first.")
    return _client
