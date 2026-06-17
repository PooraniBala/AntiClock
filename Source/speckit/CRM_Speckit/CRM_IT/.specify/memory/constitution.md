<!--
SYNC IMPACT REPORT
==================
Version change: (new) → 1.0.0
This is the initial ratification of the CRM Application constitution.

Principles defined (6):
  I.   Customer-Centric Data Integrity
  II.  Role-Based Access Control (RBAC)
  III. API-First Design
  IV.  Test-First Development (TDD)
  V.   SLA & Performance Compliance
  VI.  Data Residency & Security

Templates reviewed:
  ✅ .specify/templates/plan-template.md   — Constitution Check section present; gates align
  ✅ .specify/templates/spec-template.md   — Functional Requirements, Success Criteria sections align
  ✅ .specify/templates/tasks-template.md  — Phase structure, TDD discipline, security hardening aligned

Deferred TODOs:
  - RATIFICATION_DATE set to today (2026-06-16) as initial adoption date.
  - Mobile app (iOS/Android) is Phase 2 — not covered by this constitution version.
-->

# CRM Application Constitution

## Core Principles

### I. Customer-Centric Data Integrity

All customer records — leads, contacts, accounts, and opportunities — MUST be accurate,
deduplicated, and fully audit-trailed at all times.

- Duplicate detection MUST run on every lead capture and contact creation operation.
- Every create, update, and delete action on a customer record MUST produce an immutable
  audit log entry recording who, what, and when.
- Data import operations MUST validate and report errors before committing; partial imports
  are not permitted.
- Record history MUST be preserved through conversions (e.g., Lead → Account → Opportunity).

### II. Role-Based Access Control (RBAC)

Every module MUST enforce field-level and record-level permissions based on the authenticated
user's role. No module, endpoint, or background job may bypass RBAC.

- Roles defined in the SRS (Sales Executive, Account Manager, Support Engineer, Project Manager,
  Finance, Marketing, CRM Admin, Management) MUST map to discrete permission sets.
- Field-level visibility and editability MUST be configurable per role without code changes.
- All API endpoints MUST reject unauthenticated or unauthorised requests with HTTP 401/403.
- Admin-only operations MUST require explicit admin role assignment; elevation is not implicit.

### III. API-First Design

All module functionality MUST be exposed as RESTful API endpoints with OpenAPI/Swagger
documentation before any UI component is built.

- Every endpoint MUST have a documented request schema, response schema, and error codes
  in the OpenAPI spec before the endpoint is considered complete.
- API contracts MUST be versioned (e.g., `/api/v1/`) and backward-compatible changes
  preferred over breaking changes.
- Contract tests MUST cover every public endpoint; a missing contract test is a build failure.

### IV. Test-First Development (TDD)

Unit tests MUST be written and confirmed failing before implementation code is written.
The Red-Green-Refactor cycle is mandatory for all feature work.

- Minimum unit test coverage: **80%** measured at CI gate; PRs below threshold are blocked.
- Integration tests MUST cover inter-module flows (e.g., Lead → Contact → Account conversion).
- Contract tests MUST cover all API endpoints (see Principle III).
- No production code may be committed without a corresponding test demonstrating the behaviour.

### V. SLA & Performance Compliance

All primary views MUST load in under **2 seconds** on standard broadband. API P95 response
time MUST be under **500ms** under production load. These are hard gates, not aspirational targets.

- Load tests simulating 200 concurrent users MUST pass before any release to production.
- Bulk operations (import/export of 10,000+ records) MUST complete within **5 minutes**.
- Performance regression: if a PR causes P95 to exceed 500ms in CI load tests, it is blocked.
- Monitoring and alerting MUST be configured before go-live (health checks, SLA breach alerts).

### VI. Data Residency & Security

All data MUST reside within India. No customer data may be stored, processed, or transmitted
through infrastructure outside Indian data centres.

- Encryption at rest: AES-256 MUST be enforced on all database volumes and backups.
- Encryption in transit: TLS 1.3 MUST be enforced on all connections; TLS 1.2 and below
  are disabled.
- Two-Factor Authentication (2FA) MUST be available and enforced for all admin-role users.
- OWASP Top 10 vulnerabilities MUST be mitigated; penetration testing MUST be conducted
  before go-live and annually thereafter.
- Session timeout MUST be enforced after 30 minutes of inactivity.
- ISO/IEC 27001 and India PDPB compliance MUST be verified before production launch.

## Phase Scope

This constitution governs **Phase 1** of the CRM application:

| Module | Phase |
|---|---|
| Lead Management | Phase 1 |
| Contact Management | Phase 1 |
| Account Management | Phase 1 |
| Opportunity & Sales Pipeline | Phase 1 |

Subsequent modules (Ticketing, Projects, Contracts, Invoicing, Marketing, Analytics, Admin)
are governed by constitution amendments in their respective phases.

## Development Workflow

- All feature work begins with `/speckit-specify` → `/speckit-plan` → `/speckit-tasks` →
  `/speckit-implement` in that order.
- Constitution Check in `plan.md` MUST be completed and pass all six principles before
  Phase 0 research begins.
- Security review MUST be conducted on every PR touching authentication, RBAC, or data
  access layers.
- All PRs require at least one peer review; PRs touching RBAC or encryption require
  two reviewers including a senior engineer.

## Governance

This constitution supersedes all other development practices and guidelines. Any conflict
between this document and a team convention resolves in favour of this constitution.

**Amendment procedure**:
1. Propose amendment with written rationale referencing the principle affected.
2. Obtain approval from Product Owner and at least one senior engineer.
3. Update this file with a version bump following semantic versioning.
4. Propagate changes to all dependent templates and runtime guidance files.
5. Record the amendment in the Sync Impact Report comment block at the top of this file.

**Versioning policy**:
- MAJOR: Removal or redefinition of an existing principle (backward-incompatible governance change).
- MINOR: New principle or section added; materially expanded guidance.
- PATCH: Wording clarifications, typo fixes, non-semantic refinements.

**Compliance review**: Constitution compliance MUST be verified in every PR review checklist
and in the quarterly architecture review.

**Version**: 1.0.0 | **Ratified**: 2026-06-16 | **Last Amended**: 2026-06-16
