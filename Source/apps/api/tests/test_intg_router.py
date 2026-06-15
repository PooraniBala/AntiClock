"""Integration tests for INTG router endpoints."""
import pytest
from unittest.mock import AsyncMock, MagicMock, patch


def _auth_user():
    u = MagicMock()
    u.id = "user-1"
    u.role = MagicMock()
    u.role.value = "ADMIN"
    u.isActive = True
    return u


@pytest.fixture
async def client_with_auth(client):
    """Return client + override auth dependency."""
    from app.modules.auth.dependencies import require_auth, require_role
    from app.main import app

    async def _mock_require_auth():
        return _auth_user()

    def _mock_require_role(*roles):
        async def _check():
            return _auth_user()
        return _check

    app.dependency_overrides[require_auth] = _mock_require_auth
    yield client
    app.dependency_overrides.clear()


@pytest.mark.asyncio
async def test_list_connections(client_with_auth):
    with patch("app.modules.integration.service.list_connections", new_callable=AsyncMock, return_value=[]):
        r = await client_with_auth.get("/api/v1/integrations")
    assert r.status_code == 200
    assert r.json()["data"] == []


@pytest.mark.asyncio
async def test_connection_status(client_with_auth):
    status_data = {"provider": "GMAIL", "status": "DISCONNECTED", "connected": False}
    with patch("app.modules.integration.service.get_connection_status", new_callable=AsyncMock, return_value=status_data):
        r = await client_with_auth.get("/api/v1/integrations/GMAIL/status")
    assert r.status_code == 200
    assert r.json()["data"]["provider"] == "GMAIL"


@pytest.mark.asyncio
async def test_connect(client_with_auth):
    conn_data = {"id": "c1", "provider": "GMAIL", "status": "CONNECTED", "connected": True,
                 "lastSyncAt": None, "tokenExpiresAt": None, "errorMessage": None, "config": None}
    with patch("app.modules.integration.service.connect", new_callable=AsyncMock, return_value=conn_data):
        from app.modules.auth.dependencies import require_role
        from app.main import app
        app.dependency_overrides[require_role("ADMIN", "SALES_MANAGER")] = lambda: _auth_user()

        r = await client_with_auth.post("/api/v1/integrations/connect", json={
            "provider": "GMAIL",
            "access_token": "tok-abc",
        })
    assert r.status_code == 201


@pytest.mark.asyncio
async def test_ingest_webhook(client_with_auth):
    ev = {"eventId": "evt-1", "processed": False}
    with patch("app.modules.integration.service.ingest_webhook", new_callable=AsyncMock, return_value=ev):
        r = await client_with_auth.post("/api/v1/integrations/webhooks/ingest", json={
            "provider": "JIRA",
            "event_type": "issue_updated",
            "payload": {"key": "CRM-1"},
        })
    assert r.status_code == 200


@pytest.mark.asyncio
async def test_email_send(client_with_auth):
    result = {"to": ["a@b.com"], "subject": "Hi", "token_used": True}
    with patch("app.modules.integration.service.email_send", new_callable=AsyncMock, return_value=result):
        r = await client_with_auth.post("/api/v1/integrations/email/send", json={
            "provider": "GMAIL",
            "to": ["a@b.com"],
            "subject": "Hi",
            "body": "Hello!",
        })
    assert r.status_code == 200


@pytest.mark.asyncio
async def test_sms_send(client_with_auth):
    result = {"messageId": "MSG-1", "status": "queued", "payload": {}}
    with patch("app.modules.integration.service.send_sms", new_callable=AsyncMock, return_value=result):
        r = await client_with_auth.post("/api/v1/integrations/sms/send", json={
            "provider": "TWILIO",
            "to": "+91999999999",
            "body": "Hello from CRM",
        })
    assert r.status_code == 201


@pytest.mark.asyncio
async def test_accounting_callback(client_with_auth):
    result = {"externalInvoiceId": "EXT-1", "status": "paid", "applied": True}
    with patch("app.modules.integration.service.apply_accounting_status_callback",
               new_callable=AsyncMock, return_value=result):
        r = await client_with_auth.post("/api/v1/integrations/accounting/callback", json={
            "provider": "ZOHO_BOOKS",
            "external_invoice_id": "EXT-1",
            "status": "paid",
        })
    assert r.status_code == 200
    assert r.json()["data"]["status"] == "paid"
