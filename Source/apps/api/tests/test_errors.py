import pytest
from httpx import AsyncClient, ASGITransport
from unittest.mock import AsyncMock, patch
from fastapi import FastAPI
from fastapi.exceptions import RequestValidationError
from pydantic import BaseModel
from app.core.errors import (
    NotFoundError,
    UnauthorizedError,
    ForbiddenError,
    ConflictError,
    DomainError,
    validation_exception_handler,
    not_found_handler,
    unauthorized_handler,
    forbidden_handler,
    conflict_handler,
    domain_error_handler,
)


@pytest.fixture
async def client():
    with patch("app.db.client.connect_db", new_callable=AsyncMock), \
         patch("app.db.client.disconnect_db", new_callable=AsyncMock):
        from app.main import app
        transport = ASGITransport(app=app)
        async with AsyncClient(transport=transport, base_url="http://test") as ac:
            yield ac


async def test_cors_preflight_allowed_origin(client: AsyncClient):
    """PLAT-2: CORS preflight from allowed origin returns correct headers."""
    response = await client.options(
        "/health",
        headers={
            "Origin": "http://localhost:5173",
            "Access-Control-Request-Method": "GET",
        },
    )
    assert response.status_code in (200, 204)
    assert "http://localhost:5173" in response.headers.get("access-control-allow-origin", "")
    assert response.headers.get("access-control-allow-credentials") == "true"


async def test_validation_error_returns_422_fields():
    """PLAT-6: 422 response lists invalid fields."""
    from starlette.requests import Request
    from starlette.datastructures import Headers
    from io import BytesIO

    scope = {
        "type": "http",
        "method": "POST",
        "path": "/test",
        "headers": Headers({}).raw,
        "query_string": b"",
    }

    class MockBody:
        async def receive(self):
            return {"type": "http.request", "body": b""}

    request = Request(scope, MockBody().receive)

    class SampleModel(BaseModel):
        name: str
        age: int

    try:
        SampleModel.model_validate({})
    except Exception:
        pass

    # Test via the handler directly by constructing a RequestValidationError
    from fastapi.exceptions import RequestValidationError as RVE
    exc = RVE(
        errors=[
            {"loc": ("body", "name"), "msg": "Field required", "type": "missing", "input": {}, "url": ""},
        ]
    )
    response = await validation_exception_handler(request, exc)
    import json
    body = json.loads(response.body)
    assert response.status_code == 422
    assert body["error"] == "Validation error"
    assert len(body["meta"]["fields"]) > 0


async def test_domain_error_handler_maps_status():
    """PLAT-6: domain error handler maps to the right status code."""
    from starlette.requests import Request
    from starlette.datastructures import Headers

    scope = {
        "type": "http",
        "method": "GET",
        "path": "/test",
        "headers": [],
        "query_string": b"",
    }
    request = Request(scope)

    exc = DomainError("Bad input", status_code=400)
    response = await domain_error_handler(request, exc)
    import json
    body = json.loads(response.body)
    assert response.status_code == 400
    assert body["error"] == "Bad input"
