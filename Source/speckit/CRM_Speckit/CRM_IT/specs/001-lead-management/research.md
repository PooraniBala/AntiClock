# Research: Lead Management

**Date**: 2026-06-16
**Feature**: 001-lead-management
**Stack**: Node.js + TypeScript, Express.js, PostgreSQL, React + TypeScript, Jest

---

## Decision Log

### 1. Duplicate Lead Detection Strategy

**Decision**: Exact match on normalised email (lowercase, trimmed) as primary key; secondary fuzzy match on phone number (E.164 normalisation). Duplicates flagged synchronously on single-record creation; async batch job for bulk import.

**Rationale**: Email is the most reliable unique identifier for B2B leads. Phone normalisation handles international format variations. Async dedup during bulk import prevents timeouts on large batches.

**Alternatives considered**:
- Company name + first/last name fuzzy match: too many false positives in B2B (e.g., "John Smith at Acme" vs different contacts).
- ML-based dedup: overkill for Phase 1 with <10k leads.

---

### 2. Lead Scoring Engine Architecture

**Decision**: Rule-based scoring engine stored in PostgreSQL as a JSON configuration. Scoring runs as a PostgreSQL trigger on lead update + a scheduled background job (every 5 minutes) for bulk recalculation after config changes.

**Rationale**: A DB trigger ensures single-lead scores are always fresh. The 5-minute background job satisfies the SRS requirement (FR-014) for bulk recalculation after admin config changes without blocking the API.

**Alternatives considered**:
- Real-time full recalculation on every config save: too slow for 10,000 leads.
- External rules engine (Drools, etc.): unnecessary complexity for Phase 1 criteria set.

---

### 3. Auto-Assignment Rule Execution

**Decision**: Assignment rules evaluated server-side at lead creation time in priority order. Rule types: territory (region-based), service type (mapped from lead interest), round-robin (per-team queue with a DB counter). Unmatched leads → "Unassigned" queue.

**Rationale**: Server-side evaluation ensures consistent assignment regardless of client. Priority ordering allows CRM Admin to control fallback behaviour. A DB counter for round-robin avoids race conditions under concurrent load.

**Alternatives considered**:
- Client-side assignment: not RBAC-safe.
- Message queue-based assignment (e.g., RabbitMQ): over-engineered for Phase 1 volume.

---

### 4. UTM Parameter Capture

**Decision**: UTM parameters (source, medium, campaign, term, content) passed as query strings on the web form submission URL. Backend extracts and stores them as a JSON column on the Lead record. No tracking pixel or cookie required.

**Rationale**: Query string capture is the simplest, most reliable approach. JSON column avoids schema churn as UTM keys evolve.

**Alternatives considered**:
- Cookie-based attribution: requires browser consent flow; complex for Phase 1.
- Dedicated UTM table: normalised but adds joins for a simple key-value set.

---

### 5. LinkedIn Lead Import (Phase 1)

**Decision**: CSV upload via the CRM UI. The CSV schema follows LinkedIn's standard export format. A mapping wizard allows field alignment before import.

**Rationale**: LinkedIn's direct API requires Partner Programme approval (multi-week process). CSV import delivers the capability in Phase 1 without API dependency.

**Alternatives considered**:
- Direct LinkedIn API: blocked by approval timeline; Phase 2 deliverable.

---

### 6. Lead Conversion History Preservation

**Decision**: On conversion, all `LeadActivity` records are duplicated and linked to both the original Lead and the new Account/Contact records via a polymorphic `entity_activities` junction table. The Lead record is immutably marked `converted = true`.

**Rationale**: Polymorphic activity linking allows the same activity log to appear on both the lead (historical view) and the new account/contact (ongoing view) without data duplication in the primary activity table.

**Alternatives considered**:
- Copy activities to Account only: loses Contact-level history.
- Keep activities only on Lead and cross-link: requires always querying Lead to see history on Account — poor UX.

---

### 7. Kanban Board Performance

**Decision**: Kanban board uses server-side pagination (25 leads per column) with virtual scrolling on the frontend. Stage counts displayed as aggregates from a materialised view refreshed every 60 seconds.

**Rationale**: Prevents UI degradation at 500+ leads per stage. Aggregate counts from a materialised view are fast and reduce query load.

**Alternatives considered**:
- Full client-side load: fails at scale (500+ leads × 4 columns = 2,000 records per page load).
- Real-time WebSocket push: deferred to Phase 2.

---

### 8. RBAC Enforcement Pattern

**Decision**: Express.js middleware chain validates JWT, extracts role, and checks action permissions against a role-permission map loaded from PostgreSQL at startup (cached with 5-minute TTL). Endpoint-level guards + row-level scoping (rep sees own leads; admin sees all).

**Rationale**: Middleware-level enforcement satisfies Constitution Principle II without scattering permission checks across controllers. Cache avoids per-request DB hits.

**Alternatives considered**:
- Inline permission checks per controller: hard to audit and easy to miss.
- External auth service (OPA, Casbin): deferred to Phase 2 for complexity reasons.
