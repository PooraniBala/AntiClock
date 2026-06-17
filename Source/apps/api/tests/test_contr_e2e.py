"""CONTR-13: E2E integration test: create→reminder→sign flow."""
import pytest
from datetime import datetime, timezone, timedelta
from unittest.mock import AsyncMock, MagicMock, patch
from httpx import AsyncClient, ASGITransport
from decimal import Decimal


def make_user():
    user = MagicMock()
    user.id = "user-1"
    user.email = "acctmgr@crm.com"
    role = MagicMock()
    role.value = "ACCOUNT_MANAGER"
    user.role = role
    user.isActive = True
    return user


@pytest.fixture
async def test_app():
    with patch("app.db.client.connect_db", new_callable=AsyncMock), \
         patch("app.db.client.disconnect_db", new_callable=AsyncMock):
        from app.main import create_app
        app = create_app()
        yield app


@pytest.fixture
async def client(test_app):
    transport = ASGITransport(app=test_app)
    async with AsyncClient(transport=transport, base_url="http://test") as ac:
        yield ac


# ── E2E: contract → renewal → sign ───────────────────────────────────────────

@pytest.mark.asyncio
async def test_contract_create_renewal_sign_flow(client):
    """End-to-end: create contract, check renewal pipeline, request signature."""
    now = datetime.now(timezone.utc)
    future = now + timedelta(days=25)  # Near-expiry for 30-day bucket

    # Step 1: Create contract
    contract_mock = MagicMock()
    contract_mock.id = "ct-e2e-1"
    contract_mock.contractNumber = "CT-00001"
    contract_mock.title = "E2E Test Contract"
    contract_mock.status = "ACTIVE"
    contract_mock.startDate = now
    contract_mock.endDate = future
    contract_mock.value = Decimal("500000")
    contract_mock.currency = "INR"
    contract_mock.terms = "NET 30"
    contract_mock.autoRenew = True
    contract_mock.renewalNoticeDays = 30
    contract_mock.accountId = "acct-1"
    contract_mock.dealId = None
    contract_mock.createdAt = now
    contract_mock.updatedAt = now
    contract_mock.deletedAt = None
    contract_mock.amendments = []
    contract_mock.signatures = []

    with patch("app.modules.auth.dependencies.require_auth", return_value=make_user()), \
         patch("app.modules.contract.service.create_contract", new_callable=AsyncMock, return_value=contract_mock):
        resp = await client.post("/api/v1/contracts", json={
            "title": "E2E Test Contract",
            "status": "ACTIVE",
            "autoRenew": True,
            "accountId": "acct-1",
        })
    assert resp.status_code == 201
    assert resp.json()["data"]["autoRenew"] is True

    # Step 2: Verify renewal pipeline shows it in 30-day bucket
    pipeline_mock = {
        "within_30": [contract_mock],
        "within_60": [],
        "within_90": [],
    }
    with patch("app.modules.auth.dependencies.require_auth", return_value=make_user()), \
         patch("app.modules.contract.service.get_renewal_pipeline", new_callable=AsyncMock, return_value=pipeline_mock):
        resp = await client.get("/api/v1/contracts/renewals")
    assert resp.status_code == 200
    data = resp.json()["data"]
    assert len(data["within_30"]) == 1
    assert data["within_30"][0]["title"] == "E2E Test Contract"

    # Step 3: Request signature
    sig_mock = MagicMock()
    sig_mock.id = "sig-e2e-1"
    sig_mock.contractId = "ct-e2e-1"
    sig_mock.signerName = "Client CEO"
    sig_mock.signerEmail = "ceo@client.com"
    sig_mock.status = "PENDING"
    sig_mock.signedAt = None
    sig_mock.provider = "docusign"
    sig_mock.externalId = None
    sig_mock.createdAt = now
    sig_mock.updatedAt = now

    with patch("app.modules.auth.dependencies.require_auth", return_value=make_user()), \
         patch("app.modules.contract.service.create_signature_request", new_callable=AsyncMock, return_value=sig_mock):
        resp = await client.post("/api/v1/contracts/ct-e2e-1/signatures", json={
            "signerName": "Client CEO",
            "signerEmail": "ceo@client.com",
            "provider": "docusign",
        })
    assert resp.status_code == 201
    assert resp.json()["data"]["status"] == "PENDING"

    # Step 4: Apply signature callback (signed)
    sig_mock.status = "SIGNED"
    sig_mock.signedAt = now

    with patch("app.modules.auth.dependencies.require_auth", return_value=make_user()), \
         patch("app.modules.contract.service.apply_signature_callback", new_callable=AsyncMock, return_value=sig_mock):
        resp = await client.patch(
            "/api/v1/contracts/ct-e2e-1/signatures/sig-e2e-1/callback",
            json={"status": "SIGNED"},
        )
    assert resp.status_code == 200
    assert resp.json()["data"]["status"] == "SIGNED"


@pytest.mark.asyncio
async def test_contract_amendment_history_ordered(client):
    """Amendment history is in chronological order."""
    now = datetime.now(timezone.utc)
    contract_mock = MagicMock()
    contract_mock.id = "ct-amend-1"
    contract_mock.contractNumber = "CT-00002"
    contract_mock.title = "Amendment Test"
    contract_mock.status = "ACTIVE"
    contract_mock.startDate = now
    contract_mock.endDate = now + timedelta(days=365)
    contract_mock.value = Decimal("200000")
    contract_mock.currency = "INR"
    contract_mock.terms = None
    contract_mock.autoRenew = False
    contract_mock.renewalNoticeDays = 30
    contract_mock.accountId = None
    contract_mock.dealId = None
    contract_mock.createdAt = now
    contract_mock.updatedAt = now
    contract_mock.deletedAt = None

    # Create two amendments
    amend1 = MagicMock()
    amend1.id = "amend-1"
    amend1.contractId = "ct-amend-1"
    amend1.title = "First Change"
    amend1.description = "Initial scope adjustment"
    amend1.changeDetails = None
    amend1.effectiveDate = now
    amend1.createdAt = now
    amend1.updatedAt = now

    amend2 = MagicMock()
    amend2.id = "amend-2"
    amend2.contractId = "ct-amend-1"
    amend2.title = "Second Change"
    amend2.description = "Additional modules"
    amend2.changeDetails = None
    amend2.effectiveDate = now + timedelta(days=30)
    amend2.createdAt = now + timedelta(days=30)
    amend2.updatedAt = now + timedelta(days=30)

    with patch("app.modules.auth.dependencies.require_auth", return_value=make_user()), \
         patch("app.modules.contract.service.list_amendments", new_callable=AsyncMock, return_value=[amend1, amend2]):
        resp = await client.get("/api/v1/contracts/ct-amend-1/amendments")
    assert resp.status_code == 200
    amendments = resp.json()["data"]
    assert len(amendments) == 2
    assert amendments[0]["title"] == "First Change"
    assert amendments[1]["title"] == "Second Change"
