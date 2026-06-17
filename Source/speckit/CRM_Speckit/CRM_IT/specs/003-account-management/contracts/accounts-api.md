# API Contracts: Account Management

**Base URL**: `/api/v1`
**Auth**: `Authorization: Bearer <token>` required on all endpoints unless noted.
**Roles**: SALES_EXECUTIVE (SE), ACCOUNT_MANAGER (AM), CRM_ADMIN (ADMIN)

---

## Account CRUD

### POST /accounts
Create a new account.

**Roles allowed**: SE, AM, ADMIN

**Request body**:
```json
{
  "name": "Infosys Ltd",
  "industry": "IT Services",
  "account_type": "CUSTOMER",
  "website": "https://infosys.com",
  "billing_street": "Electronics City",
  "billing_city": "Bengaluru",
  "billing_state": "Karnataka",
  "billing_country": "India",
  "billing_postal_code": "560100",
  "employee_count": 300000,
  "annual_revenue": 15000000000.00,
  "owner_id": "uuid-of-owner-user",
  "parent_account_id": null,
  "source": "DIRECT",
  "converted_from_lead_id": null
}
```

**Response 201**:
```json
{
  "id": "uuid",
  "name": "Infosys Ltd",
  "status": "ACTIVE",
  "account_type": "CUSTOMER",
  "created_at": "2026-06-16T10:00:00Z",
  "duplicate_warning": false
}
```

**Response 400** `INVALID_INPUT` — validation failure
**Response 409** `DUPLICATE_NAME_WARNING` — exact name match exists (non-blocking; duplicate_warning=true in 201 instead)

> Note: Duplicate name is a warning only. The 201 response includes `"duplicate_warning": true` when an exact name match exists. No 409 is returned.

---

### GET /accounts
List accounts with search and filter.

**Roles allowed**: SE, AM, ADMIN

**Query params**:
| Param | Type | Default | Notes |
|---|---|---|---|
| q | string | — | Full-text search on name, industry, type |
| account_type | enum | — | Filter: PROSPECT/CUSTOMER/PARTNER/VENDOR |
| status | enum | ACTIVE | Filter: ACTIVE/INACTIVE/CHURNED |
| owner_id | uuid | — | Filter by owner |
| page | integer | 1 | |
| limit | integer | 25 | Max 100 |

**Response 200**:
```json
{
  "data": [
    {
      "id": "uuid",
      "name": "Infosys Ltd",
      "industry": "IT Services",
      "account_type": "CUSTOMER",
      "status": "ACTIVE",
      "owner_id": "uuid",
      "created_at": "2026-06-16T10:00:00Z"
    }
  ],
  "total": 142,
  "page": 1,
  "limit": 25
}
```

---

### GET /accounts/:id
Get account detail.

**Roles allowed**: SE, AM, ADMIN

**Response 200**:
```json
{
  "id": "uuid",
  "name": "Infosys Ltd",
  "industry": "IT Services",
  "account_type": "CUSTOMER",
  "website": "https://infosys.com",
  "billing_street": "Electronics City",
  "billing_city": "Bengaluru",
  "billing_state": "Karnataka",
  "billing_country": "India",
  "billing_postal_code": "560100",
  "employee_count": 300000,
  "annual_revenue": 15000000000.00,
  "status": "ACTIVE",
  "source": "DIRECT",
  "converted_from_lead_id": null,
  "owner_id": "uuid",
  "parent_account_id": null,
  "engagement_score": "HIGH",
  "days_since_last_interaction": 3,
  "created_by": "uuid",
  "created_at": "2026-06-16T10:00:00Z",
  "updated_at": "2026-06-16T10:00:00Z",
  "archived_at": null
}
```

**Response 404** `ACCOUNT_NOT_FOUND`

---

### PATCH /accounts/:id
Update account fields.

**Roles allowed**: SE (own accounts only), AM, ADMIN

**Request body** (all fields optional):
```json
{
  "name": "Infosys Limited",
  "industry": "IT Services & Consulting",
  "website": "https://infosys.com",
  "employee_count": 320000,
  "annual_revenue": 16000000000.00
}
```

**Response 200**: Updated account object (same as GET /accounts/:id)
**Response 403** `FORBIDDEN` — SE attempting to edit another user's account
**Response 404** `ACCOUNT_NOT_FOUND`

---

### PATCH /accounts/:id/status
Change account status.

**Roles allowed**: ADMIN only for CHURNED; AM/ADMIN for ACTIVE↔INACTIVE

**Request body**:
```json
{ "status": "INACTIVE" }
```

**Response 200**: `{ "id": "uuid", "status": "INACTIVE" }`
**Response 400** `INVALID_TRANSITION` — e.g., CHURNED → ACTIVE
**Response 403** `FORBIDDEN` — SE or non-admin attempting CHURNED

---

### DELETE /accounts/:id
Archive an account (soft delete — sets archived_at).

**Roles allowed**: ADMIN only

**Response 204**: No content
**Response 400** `HAS_OPEN_OPPORTUNITIES` — account has linked open opportunities
**Response 403** `FORBIDDEN`
**Response 404** `ACCOUNT_NOT_FOUND`

---

### PATCH /accounts/:id/owner
Reassign account owner.

**Roles allowed**: AM, ADMIN

**Request body**:
```json
{ "owner_id": "uuid-of-new-owner" }
```

**Response 200**: `{ "id": "uuid", "owner_id": "new-uuid" }`
**Response 403** `FORBIDDEN`
**Response 404** `ACCOUNT_NOT_FOUND`

---

## Account Hierarchy

### PATCH /accounts/:id/parent
Set or remove parent account.

**Roles allowed**: AM, ADMIN

**Request body**:
```json
{ "parent_account_id": "uuid-of-parent" }
```
Send `null` to remove parent.

**Response 200**: `{ "id": "uuid", "parent_account_id": "uuid" }`
**Response 400** `CIRCULAR_REFERENCE` — proposed parent is a descendant of this account
**Response 404** `ACCOUNT_NOT_FOUND` or `PARENT_NOT_FOUND`

---

### GET /accounts/:id/hierarchy
Get full ancestor + descendant tree (up to 5 levels).

**Roles allowed**: SE, AM, ADMIN

**Response 200**:
```json
{
  "account_id": "uuid",
  "ancestors": [
    { "id": "uuid-grandparent", "name": "Global Corp", "level": -2 },
    { "id": "uuid-parent", "name": "APAC Division", "level": -1 }
  ],
  "children": [
    {
      "id": "uuid-child1", "name": "India Ops", "level": 1,
      "children": [
        { "id": "uuid-grandchild", "name": "Mumbai Office", "level": 2, "children": [] }
      ]
    }
  ]
}
```

---

## Account Notes

### POST /accounts/:id/notes
Add an account-level note (append-only).

**Roles allowed**: SE, AM, ADMIN

**Request body**:
```json
{ "content": "Renewal discussion scheduled for Q3." }
```

**Response 201**:
```json
{
  "id": "uuid",
  "account_id": "uuid",
  "author_id": "uuid",
  "content": "Renewal discussion scheduled for Q3.",
  "created_at": "2026-06-16T11:00:00Z"
}
```

---

### GET /accounts/:id/notes
List account notes (paginated, descending by created_at).

**Roles allowed**: SE, AM, ADMIN

**Query**: `page`, `limit` (default 25, max 100)

**Response 200**:
```json
{
  "data": [ { "id": "uuid", "author_id": "uuid", "content": "...", "created_at": "..." } ],
  "total": 12,
  "page": 1,
  "limit": 25
}
```

### DELETE /accounts/:id/notes/:noteId
**Response 405** `METHOD_NOT_ALLOWED` — notes are append-only.

### PUT /accounts/:id/notes/:noteId
**Response 405** `METHOD_NOT_ALLOWED` — notes are append-only.

---

## Account Activity Timeline

### GET /accounts/:id/activities
Aggregated timeline: contact activities + account notes, ordered by date descending.

**Roles allowed**: SE, AM, ADMIN

**Query**: `page`, `limit` (default 25, max 100)

**Response 200**:
```json
{
  "data": [
    {
      "source": "ACCOUNT_NOTE",
      "id": "uuid",
      "content": "Renewal discussion scheduled.",
      "author_id": "uuid",
      "occurred_at": "2026-06-16T11:00:00Z"
    },
    {
      "source": "CONTACT_ACTIVITY",
      "id": "uuid",
      "contact_id": "uuid",
      "contact_name": "Ravi Kumar",
      "interaction_type": "MEETING",
      "notes": "Demo meeting for new product.",
      "duration_minutes": 60,
      "occurred_at": "2026-06-15T14:00:00Z"
    }
  ],
  "total": 47,
  "page": 1,
  "limit": 25
}
```

---

## Account Documents

### POST /accounts/:id/documents
Upload a document (multipart/form-data).

**Roles allowed**: SE, AM, ADMIN

**Form fields**:
- `file` — binary file (PDF, DOCX, XLSX, PNG, JPG; max 25 MB)
- `document_type` — Contract / Proposal / SOW / NDA / Other
- `version_label` — string (optional, e.g., "v1.0")

**Response 201**:
```json
{
  "id": "uuid",
  "account_id": "uuid",
  "file_name": "contract-2026.pdf",
  "document_type": "CONTRACT",
  "version_label": "v1.0",
  "file_size": 204800,
  "mime_type": "application/pdf",
  "uploaded_by": "uuid",
  "uploaded_at": "2026-06-16T12:00:00Z"
}
```

**Response 413** `FILE_TOO_LARGE` — file exceeds 25 MB
**Response 422** `INVALID_FILE_TYPE` — unsupported MIME type

---

### GET /accounts/:id/documents
List documents for an account.

**Roles allowed**: SE, AM, ADMIN

**Response 200**:
```json
{
  "data": [
    {
      "id": "uuid",
      "file_name": "contract-2026.pdf",
      "document_type": "CONTRACT",
      "version_label": "v1.0",
      "file_size": 204800,
      "uploaded_by": "uuid",
      "uploaded_at": "2026-06-16T12:00:00Z"
    }
  ],
  "total": 3
}
```

---

### GET /accounts/:id/documents/:docId/download
Download a document file.

**Roles allowed**: SE, AM, ADMIN

**Response 200**: File binary with `Content-Disposition: attachment; filename="contract-2026.pdf"`
**Response 404** `DOCUMENT_NOT_FOUND`

---

### DELETE /accounts/:id/documents/:docId
Permanently delete a document.

**Roles allowed**: ADMIN only

**Response 204**: No content
**Response 403** `FORBIDDEN`
**Response 404** `DOCUMENT_NOT_FOUND`

---

## Account Audit Log

### GET /accounts/:id/audit-log
List field-change audit entries for an account.

**Roles allowed**: AM, ADMIN

**Query**: `page`, `limit` (default 25, max 100)

**Response 200**:
```json
{
  "data": [
    {
      "id": "uuid",
      "changed_by": "uuid",
      "changed_at": "2026-06-16T10:05:00Z",
      "field_name": "status",
      "old_value": "ACTIVE",
      "new_value": "INACTIVE"
    }
  ],
  "total": 8,
  "page": 1,
  "limit": 25
}
```

---

## Error Codes Reference

| Code | HTTP | Meaning |
|---|---|---|
| INVALID_INPUT | 400 | Zod validation failure |
| CIRCULAR_REFERENCE | 400 | Parent-child cycle detected |
| INVALID_TRANSITION | 400 | Invalid status change |
| HAS_OPEN_OPPORTUNITIES | 400 | Cannot archive with open opps |
| UNAUTHORIZED | 401 | Missing/invalid Bearer token |
| FORBIDDEN | 403 | Insufficient role |
| ACCOUNT_NOT_FOUND | 404 | Account UUID not found |
| PARENT_NOT_FOUND | 404 | Parent account UUID not found |
| DOCUMENT_NOT_FOUND | 404 | Document UUID not found |
| METHOD_NOT_ALLOWED | 405 | Attempt to mutate append-only resource |
| VALIDATION_ERROR | 422 | Field-level Zod errors |
| INVALID_FILE_TYPE | 422 | Unsupported MIME type |
| FILE_TOO_LARGE | 413 | Upload exceeds 25 MB |
| INTERNAL_ERROR | 500 | Unexpected server error |
