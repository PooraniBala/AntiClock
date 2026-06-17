# API Contracts: Contact Management

**Base path**: `/api/v1/contacts`
**Auth**: Bearer JWT required on all endpoints
**Content-Type**: `application/json`

---

## Contacts

### POST /api/v1/contacts
Create a new contact.

**Roles**: Sales Executive, Account Manager, CRM Admin

**Request Body**:
```json
{
  "first_name": "Priya",
  "last_name": "Nair",
  "email": "priya.nair@techcorp.com",
  "phone": "+919876543210",
  "designation": "CTO",
  "linkedin_url": "https://linkedin.com/in/priyanair",
  "timezone": "Asia/Kolkata",
  "notes": "Met at DevConf 2026"
}
```

**Validation**: `first_name`, `last_name`, `email` required. `email` RFC 5322. Duplicate check on `lower(email)`.

**Responses**:
| Status | Meaning | Body |
|---|---|---|
| 201 | Created | `{ "id": "uuid", "email": "...", "status": "ACTIVE" }` |
| 409 | Duplicate email | `{ "error": "DUPLICATE_CONTACT", "existing_id": "uuid", "merge_url": "..." }` |
| 422 | Validation error | `{ "error": "VALIDATION_ERROR", "fields": { ... } }` |
| 403 | Forbidden | `{ "error": "FORBIDDEN" }` |

---

### GET /api/v1/contacts
List contacts with search and filters.

**Roles**: All authenticated users

**Query Parameters**:
| Param | Type | Default | Description |
|---|---|---|---|
| search | string | — | Full-text search: name, email, designation |
| account_id | uuid | — | Filter by linked account |
| role_tag | string | — | Filter by role tag |
| status | string | ACTIVE | ACTIVE or ARCHIVED |
| page | integer | 1 | Pagination page |
| limit | integer | 25 | Max 100 |
| sort | string | created_at:desc | Sort field and direction |

**Response 200**:
```json
{
  "data": [
    {
      "id": "uuid",
      "first_name": "Priya",
      "last_name": "Nair",
      "email": "priya.nair@techcorp.com",
      "designation": "CTO",
      "status": "ACTIVE",
      "accounts": [{ "id": "uuid", "name": "TechCorp", "role_tag": "DECISION_MAKER" }],
      "created_at": "2026-06-16T10:00:00Z"
    }
  ],
  "meta": { "page": 1, "limit": 25, "total": 84, "total_pages": 4 }
}
```

---

### GET /api/v1/contacts/:id
Get full contact detail.

**Roles**: All authenticated users

**Response 200**:
```json
{
  "id": "uuid",
  "first_name": "Priya",
  "last_name": "Nair",
  "email": "priya.nair@techcorp.com",
  "phone": "+919876543210",
  "designation": "CTO",
  "linkedin_url": "https://linkedin.com/in/priyanair",
  "timezone": "Asia/Kolkata",
  "notes": "Met at DevConf 2026",
  "status": "ACTIVE",
  "source": "MANUAL",
  "accounts": [{ "id": "uuid", "name": "TechCorp", "role_tag": "DECISION_MAKER" }],
  "created_by": "uuid",
  "created_at": "2026-06-16T10:00:00Z",
  "updated_at": "2026-06-16T10:00:00Z"
}
```

| Status | Meaning |
|---|---|
| 200 | Success |
| 404 | Not found |

---

### PATCH /api/v1/contacts/:id
Update contact fields (partial update).

**Roles**: Sales Executive (own contacts), Account Manager (own contacts), CRM Admin (all)

**Request Body** (send only changed fields):
```json
{ "designation": "VP Engineering", "timezone": "Asia/Dubai" }
```

**Responses**:
| Status | Meaning |
|---|---|
| 200 | Updated; returns full contact |
| 403 | Forbidden |
| 404 | Not found |

---

### DELETE /api/v1/contacts/:id
Archive a contact (soft delete — sets status = ARCHIVED).

**Roles**: CRM Admin only

**Response 200**: `{ "id": "uuid", "status": "ARCHIVED" }`

---

### POST /api/v1/contacts/:id/merge
Merge a duplicate contact into a target contact.

**Roles**: Sales Executive, Account Manager, CRM Admin

**Request Body**: `{ "target_contact_id": "uuid" }`

**Behaviour**:
- All activities from source are re-linked to target
- All account links from source merged into target (dedup by account_id)
- All tasks from source re-assigned to target
- Source contact archived with reference note

**Responses**:
| Status | Meaning |
|---|---|
| 200 | Merge complete; returns target contact |
| 400 | Source and target are the same |
| 404 | Source or target not found |

---

## Contact-Account Links

### POST /api/v1/contacts/:id/accounts
Link a contact to an account with a role tag.

**Roles**: Sales Executive, Account Manager, CRM Admin

**Request Body**:
```json
{ "account_id": "uuid", "role_tag": "DECISION_MAKER" }
```

**Responses**:
| Status | Meaning |
|---|---|
| 201 | Linked |
| 409 | Already linked to this account |
| 422 | Invalid role_tag |

---

### PATCH /api/v1/contacts/:id/accounts/:accountId
Update role tag for an existing contact-account link.

**Request Body**: `{ "role_tag": "INFLUENCER" }`

**Responses**: 200 updated | 404 link not found

---

### DELETE /api/v1/contacts/:id/accounts/:accountId
Remove a contact-account link.

**Roles**: CRM Admin only

**Response**: 200 | 404

---

## Contact Activities

### GET /api/v1/contacts/:id/activities
Get paginated activity timeline for a contact.

**Query Parameters**: `page` (default 1), `limit` (default 25, max 100), `type` (filter by interaction_type)

**Response 200**:
```json
{
  "data": [
    {
      "id": "uuid",
      "interaction_type": "CALL",
      "actor": { "id": "uuid", "name": "Rep Name" },
      "occurred_at": "2026-06-16T09:00:00Z",
      "duration_minutes": 30,
      "outcome": "Interested in AMS",
      "detail": "Discussed Q3 renewal options",
      "created_at": "2026-06-16T09:05:00Z"
    }
  ],
  "meta": { "page": 1, "limit": 25, "total": 48 }
}
```

---

### POST /api/v1/contacts/:id/activities
Log a new interaction against a contact.

**Roles**: Sales Executive, Account Manager, CRM Admin

**Request Body**:
```json
{
  "interaction_type": "CALL",
  "occurred_at": "2026-06-16T09:00:00Z",
  "duration_minutes": 30,
  "outcome": "Interested in AMS",
  "detail": "Full notes here"
}
```

**Validation**: `interaction_type` and `occurred_at` required. `duration_minutes` required for CALL and MEETING.

**Response 201**: `{ "id": "uuid", "interaction_type": "CALL", "occurred_at": "..." }`

---

## Contact Tasks

### GET /api/v1/contacts/:id/tasks
List tasks for a contact.

**Query Parameters**: `status` (OPEN/OVERDUE/COMPLETE/all), `page`, `limit`

**Response 200**:
```json
{
  "data": [
    {
      "id": "uuid",
      "title": "Send proposal",
      "due_date": "2026-06-20T17:00:00Z",
      "priority": "HIGH",
      "assignee": { "id": "uuid", "name": "Rep Name" },
      "status": "OPEN",
      "completed_at": null
    }
  ],
  "meta": { "total": 5 }
}
```

---

### POST /api/v1/contacts/:id/tasks
Create a task linked to a contact.

**Roles**: Sales Executive, Account Manager, CRM Admin

**Request Body**:
```json
{
  "title": "Send proposal",
  "description": "Include AMS pricing tier",
  "due_date": "2026-06-20T17:00:00Z",
  "priority": "HIGH",
  "assignee_id": "uuid"
}
```

**Validation**: `title`, `due_date` required. `due_date` must be in the future.

**Response 201**: `{ "id": "uuid", "status": "OPEN", "due_date": "..." }`

---

### PATCH /api/v1/contacts/:id/tasks/:taskId
Update task (mark complete, reassign, change due date).

**Request Body** (partial):
```json
{ "status": "COMPLETE" }
```

**Response 200**: Full task object with `completed_at` populated if status = COMPLETE.

---

### DELETE /api/v1/contacts/:id/tasks/:taskId
Delete an open task (not a completed task).

**Roles**: Task creator or CRM Admin

**Response**: 200 | 403 | 404

---

## My Task Queue

### GET /api/v1/my/tasks
Return all OPEN and OVERDUE tasks assigned to the calling user across all contacts.

**Query Parameters**: `priority`, `status`, `page`, `limit`

**Response 200**: Same shape as contact tasks list, with `contact` summary embedded.

---

## Unmatched Emails (CRM Admin only)

### GET /api/v1/unmatched-emails
List unmatched auto-log emails pending review.

### PATCH /api/v1/unmatched-emails/:id
Mark as reviewed or manually link to a contact.

**Request Body**: `{ "contact_id": "uuid" }` (links email and creates EMAIL_AUTO_LOGGED activity) or `{ "dismissed": true }`

---

## Auto-log Webhook (Internal)

### POST /api/v1/contacts/email-webhook
Receives email events from Gmail/Outlook integration (Phase 2 activation).

**Auth**: Webhook secret header `X-Webhook-Secret`

**Request Body**:
```json
{
  "from": "client@company.com",
  "to": "rep@crm.internal",
  "subject": "Re: Proposal",
  "received_at": "2026-06-16T10:00:00Z",
  "body_preview": "First 500 chars..."
}
```

**Behaviour**: Matches `from` or `to` against `contacts.email`. If matched → creates `EMAIL_AUTO_LOGGED` activity. If unmatched → inserts into `unmatched_emails`.

**Response**: 202 (always — webhook must not block email delivery)

---

## Error Response Shape

```json
{ "error": "ERROR_CODE", "message": "Human-readable description", "details": {} }
```

Common codes: `DUPLICATE_CONTACT`, `VALIDATION_ERROR`, `FORBIDDEN`, `NOT_FOUND`, `INVALID_ROLE_TAG`, `ALREADY_LINKED`.
