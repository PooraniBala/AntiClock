"""Integration tests for contract API routes (CONTR-3, CONTR-5, CONTR-6)."""
import pytest
from datetime import datetime, timezone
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


def make_contract(
    contract_id: str = "contract-1",
    title: str = "Service Agreement",
    status: str = "DRAFT",
    auto_renew: bool = False,
):
    now = datetime.now(timezone.utc)
    c = MagicMock()
    c.id = contract_id
    c.contractNumber = "CT-00001"
    c.title = title
    c.status = status
    c.startDate = now
    c.endDate = now
    c.value = Decimal("500000")
    c.currency = "INR"
    c.terms = "NET 30"
    c.autoRenew = auto_renew
    c.renewalNoticeDays = 30
    c.accountId = "acct-1"
    c.dealId = None
    c.createdAt = now
    c.updatedAt = now
    c.deletedAt = None
    c.amendments = []
    c.signatures = []
    return c


def make_amendment():
    now = datetime.now(timezone.utc)
    a = MagicMock()
    a.id = "amend-1"
    a.contractId = "contract-1"
    a.title = "Scope Expansion"
    a.description = "Added 3 more modules"
    a.changeDetails = {"added": ["module-x"]}
    a.effectiveDate = now
    a.createdAt = now
    a.updatedAt = now
    return a


def make_signature(status: str = "PENDING"):
    now = datetime.now(timezone.utc)
    s = MagicMock()
    s.id = "sig-1"
    s.contractId = "contract-1"
    s.signerName = "Jane Smith"
    s.signerEmail = "jane@client.com"
    s.status = status
    s.signedAt = None
    s.provider = "docusign"
    s.externalId = None
    s.createdAt = now
    s.updatedAt = now
    return s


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


# ── Create contract ───────────────────────────────────────────────────────────

@pytest.mark.asyncio
async def test_create_contract(client):
    contract = make_contract()
    with patch("app.modules.auth.dependencies.require_auth", return_value=make_user()), \
         patch("app.modules.contract.service.create_contract", new_callable=AsyncMock, return_value=contract):
        resp = await client.post("/api/v1/contracts", json={
            "title": "Service Agreement",
            "accountId": "acct-1",
        })
    assert resp.status_code == 201
    body = resp.json()
    assert body["data"]["title"] == "Service Agreement"
    assert body["data"]["contractNumber"] == "CT-00001"


@pytest.mark.asyncio
async def test_create_contract_with_auto_renew(client):
    contract = make_contract(auto_renew=True)
    with patch("app.modules.auth.dependencies.require_auth", return_value=make_user()), \
         patch("app.modules.contract.service.create_contract", new_callable=AsyncMock, return_value=contract):
        resp = await client.post("/api/v1/contracts", json={
            "title": "Annual Support",
            "autoRenew": True,
        })
    assert resp.status_code == 201
    assert resp.json()["data"]["autoRenew"] is True


@pytest.mark.asyncio
async def test_create_contract_validation_error(client):
    with patch("app.modules.auth.dependencies.require_auth", return_value=make_user()):
        resp = await client.post("/api/v1/contracts", json={"title": ""})
    assert resp.status_code == 422


# ── List contracts ────────────────────────────────────────────────────────────

@pytest.mark.asyncio
async def test_list_contracts(client):
    contracts = [make_contract("c1"), make_contract("c2", title="Maintenance SLA")]
    with patch("app.modules.auth.dependencies.require_auth", return_value=make_user()), \
         patch("app.modules.contract.service.list_contracts", new_callable=AsyncMock, return_value=contracts):
        resp = await client.get("/api/v1/contracts")
    assert resp.status_code == 200
    assert len(resp.json()["data"]) == 2


@pytest.mark.asyncio
async def test_list_contracts_filter_status(client):
    contracts = [make_contract(status="ACTIVE")]
    with patch("app.modules.auth.dependencies.require_auth", return_value=make_user()), \
         patch("app.modules.contract.service.list_contracts", new_callable=AsyncMock, return_value=contracts):
        resp = await client.get("/api/v1/contracts?status=ACTIVE")
    assert resp.status_code == 200
    assert resp.json()["data"][0]["status"] == "ACTIVE"


# ── Get contract ──────────────────────────────────────────────────────────────

@pytest.mark.asyncio
async def test_get_contract(client):
    contract = make_contract()
    with patch("app.modules.auth.dependencies.require_auth", return_value=make_user()), \
         patch("app.modules.contract.service.get_contract", new_callable=AsyncMock, return_value=contract):
        resp = await client.get("/api/v1/contracts/contract-1")
    assert resp.status_code == 200
    assert resp.json()["data"]["id"] == "contract-1"


@pytest.mark.asyncio
async def test_get_contract_not_found(client):
    from app.core.errors import NotFoundError
    with patch("app.modules.auth.dependencies.require_auth", return_value=make_user()), \
         patch("app.modules.contract.service.get_contract", new_callable=AsyncMock, side_effect=NotFoundError("Not found")):
        resp = await client.get("/api/v1/contracts/nonexistent")
    assert resp.status_code == 404


# ── Update contract ───────────────────────────────────────────────────────────

@pytest.mark.asyncio
async def test_update_contract_status(client):
    contract = make_contract(status="ACTIVE")
    with patch("app.modules.auth.dependencies.require_auth", return_value=make_user()), \
         patch("app.modules.contract.service.update_contract", new_callable=AsyncMock, return_value=contract):
        resp = await client.patch("/api/v1/contracts/contract-1", json={"status": "ACTIVE"})
    assert resp.status_code == 200
    assert resp.json()["data"]["status"] == "ACTIVE"


# ── Amendments ────────────────────────────────────────────────────────────────

@pytest.mark.asyncio
async def test_create_amendment(client):
    amendment = make_amendment()
    with patch("app.modules.auth.dependencies.require_auth", return_value=make_user()), \
         patch("app.modules.contract.service.create_amendment", new_callable=AsyncMock, return_value=amendment):
        resp = await client.post("/api/v1/contracts/contract-1/amendments", json={
            "title": "Scope Expansion",
            "description": "Added 3 more modules",
        })
    assert resp.status_code == 201
    assert resp.json()["data"]["title"] == "Scope Expansion"


@pytest.mark.asyncio
async def test_list_amendments(client):
    amendments = [make_amendment()]
    with patch("app.modules.auth.dependencies.require_auth", return_value=make_user()), \
         patch("app.modules.contract.service.list_amendments", new_callable=AsyncMock, return_value=amendments):
        resp = await client.get("/api/v1/contracts/contract-1/amendments")
    assert resp.status_code == 200
    assert len(resp.json()["data"]) == 1


# ── Signatures ────────────────────────────────────────────────────────────────

@pytest.mark.asyncio
async def test_create_signature_request(client):
    sig = make_signature()
    with patch("app.modules.auth.dependencies.require_auth", return_value=make_user()), \
         patch("app.modules.contract.service.create_signature_request", new_callable=AsyncMock, return_value=sig):
        resp = await client.post("/api/v1/contracts/contract-1/signatures", json={
            "signerName": "Jane Smith",
            "signerEmail": "jane@client.com",
            "provider": "docusign",
        })
    assert resp.status_code == 201
    assert resp.json()["data"]["status"] == "PENDING"


@pytest.mark.asyncio
async def test_signature_callback_signed(client):
    sig = make_signature(status="SIGNED")
    with patch("app.modules.auth.dependencies.require_auth", return_value=make_user()), \
         patch("app.modules.contract.service.apply_signature_callback", new_callable=AsyncMock, return_value=sig):
        resp = await client.patch(
            "/api/v1/contracts/contract-1/signatures/sig-1/callback",
            json={"status": "SIGNED"},
        )
    assert resp.status_code == 200
    assert resp.json()["data"]["status"] == "SIGNED"


# ── Renewal pipeline ──────────────────────────────────────────────────────────

@pytest.mark.asyncio
async def test_renewal_pipeline(client):
    pipeline = {"within_30": [make_contract()], "within_60": [], "within_90": []}
    with patch("app.modules.auth.dependencies.require_auth", return_value=make_user()), \
         patch("app.modules.contract.service.get_renewal_pipeline", new_callable=AsyncMock, return_value=pipeline):
        resp = await client.get("/api/v1/contracts/renewals")
    assert resp.status_code == 200
    data = resp.json()["data"]
    assert "within_30" in data
    assert len(data["within_30"]) == 1


# ── RBAC: unauthenticated ─────────────────────────────────────────────────────

@pytest.mark.asyncio
async def test_create_contract_unauthenticated(client):
    from app.core.errors import UnauthorizedError
    with patch("app.modules.auth.dependencies.require_auth", side_effect=UnauthorizedError("Unauthorized")):
        resp = await client.post("/api/v1/contracts", json={"title": "Test"})
    assert resp.status_code == 401
