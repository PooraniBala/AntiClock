# Quickstart Validation Guide: Account Management

**Date**: 2026-06-16 | **Plan**: [plan.md](plan.md)

This guide documents runnable end-to-end validation scenarios for the Account Management module. It is a run/test guide — implementation details are in [plan.md](plan.md), [data-model.md](data-model.md), and [contracts/accounts-api.md](contracts/accounts-api.md).

---

## Prerequisites

1. Backend running: `cd backend && npm run dev` (port 3000)
2. PostgreSQL running with migrations applied: `npx knex migrate:latest`
3. Redis running (for Bull queue from Lead/Contact modules)
4. Test tokens accepted (`NODE_ENV=development`):
   - `test-sales-executive-token` → SALES_EXECUTIVE
   - `test-account-manager-token` → ACCOUNT_MANAGER
   - `test-admin-token` → CRM_ADMIN
5. Upload directory exists: `backend/uploads/accounts/`

---

## Scenario 1: Account Records (US1)

### 1.1 Create an account

```bash
curl -X POST http://localhost:3000/api/v1/accounts \
  -H "Authorization: Bearer test-account-manager-token" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Infosys Ltd",
    "industry": "IT Services",
    "account_type": "CUSTOMER",
    "website": "https://infosys.com",
    "billing_city": "Bengaluru",
    "billing_country": "India",
    "owner_id": "00000000-0000-0000-0000-000000000002"
  }'
```

**Expected**: HTTP 201, `{ "id": "<uuid>", "status": "ACTIVE", "duplicate_warning": false }`

### 1.2 Duplicate name warning

```bash
# Create another account with same name — should succeed with duplicate_warning: true
curl -X POST http://localhost:3000/api/v1/accounts \
  -H "Authorization: Bearer test-account-manager-token" \
  -H "Content-Type: application/json" \
  -d '{ "name": "Infosys Ltd", "account_type": "PROSPECT", "owner_id": "00000000-0000-0000-0000-000000000002" }'
```

**Expected**: HTTP 201, `"duplicate_warning": true`

### 1.3 Search accounts

```bash
curl "http://localhost:3000/api/v1/accounts?q=Infosys&account_type=CUSTOMER" \
  -H "Authorization: Bearer test-sales-executive-token"
```

**Expected**: HTTP 200, `data` contains the Infosys account; `total >= 1`

### 1.4 Reject SE archiving account

```bash
curl -X DELETE http://localhost:3000/api/v1/accounts/<uuid> \
  -H "Authorization: Bearer test-sales-executive-token"
```

**Expected**: HTTP 403 `FORBIDDEN`

### 1.5 Admin archives account

```bash
curl -X DELETE http://localhost:3000/api/v1/accounts/<uuid> \
  -H "Authorization: Bearer test-admin-token"
```

**Expected**: HTTP 204

### 1.6 Status transition: ACTIVE → CHURNED (Admin only)

```bash
curl -X PATCH http://localhost:3000/api/v1/accounts/<uuid>/status \
  -H "Authorization: Bearer test-admin-token" \
  -H "Content-Type: application/json" \
  -d '{ "status": "CHURNED" }'
```

**Expected**: HTTP 200, `"status": "CHURNED"`

```bash
# Non-admin attempting CHURNED transition
curl -X PATCH http://localhost:3000/api/v1/accounts/<uuid>/status \
  -H "Authorization: Bearer test-account-manager-token" \
  -H "Content-Type: application/json" \
  -d '{ "status": "CHURNED" }'
```

**Expected**: HTTP 403 `FORBIDDEN`

---

## Scenario 2: Account Hierarchy (US2)

```bash
# Create parent and child accounts
PARENT_ID=$(curl -s -X POST http://localhost:3000/api/v1/accounts \
  -H "Authorization: Bearer test-account-manager-token" \
  -H "Content-Type: application/json" \
  -d '{"name":"Global Corp","account_type":"CUSTOMER","owner_id":"00000000-0000-0000-0000-000000000002"}' \
  | jq -r '.id')

CHILD_ID=$(curl -s -X POST http://localhost:3000/api/v1/accounts \
  -H "Authorization: Bearer test-account-manager-token" \
  -H "Content-Type: application/json" \
  -d '{"name":"APAC Division","account_type":"CUSTOMER","owner_id":"00000000-0000-0000-0000-000000000002"}' \
  | jq -r '.id')

# Set parent
curl -X PATCH http://localhost:3000/api/v1/accounts/$CHILD_ID/parent \
  -H "Authorization: Bearer test-account-manager-token" \
  -H "Content-Type: application/json" \
  -d "{\"parent_account_id\": \"$PARENT_ID\"}"
```

**Expected**: HTTP 200, `"parent_account_id": "<PARENT_ID>"`

### 2.1 View hierarchy tree

```bash
curl http://localhost:3000/api/v1/accounts/$PARENT_ID/hierarchy \
  -H "Authorization: Bearer test-account-manager-token"
```

**Expected**: `children` array contains APAC Division; `ancestors` is empty for root.

### 2.2 Reject circular reference

```bash
# Attempt to set PARENT as child of CHILD (circular)
curl -X PATCH http://localhost:3000/api/v1/accounts/$PARENT_ID/parent \
  -H "Authorization: Bearer test-account-manager-token" \
  -H "Content-Type: application/json" \
  -d "{\"parent_account_id\": \"$CHILD_ID\"}"
```

**Expected**: HTTP 400 `CIRCULAR_REFERENCE`

---

## Scenario 3: Account Notes & Activity Timeline (US3)

### 3.1 Add account note

```bash
curl -X POST http://localhost:3000/api/v1/accounts/$CHILD_ID/notes \
  -H "Authorization: Bearer test-account-manager-token" \
  -H "Content-Type: application/json" \
  -d '{ "content": "Renewal discussion scheduled for Q3." }'
```

**Expected**: HTTP 201, note object with `created_at`

### 3.2 Note is append-only (405 on DELETE)

```bash
curl -X DELETE http://localhost:3000/api/v1/accounts/$CHILD_ID/notes/<note-uuid> \
  -H "Authorization: Bearer test-admin-token"
```

**Expected**: HTTP 405 `METHOD_NOT_ALLOWED`

### 3.3 Activity timeline includes notes and contact activities

```bash
curl "http://localhost:3000/api/v1/accounts/$CHILD_ID/activities?page=1&limit=25" \
  -H "Authorization: Bearer test-account-manager-token"
```

**Expected**: `data` array contains entries with `source: "ACCOUNT_NOTE"` and any `source: "CONTACT_ACTIVITY"` from linked contacts.

### 3.4 Engagement score in account detail

```bash
curl http://localhost:3000/api/v1/accounts/$CHILD_ID \
  -H "Authorization: Bearer test-account-manager-token"
```

**Expected**: Response includes `engagement_score` ("HIGH"/"MEDIUM"/"LOW") and `days_since_last_interaction`.

---

## Scenario 4: Account Documents (US4)

### 4.1 Upload a document

```bash
curl -X POST http://localhost:3000/api/v1/accounts/$CHILD_ID/documents \
  -H "Authorization: Bearer test-account-manager-token" \
  -F "file=@/path/to/contract.pdf" \
  -F "document_type=CONTRACT" \
  -F "version_label=v1.0"
```

**Expected**: HTTP 201, document metadata object

### 4.2 Reject oversized file (>25 MB)

```bash
# Create a 26 MB test file
dd if=/dev/zero bs=1M count=26 of=/tmp/big.pdf
curl -X POST http://localhost:3000/api/v1/accounts/$CHILD_ID/documents \
  -H "Authorization: Bearer test-account-manager-token" \
  -F "file=@/tmp/big.pdf" \
  -F "document_type=OTHER"
```

**Expected**: HTTP 413 `FILE_TOO_LARGE`

### 4.3 Download document

```bash
curl -O -J http://localhost:3000/api/v1/accounts/$CHILD_ID/documents/<doc-uuid>/download \
  -H "Authorization: Bearer test-sales-executive-token"
```

**Expected**: HTTP 200, file downloaded with correct filename

### 4.4 SE cannot delete document

```bash
curl -X DELETE http://localhost:3000/api/v1/accounts/$CHILD_ID/documents/<doc-uuid> \
  -H "Authorization: Bearer test-sales-executive-token"
```

**Expected**: HTTP 403 `FORBIDDEN`

### 4.5 Admin deletes document

```bash
curl -X DELETE http://localhost:3000/api/v1/accounts/$CHILD_ID/documents/<doc-uuid> \
  -H "Authorization: Bearer test-admin-token"
```

**Expected**: HTTP 204

---

## Scenario 5: Audit Log

```bash
# View audit log after status change
curl http://localhost:3000/api/v1/accounts/<uuid>/audit-log \
  -H "Authorization: Bearer test-admin-token"
```

**Expected**: Entries listing every field changed since account creation; at minimum `status` field change is present.

---

## Running Contract Tests

```bash
cd backend
NODE_ENV=test npx jest tests/contract/accounts-create.test.ts --runInBand
NODE_ENV=test npx jest tests/contract/accounts-hierarchy.test.ts --runInBand
NODE_ENV=test npx jest tests/contract/accounts-documents.test.ts --runInBand
```

**Expected**: All contract tests pass (green).

## Running All Account Tests

```bash
cd backend
NODE_ENV=test npx jest tests/contract/accounts-*.test.ts tests/integration/account-*.test.ts tests/unit/account-*.test.ts --runInBand
```

**Expected**: All pass, coverage ≥ 80%.
