import pytest
from httpx import AsyncClient, ASGITransport
from unittest.mock import AsyncMock, patch


@pytest.fixture
async def client():
    with patch("app.db.client.connect_db", new_callable=AsyncMock), \
         patch("app.db.client.disconnect_db", new_callable=AsyncMock):
        from app.main import app
        transport = ASGITransport(app=app)
        async with AsyncClient(transport=transport, base_url="http://test") as ac:
            yield ac


async def test_health_ok(client: AsyncClient):
    """PLAT-2: GET /health returns envelope with status ok."""
    response = await client.get("/health")
    assert response.status_code == 200
    body = response.json()
    assert body["data"]["status"] == "ok"
    assert body["error"] is None


async def test_openapi_json_available(client: AsyncClient):
    """PLAT-10: /openapi.json is accessible."""
    response = await client.get("/openapi.json")
    assert response.status_code == 200
    schema = response.json()
    assert "openapi" in schema
    assert "paths" in schema


async def test_docs_available(client: AsyncClient):
    """PLAT-10: /docs renders."""
    response = await client.get("/docs")
    assert response.status_code == 200
