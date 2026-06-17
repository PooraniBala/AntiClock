# Data Model: Contact Management

**Date**: 2026-06-16
**Database**: PostgreSQL 15+

---

## Entities & Schema

### contacts

Primary record for an individual person.

| Column | Type | Constraints | Notes |
|---|---|---|---|
| id | UUID | PK, default gen_random_uuid() | |
| first_name | VARCHAR(100) | NOT NULL | |
| last_name | VARCHAR(100) | NOT NULL | |
| email | VARCHAR(255) | NOT NULL | Normalised lowercase; unique index |
| phone | VARCHAR(30) | NULLABLE | |
| designation | VARCHAR(150) | NULLABLE | Job title / role |
| linkedin_url | VARCHAR(500) | NULLABLE | |
| timezone | VARCHAR(80) | NULLABLE | IANA timezone string e.g. Asia/Kolkata |
| notes | TEXT | NULLABLE | Free-form notes |
| status | VARCHAR(20) | NOT NULL, default 'ACTIVE' | Enum: ACTIVE, ARCHIVED |
| source | VARCHAR(20) | NOT NULL, default 'MANUAL' | Enum: MANUAL, CONVERTED |
| created_by | UUID | NOT NULL | FK → users.id |
| created_at | TIMESTAMPTZ | NOT NULL, default now() | |
| updated_at | TIMESTAMPTZ | NOT NULL, default now() | |

**Indexes**:
- `idx_contacts_email` — unique index on `lower(email)`
- `idx_contacts_fts` — GIN index on `to_tsvector('english', first_name || ' ' || last_name || ' ' || email || ' ' || coalesce(designation,''))`
- `idx_contacts_created_at` — for time-range queries

---

### contact_account_links

Junction table — many-to-many between contacts and accounts.

| Column | Type | Constraints | Notes |
|---|---|---|---|
| contact_id | UUID | NOT NULL, FK → contacts.id | |
| account_id | UUID | NOT NULL | FK → accounts.id (Phase 1: stored as UUID, table created in Account Management module) |
| role_tag | VARCHAR(30) | NOT NULL | Enum: DECISION_MAKER, INFLUENCER, END_USER, TECHNICAL_POC |
| linked_at | TIMESTAMPTZ | NOT NULL, default now() | |
| linked_by | UUID | NOT NULL | FK → users.id |

**Primary Key**: (contact_id, account_id)

---

### contact_activities

Immutable append-only interaction log.

| Column | Type | Constraints | Notes |
|---|---|---|---|
| id | UUID | PK, default gen_random_uuid() | |
| contact_id | UUID | NOT NULL, FK → contacts.id | |
| actor_id | UUID | NOT NULL | FK → users.id |
| interaction_type | VARCHAR(30) | NOT NULL | Enum: EMAIL, CALL, MEETING, DEMO, NOTE, SITE_VISIT, EMAIL_AUTO_LOGGED |
| occurred_at | TIMESTAMPTZ | NOT NULL | When the interaction happened (user-supplied or system) |
| duration_minutes | INTEGER | NULLABLE | For CALL, MEETING |
| outcome | VARCHAR(255) | NULLABLE | Brief outcome summary |
| detail | TEXT | NULLABLE | Full notes |
| created_at | TIMESTAMPTZ | NOT NULL, default now() | Row creation time |

**Note**: No UPDATE or DELETE permitted (application layer + PG RLS policy).

**Index**: `idx_contact_activities_contact_id` on `(contact_id, occurred_at DESC)`

---

### contact_tasks

Tasks and reminders linked to a contact.

| Column | Type | Constraints | Notes |
|---|---|---|---|
| id | UUID | PK, default gen_random_uuid() | |
| contact_id | UUID | NOT NULL, FK → contacts.id | |
| title | VARCHAR(255) | NOT NULL | |
| description | TEXT | NULLABLE | |
| due_date | TIMESTAMPTZ | NOT NULL | |
| priority | VARCHAR(10) | NOT NULL, default 'MEDIUM' | Enum: HIGH, MEDIUM, LOW |
| assignee_id | UUID | NOT NULL | FK → users.id |
| status | VARCHAR(10) | NOT NULL, default 'OPEN' | Enum: OPEN, OVERDUE, COMPLETE |
| completed_at | TIMESTAMPTZ | NULLABLE | |
| created_by | UUID | NOT NULL | FK → users.id |
| created_at | TIMESTAMPTZ | NOT NULL, default now() | |
| updated_at | TIMESTAMPTZ | NOT NULL, default now() | |

**Indexes**:
- `idx_contact_tasks_contact_id` on `(contact_id, due_date ASC)`
- `idx_contact_tasks_assignee_open` on `(assignee_id, status)` WHERE status IN ('OPEN','OVERDUE')

**State Transitions**:
```
OPEN → OVERDUE  (system, via Bull job when due_date < now())
OPEN → COMPLETE (user action)
OVERDUE → COMPLETE (user action)
```

---

### unmatched_emails

Emails received from the auto-log webhook that could not be matched to a contact.

| Column | Type | Constraints | Notes |
|---|---|---|---|
| id | UUID | PK, default gen_random_uuid() | |
| from_address | VARCHAR(255) | NOT NULL | |
| to_address | VARCHAR(255) | NOT NULL | |
| subject | VARCHAR(500) | NULLABLE | |
| received_at | TIMESTAMPTZ | NOT NULL | |
| raw_preview | TEXT | NULLABLE | First 500 chars of body |
| reviewed_by | UUID | NULLABLE | FK → users.id |
| reviewed_at | TIMESTAMPTZ | NULLABLE | |

---

## Relationships Summary

```
users ──< contacts (created_by)
contacts ──< contact_account_links >── accounts
contacts ──< contact_activities
contacts ──< contact_tasks
users ──< contact_tasks (assignee_id)
users ──< contact_tasks (created_by)
```

---

## Validation Rules

| Entity | Field | Rule |
|---|---|---|
| Contact | email | RFC 5322; normalised to lowercase before storage |
| Contact | timezone | Must be a valid IANA timezone string |
| Contact | linkedin_url | Must start with https://linkedin.com or https://www.linkedin.com if provided |
| ContactAccountLink | role_tag | Must be one of: DECISION_MAKER, INFLUENCER, END_USER, TECHNICAL_POC |
| ContactTask | due_date | Must be a future date/time at creation |
| ContactTask | priority | Must be HIGH, MEDIUM, or LOW |
| ContactActivity | interaction_type | Must be one of the 7 defined types |
| ContactActivity | duration_minutes | Required when interaction_type is CALL or MEETING; min 1 |
