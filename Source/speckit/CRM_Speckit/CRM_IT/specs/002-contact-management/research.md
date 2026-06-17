# Research: Contact Management

**Date**: 2026-06-16
**Feature**: 002-contact-management
**Stack**: Node.js + TypeScript, Express.js, PostgreSQL 15+, React 18 + TypeScript, Jest + Supertest
**Builds on**: 001-lead-management (shared middleware, auth, RBAC, DB pool, Bull queues)

---

## Decision Log

### 1. Duplicate Contact Detection

**Decision**: Exact match on normalised email (lowercase, trimmed) as primary dedup key — same strategy as Lead Management. Detection runs synchronously on single contact creation. For lead conversion, duplicate check fires before creating a new contact; if match found, user is prompted to merge or link the existing contact.

**Rationale**: Consistent with Lead dedup approach (research/001). Email is the most reliable unique identifier for B2B contacts.

**Alternatives considered**: Phone + name fuzzy match — too many false positives in enterprise contexts.

---

### 2. Contact-Account Relationship (Many-to-Many)

**Decision**: Junction table `contact_account_links` with composite PK (contact_id, account_id). Role tag stored on the junction row, not on the contact. A contact with no account links is valid.

**Rationale**: A contact can legitimately hold a relationship with multiple accounts (e.g., a consultant). Role tag is relationship-specific, not global to the contact.

**Alternatives considered**: Single `account_id` FK on contacts — too restrictive; breaks when a contact moves companies or consults for multiple clients.

---

### 3. Activity Log Immutability

**Decision**: `contact_activities` is append-only. No UPDATE or DELETE permitted at the application layer. Corrections require a new entry with an amendment note. PostgreSQL row-level security (RLS) policy on the table: deny UPDATE and DELETE for the application role.

**Rationale**: Aligns with Constitution Principle I (immutable audit trail). Mirrors the same pattern used in `lead_activities`.

**Alternatives considered**: Soft-delete with `deleted_at` — still mutable; violates the audit principle.

---

### 4. Task Overdue Alert Mechanism

**Decision**: Bull scheduled job runs every 15 minutes. Queries `contact_tasks` for records where `due_date < now()` and `status = OPEN`. For each match, creates an in-app notification record and updates task status to `OVERDUE`. Frontend polls for unread notifications on a 60-second interval in Phase 1 (WebSocket push in Phase 2).

**Rationale**: 15-minute polling satisfies SC-006 ("within 15 minutes"). Polling is simpler than WebSocket for Phase 1 and avoids long-lived connection management.

**Alternatives considered**: Real-time WebSocket push — deferred to Phase 2. DB trigger — would bypass Bull's retry/dead-letter handling.

---

### 5. Email Auto-Logging Architecture

**Decision**: The auto-log infrastructure (Gmail/Outlook webhook receiver + email matcher) is built in Phase 1 but remains dormant until the Integrations module (Phase 2) activates a mailbox connection. The `contact_activities` table supports `EMAIL_AUTO_LOGGED` as an interaction type. Unmatched emails go to `unmatched_emails` table; a `/api/v1/unmatched-emails` endpoint exposes them to CRM Admin.

**Rationale**: Building the infrastructure now avoids a schema migration in Phase 2. The Phase 1 endpoint accepts webhook payloads but returns early if no mailbox is configured, making it safe to deploy.

**Alternatives considered**: Build auto-log entirely in Phase 2 — creates a larger Phase 2 scope and risks a schema migration against live data.

---

### 6. Contact Search Strategy

**Decision**: PostgreSQL `tsvector` full-text search index on `(first_name, last_name, email, designation)`. Search query uses `plainto_tsquery`. Backed by a GIN index for sub-second performance at 50,000 contacts.

**Rationale**: Native PostgreSQL FTS avoids adding Elasticsearch for Phase 1. GIN index is optimal for text search. Satisfies SC-003 (<2s at 50k contacts).

**Alternatives considered**: ILIKE pattern matching — no index support for multi-column search at scale.

---

### 7. Reuse of Existing Infrastructure

**Decision**: Contact module reuses without modification: `src/middleware/auth.ts`, `src/middleware/rbac.ts`, `src/middleware/errorHandler.ts`, `src/db/knex.ts`, `src/config/queues.ts`. New module added at `src/modules/contacts/`.

**Rationale**: All shared infrastructure is already implemented and tested in 001-lead-management. Adding a parallel module structure keeps the codebase clean and avoids duplication.
