# Quickstart Validation Guide: Lead Management

**Date**: 2026-06-16
**Purpose**: End-to-end validation scenarios to confirm Lead Management works correctly after implementation.

---

## Prerequisites

- CRM backend running and reachable (see project README for startup commands)
- PostgreSQL database seeded with at least: 3 users (Sales Executive, Marketing, CRM Admin), 2 teams
- At least one active lead assignment rule configured (territory or round-robin)
- At least one scoring configuration active with MQL threshold = 40, SQL threshold = 70

---

## Validation Scenario 1: Lead Capture & Auto-Assignment

**Goal**: Verify a lead created via API is captured, assigned, and scored.

**Steps**:

1. POST `/api/v1/leads` with a valid payload (Sales Executive JWT):
   ```json
   { "first_name": "Test", "last_name": "User", "email": "test@validco.com",
     "company_name": "ValidCo", "lead_source": "MANUAL" }
   ```
2. Expect `201` response with `qualification_stage: "NEW"`, `assigned_to` populated.
3. GET `/api/v1/leads/:id` — confirm all fields persisted correctly.
4. GET `/api/v1/leads/:id/activities` — confirm `CREATED` activity log entry exists.

**Pass criteria**: Lead created, assigned to a rep (not null), activity log has 1 entry.

---

## Validation Scenario 2: Duplicate Detection

**Goal**: Verify the system blocks duplicate leads and offers merge.

**Steps**:

1. POST `/api/v1/leads` with the same email as the lead created in Scenario 1.
2. Expect `409` response with `error: "DUPLICATE_LEAD"` and `existing_id` populated.
3. POST `/api/v1/leads/:existing_id/merge` with `target_lead_id` = existing lead's ID.
4. Expect `200`; GET the target lead — verify activity log shows a `MERGED` entry.

**Pass criteria**: No second lead record created; merge produces a single clean record.

---

## Validation Scenario 3: Lead Scoring & Qualification

**Goal**: Verify the scoring engine calculates and categorises leads correctly.

**Steps**:

1. Create a lead for an Enterprise company in the BFSI industry with a confirmed budget.
   - Expected score: ≥ 70 → stage should auto-update to `SQL`.
2. Create a lead for an SMB company with no budget or industry.
   - Expected score: < 40 → stage should remain `NEW` or `UNQUALIFIED`.
3. GET both leads and confirm `lead_score` and `qualification_stage` match expectations.
4. As CRM Admin, PUT `/api/v1/lead-scoring-config` with updated weights.
5. Wait up to 5 minutes, then GET both leads again — confirm scores reflect new config.

**Pass criteria**: Scores correct per formula; recalculation completes within 5 minutes.

---

## Validation Scenario 4: Kanban Board

**Goal**: Verify Kanban board loads correctly and stage transitions work.

**Steps**:

1. GET `/api/v1/leads/kanban` — verify all four stages appear in response.
2. PATCH `/api/v1/leads/:id` with `{ "qualification_stage": "SQL" }` on an MQL lead.
3. Expect `200`; GET the lead — confirm stage = `SQL`.
4. GET `/api/v1/leads/:id/activities` — confirm `STAGE_CHANGED` entry with previous and new values.
5. Attempt an invalid transition: PATCH with `{ "qualification_stage": "NEW" }` on a Converted lead.
6. Expect `400` with `error: "INVALID_STAGE_TRANSITION"`.

**Pass criteria**: Valid transitions accepted; invalid transitions rejected; activity log updated.

---

## Validation Scenario 5: Lead Conversion

**Goal**: Verify one-click conversion creates Account, Contact, and Opportunity and preserves history.

**Steps**:

1. Ensure a lead exists in `SQL` stage with at least 2 activity log entries.
2. POST `/api/v1/leads/:id/convert` with account name, contact details, and opportunity name.
3. Expect `201` response with `account_id`, `contact_id`, `opportunity_id` populated.
4. GET the original lead — confirm `converted = true`, links to all three entities present.
5. GET `/api/v1/accounts/:account_id/activities` — confirm pre-conversion lead activities are visible.
6. Attempt conversion on the same lead again — expect `400` (`CONVERSION_NOT_ALLOWED`).

**Pass criteria**: Three records created; lead marked converted; history fully accessible on new records; re-conversion blocked.

---

## Validation Scenario 6: Bulk Import

**Goal**: Verify CSV import processes valid records and flags duplicates/errors.

**Steps**:

1. Prepare a CSV file with 10 rows: 8 valid, 1 duplicate (matching existing email), 1 invalid (missing company name).
2. POST `/api/v1/leads/import` with the CSV file.
3. Expect `202` response with `import_job_id`.
4. Poll GET `/api/v1/leads/import/:job_id/status` until `status = COMPLETED`.
5. Confirm: `imported = 8`, `duplicates = 1`, `errors = 1`.
6. GET `/api/v1/leads/import/:job_id/errors` — confirm error report lists the invalid row with reason.

**Pass criteria**: 8 new leads created; no duplicate created; error report accurate.

---

## Validation Scenario 7: RBAC Enforcement

**Goal**: Verify role-based access control is enforced.

**Steps**:

1. As a Sales Executive, attempt GET `/api/v1/leads/unassigned` — expect `403`.
2. As a Sales Executive, attempt PATCH on a lead assigned to a different rep — expect `403`.
3. As a CRM Admin, perform the same two operations — expect `200`.
4. As a Marketing Team member, attempt POST `/api/v1/lead-scoring-config` — expect `403`.

**Pass criteria**: All role violations return `403`; authorised operations succeed.

---

## References

- API contract details: [`contracts/leads-api.md`](contracts/leads-api.md)
- Data model: [`data-model.md`](data-model.md)
- Feature spec: [`spec.md`](spec.md)
- Constitution: [`.specify/memory/constitution.md`](../../.specify/memory/constitution.md)
