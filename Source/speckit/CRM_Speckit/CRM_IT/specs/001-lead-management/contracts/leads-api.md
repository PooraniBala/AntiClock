# API Contracts: Lead Management

**Base path**: `/api/v1/leads`
**Auth**: Bearer JWT required on all endpoints
**Content-Type**: `application/json`

---

## Endpoints

### POST /api/v1/leads
Create a new lead (manual entry or programmatic capture).

**Roles**: Sales Executive, Marketing Team, CRM Admin

**Request Body**:
```json
{
  "first_name": "Ravi",
  "last_name": "Kumar",
  "email": "ravi.kumar@acmecorp.com",
  "phone": "+919876543210",
  "company_name": "Acme Corp",
  "job_title": "IT Manager",
  "lead_source": "MANUAL",
  "utm_params": {
    "source": "google",
    "medium": "cpc",
    "campaign": "q2-ams",
    "term": "managed services",
    "content": "banner-a"
  },
  "bant_budget": "10-50L INR",
  "bant_authority": "Decision Maker",
  "bant_need": "Need 24x7 infra support",
  "bant_timeline": "Q3 2026"
}
```

**Validation**:
- `first_name`, `last_name`, `email`, `company_name`, `lead_source` — required
- `email` — RFC 5322 format; duplicate check runs before insert
- `lead_source` — one of: `WEB_FORM`, `EMAIL`, `LINKEDIN`, `REFERRAL`, `MANUAL`

**Responses**:

| Status | Meaning | Body |
|---|---|---|
| 201 | Lead created | `{ "id": "uuid", "lead_score": 0, "qualification_stage": "NEW", "assigned_to": "uuid or null" }` |
| 409 | Duplicate detected | `{ "error": "DUPLICATE_LEAD", "existing_id": "uuid", "merge_url": "/api/v1/leads/uuid/merge" }` |
| 422 | Validation error | `{ "error": "VALIDATION_ERROR", "fields": { "email": "Invalid format" } }` |
| 403 | Insufficient role | `{ "error": "FORBIDDEN" }` |

---

### GET /api/v1/leads
List leads. Defaults to leads assigned to the calling user. Admins/Managers see all.

**Roles**: All authenticated users (scoped by role)

**Query Parameters**:
| Param | Type | Default | Description |
|---|---|---|---|
| stage | string | (all) | Filter by qualification_stage |
| assigned_to | uuid | (self) | Filter by assigned rep (admin only) |
| source | string | (all) | Filter by lead_source |
| search | string | — | Full-text search on name, email, company |
| page | integer | 1 | Pagination page |
| limit | integer | 25 | Records per page (max 100) |
| sort | string | created_at:desc | Sort field and direction |

**Response 200**:
```json
{
  "data": [
    {
      "id": "uuid",
      "first_name": "Ravi",
      "last_name": "Kumar",
      "email": "ravi.kumar@acmecorp.com",
      "company_name": "Acme Corp",
      "lead_source": "MANUAL",
      "qualification_stage": "MQL",
      "lead_score": 72,
      "assigned_to": { "id": "uuid", "name": "Sales Rep Name" },
      "status": "ACTIVE",
      "created_at": "2026-06-16T10:00:00Z",
      "updated_at": "2026-06-16T12:00:00Z"
    }
  ],
  "meta": {
    "page": 1,
    "limit": 25,
    "total": 142,
    "total_pages": 6
  }
}
```

---

### GET /api/v1/leads/:id
Get full lead detail including BANT, UTM, score, and activity summary.

**Roles**: Assigned rep (own lead), Sales Manager, CRM Admin

**Response 200**:
```json
{
  "id": "uuid",
  "first_name": "Ravi",
  "last_name": "Kumar",
  "email": "ravi.kumar@acmecorp.com",
  "phone": "+919876543210",
  "company_name": "Acme Corp",
  "job_title": "IT Manager",
  "lead_source": "MANUAL",
  "utm_params": { "source": "google", "medium": "cpc", "campaign": "q2-ams" },
  "assigned_to": { "id": "uuid", "name": "Rep Name" },
  "qualification_stage": "MQL",
  "lead_score": 72,
  "bant": {
    "budget": "10-50L INR",
    "authority": "Decision Maker",
    "need": "Need 24x7 infra support",
    "timeline": "Q3 2026"
  },
  "status": "ACTIVE",
  "converted": false,
  "converted_account_id": null,
  "converted_contact_id": null,
  "converted_opportunity_id": null,
  "created_at": "2026-06-16T10:00:00Z",
  "updated_at": "2026-06-16T12:00:00Z"
}
```

| Status | Meaning |
|---|---|
| 200 | Success |
| 403 | Not authorised to view this lead |
| 404 | Lead not found |

---

### PATCH /api/v1/leads/:id
Update lead fields. Stage transitions validated server-side.

**Roles**: Assigned rep (own lead), CRM Admin

**Request Body** (partial update — send only changed fields):
```json
{
  "qualification_stage": "SQL",
  "bant_timeline": "Q4 2026",
  "assigned_to": "new-rep-uuid"
}
```

**Responses**:

| Status | Meaning |
|---|---|
| 200 | Updated; returns full lead object |
| 400 | Invalid stage transition |
| 403 | Insufficient permission |
| 404 | Lead not found |

---

### POST /api/v1/leads/:id/convert
Convert a lead to Account, Contact, and Opportunity.

**Roles**: Sales Executive (own lead), CRM Admin

**Request Body**:
```json
{
  "account_name": "Acme Corp",
  "existing_account_id": null,
  "contact_first_name": "Ravi",
  "contact_last_name": "Kumar",
  "contact_email": "ravi.kumar@acmecorp.com",
  "opportunity_name": "Acme Corp - AMS Deal",
  "opportunity_value": 2500000
}
```

**Validation**:
- Lead `qualification_stage` MUST be `SQL` before conversion is allowed.
- If `existing_account_id` is provided, no new Account is created.

**Response 201**:
```json
{
  "lead_id": "uuid",
  "account_id": "uuid",
  "contact_id": "uuid",
  "opportunity_id": "uuid",
  "converted_at": "2026-06-16T14:00:00Z"
}
```

| Status | Meaning |
|---|---|
| 201 | Conversion successful |
| 400 | Lead not in SQL stage |
| 409 | Duplicate account detected (returns `suggested_account_id`) |
| 403 | Insufficient permission |

---

### POST /api/v1/leads/:id/merge
Merge a duplicate lead into an existing target lead.

**Roles**: Sales Executive, CRM Admin

**Request Body**:
```json
{
  "target_lead_id": "uuid-of-lead-to-keep"
}
```

**Behaviour**:
- All activities from the source lead are re-linked to the target lead.
- Source lead is archived with `status = ARCHIVED` and a note referencing the merge.
- Immutable activity log entry created on both leads.

**Responses**:

| Status | Meaning |
|---|---|
| 200 | Merge complete; returns target lead |
| 400 | Source and target are the same lead |
| 403 | Insufficient permission |
| 404 | Source or target not found |

---

### GET /api/v1/leads/kanban
Kanban board data — leads grouped by stage with pagination per column.

**Roles**: All authenticated users (scoped by role)

**Query Parameters**:
| Param | Type | Default |
|---|---|---|
| assigned_to | uuid | self |
| limit_per_stage | integer | 25 |
| page_per_stage | integer | 1 |

**Response 200**:
```json
{
  "stages": {
    "NEW":         { "total": 34, "leads": [ /* up to limit_per_stage lead summaries */ ] },
    "MQL":         { "total": 21, "leads": [ ] },
    "SQL":         { "total": 8,  "leads": [ ] },
    "UNQUALIFIED": { "total": 5,  "leads": [ ] }
  }
}
```

---

### GET /api/v1/leads/unassigned
List leads in the Unassigned queue. CRM Admin only.

**Roles**: CRM Admin

**Response**: Same shape as `GET /api/v1/leads` with `assigned_to = null`.

---

### POST /api/v1/leads/import
Bulk import leads from CSV (LinkedIn export format or CRM template).

**Roles**: Marketing Team, CRM Admin

**Request**: `multipart/form-data`, field `file` (CSV, max 10,000 rows, max 10MB).

**Response 202** (async processing):
```json
{
  "import_job_id": "uuid",
  "status": "QUEUED",
  "status_url": "/api/v1/leads/import/uuid/status"
}
```

### GET /api/v1/leads/import/:job_id/status
Poll import job status.

**Response 200**:
```json
{
  "import_job_id": "uuid",
  "status": "COMPLETED",
  "total_rows": 250,
  "imported": 238,
  "duplicates": 10,
  "errors": 2,
  "error_report_url": "/api/v1/leads/import/uuid/errors"
}
```

---

### GET /api/v1/leads/:id/activities
Get full activity log for a lead.

**Roles**: Assigned rep, Sales Manager, CRM Admin

**Response 200**:
```json
{
  "data": [
    {
      "id": "uuid",
      "action_type": "STAGE_CHANGED",
      "actor": { "id": "uuid", "name": "Rep Name" },
      "previous_value": "MQL",
      "new_value": "SQL",
      "detail": null,
      "created_at": "2026-06-16T13:00:00Z"
    }
  ],
  "meta": { "total": 12 }
}
```

---

## Assignment Rules API

### GET /api/v1/lead-assignment-rules
### POST /api/v1/lead-assignment-rules
### PATCH /api/v1/lead-assignment-rules/:id
### DELETE /api/v1/lead-assignment-rules/:id

**Roles**: CRM Admin only

---

## Scoring Configuration API

### GET /api/v1/lead-scoring-config
### PUT /api/v1/lead-scoring-config
Replaces the full scoring configuration. Triggers async bulk recalculation.

**Roles**: CRM Admin only

**Request Body**:
```json
{
  "criteria": [
    { "criterion_key": "company_size", "criterion_label": "Company Size", "weight": 30,
      "value_map": { "Enterprise": 30, "Mid-Market": 20, "SMB": 10 } },
    { "criterion_key": "industry", "criterion_label": "Industry", "weight": 20,
      "value_map": { "BFSI": 20, "Healthcare": 18, "Retail": 10 } }
  ],
  "mql_threshold": 40,
  "sql_threshold": 70
}
```

**Response 200**: `{ "updated_at": "...", "recalculation_job_id": "uuid" }`

---

## Error Response Shape (all endpoints)

```json
{
  "error": "ERROR_CODE",
  "message": "Human-readable description",
  "details": { }
}
```

Common error codes: `VALIDATION_ERROR`, `DUPLICATE_LEAD`, `FORBIDDEN`, `NOT_FOUND`, `INVALID_STAGE_TRANSITION`, `CONVERSION_NOT_ALLOWED`.
