# Research: Account Management

**Date**: 2026-06-16 | **Plan**: [plan.md](plan.md)

All technical decisions below are resolved; no NEEDS CLARIFICATION items remain.

---

## Decision 1: File Storage Backend (Phase 1)

**Decision**: Local disk storage (`uploads/accounts/` under the backend working directory) for Phase 1.
**Rationale**: Simplest approach; avoids cloud storage dependencies for Phase 1 MVP. Files are served via Express static middleware or a dedicated download endpoint. Multer handles multipart upload with a 25 MB size limit enforced at middleware before any disk write.
**Alternatives considered**:
- AWS S3 / MinIO — preferred for Phase 2; requires IAM credentials and region configuration; data residency in India met by `ap-south-1` (Mumbai) region.
- Database BLOBs — rejected; large binary data in PostgreSQL degrades performance and increases backup size.
**Phase 2 migration path**: Replace local `multer.diskStorage` with `multer-s3` or a custom storage engine; no service-layer changes required.

---

## Decision 2: Hierarchy Storage & Retrieval

**Decision**: Self-referencing `parent_account_id UUID REFERENCES accounts(id)` column on the `accounts` table. Hierarchy traversal via PostgreSQL recursive CTE (`WITH RECURSIVE`).
**Rationale**: Simple schema; recursive CTEs are standard PostgreSQL and performant up to 5 levels. A closure-table approach would be faster for deep trees but adds schema complexity not warranted at 5-level max.
**Alternatives considered**:
- Materialized path (ltree) — viable but requires PostgreSQL extension; recursive CTE is extension-free and sufficient for Phase 1.
- Closure table — excellent for arbitrary-depth queries but overkill; adds a second table and dual-write logic.
**Circular reference detection**: Before setting `parent_account_id`, the service traverses ancestors of the proposed parent using the recursive CTE. If the target account's `id` appears in the ancestor chain, the operation is rejected with HTTP 400 `CIRCULAR_REFERENCE`.

---

## Decision 3: Engagement Score Computation

**Decision**: Computed on-read (per request) for Phase 1 by counting `contact_activities` rows for all contacts linked via `contact_account_links` where `occurred_at >= NOW() - INTERVAL '30 days'`. Score: HIGH ≥ 5, MEDIUM 2–4, LOW 0–1.
**Rationale**: Simple, always-current; no background job required. At Phase 1 scale (≤ 50k accounts, ≤ 500 activities per account) this is < 5ms per query with appropriate indexes.
**Alternatives considered**:
- Pre-computed score column updated by Bull job — preferred for Phase 2 at scale; avoids per-request aggregation.
- Materialized view refreshed on schedule — viable but adds operational complexity.

---

## Decision 4: Document Metadata Storage

**Decision**: `account_documents` table stores file name, document type enum, version label, file size, storage path (relative to upload root), uploaded_by (user UUID), uploaded_at. Files are not stored in the database; only the path.
**Rationale**: Keeps database rows small; files on disk (Phase 1) or object storage (Phase 2). The storage path is the single source of truth for locating the file; the download endpoint resolves the absolute path at request time.
**Allowed MIME types**: `application/pdf`, `application/vnd.openxmlformats-officedocument.wordprocessingml.document` (DOCX), `application/vnd.openxmlformats-officedocument.spreadsheetml.sheet` (XLSX), `image/png`, `image/jpeg`. Rejected uploads return HTTP 422 `INVALID_FILE_TYPE`.

---

## Decision 5: Account Audit Log

**Decision**: A dedicated `account_audit_log` table (`id, account_id, changed_by, changed_at, field_name, old_value, new_value`) captures every field-level change on create, update, and archive. The service layer writes audit rows inside the same database transaction as the account write.
**Rationale**: Constitution Principle I mandates 100% audit coverage. A separate audit table (vs. an event store or JSON column) enables efficient querying by field name and date range.
**Alternatives considered**:
- JSON diff column on accounts — simpler but harder to query by field; rejected.
- Application-level event bus — deferred to Phase 2 (event-driven architecture).

---

## Decision 6: multer Integration

**Decision**: `multer` npm package (already available in Node.js ecosystem) used as Express middleware. `memoryStorage()` used for validation pass (size + MIME check), then written to disk via `fs.writeFileSync` with a UUID-based filename to avoid collisions.
**Rationale**: Prevents any partial file reaching disk before validation. UUID filename avoids path-traversal and collision issues.
**File size enforcement**: `multer({ limits: { fileSize: 25 * 1024 * 1024 } })` — multer returns HTTP 413 on oversize, which the error handler maps to a user-friendly message.

---

## Resolved: contact_account_links Already Exists

The junction table `contact_account_links` was created in migration 006 (Contact Management module). This plan adds a foreign key dependency: the `accounts` migration (010) must run before the `contact_account_links` table is used with real account UUIDs. The migration order already handles this (010 → existing 006 references accounts by UUID with deferred FK or no FK — confirmed: 006 stores `account_id UUID NOT NULL` without a DB-level FK to allow account creation post-contact-creation). No schema changes needed.
