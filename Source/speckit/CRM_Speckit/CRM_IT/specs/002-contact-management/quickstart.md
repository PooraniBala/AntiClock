# Quickstart Validation Guide: Contact Management

**Date**: 2026-06-16
**Purpose**: End-to-end validation scenarios to confirm Contact Management works correctly after implementation.

---

## Prerequisites

- CRM backend running with migrations applied (including 002-contact-management migrations)
- At least 2 users seeded: Sales Executive, CRM Admin
- At least 1 account record seeded (for account-linking scenarios)

---

## Scenario 1: Create and Retrieve a Contact

**Goal**: Verify a contact is created with all fields and is retrievable.

1. POST `/api/v1/contacts` (Sales Executive JWT) with full payload (name, email, phone, designation, LinkedIn, timezone, notes).
2. Expect `201` with `id`.
3. GET `/api/v1/contacts/:id` — confirm all fields match the submitted values.
4. GET `/api/v1/contacts?search=<first_name>` — confirm the new contact appears in results.

**Pass criteria**: Contact created, all fields persisted, appears in search results.

---

## Scenario 2: Duplicate Detection and Merge

**Goal**: Verify duplicate email detection fires and merge works correctly.

1. POST `/api/v1/contacts` with the same email used in Scenario 1.
2. Expect `409` with `error: DUPLICATE_CONTACT` and `existing_id`.
3. POST `/api/v1/contacts/:source_id/merge` with `target_contact_id` = existing contact's id.
4. Expect `200`; GET the target contact — confirm activities, account links, and tasks from source are visible.
5. GET the source contact — confirm `status = ARCHIVED`.

**Pass criteria**: No second contact created; merge preserves all data on target.

---

## Scenario 3: Account Linking and Role Tags

**Goal**: Verify a contact can be linked to an account with a role tag and the tag can be updated.

1. POST `/api/v1/contacts/:id/accounts` with `account_id` (seeded) and `role_tag: DECISION_MAKER`.
2. Expect `201`.
3. GET `/api/v1/contacts/:id` — confirm `accounts` array contains the account with `role_tag: DECISION_MAKER`.
4. PATCH `/api/v1/contacts/:id/accounts/:accountId` with `role_tag: INFLUENCER`.
5. Expect `200`; GET contact — confirm role tag updated.
6. POST the same account link again — expect `409 ALREADY_LINKED`.

**Pass criteria**: Link created, role tag updated, duplicate link rejected.

---

## Scenario 4: Log Interaction Activities

**Goal**: Verify manual activity logging and timeline retrieval.

1. POST `/api/v1/contacts/:id/activities` with `interaction_type: CALL`, `occurred_at`, `duration_minutes: 30`, `outcome`, `detail`.
2. Expect `201`.
3. POST another activity: `interaction_type: NOTE`, `occurred_at`, `detail: "Follow-up scheduled"`.
4. GET `/api/v1/contacts/:id/activities` — confirm both entries appear, ordered by `occurred_at` descending.
5. Attempt DELETE on an activity entry — expect `405 Method Not Allowed` (activities are immutable).

**Pass criteria**: Activities logged, timeline correct order, deletion blocked.

---

## Scenario 5: Create Task and Overdue Alert

**Goal**: Verify task creation, completion, and overdue detection.

1. POST `/api/v1/contacts/:id/tasks` with `title`, `due_date` (5 minutes from now), `priority: HIGH`, `assignee_id`.
2. Expect `201` with `status: OPEN`.
3. GET `/api/v1/contacts/:id/tasks` — confirm task appears.
4. GET `/api/v1/my/tasks` (as assignee) — confirm task appears in personal queue.
5. Wait for due_date to pass; wait up to 15 minutes; GET `/api/v1/contacts/:id/tasks` — confirm `status: OVERDUE`.
6. PATCH `/api/v1/contacts/:id/tasks/:taskId` with `status: COMPLETE`.
7. Expect `200` with `completed_at` populated; task removed from overdue list.

**Pass criteria**: Task created, becomes OVERDUE automatically, completion recorded.

---

## Scenario 6: RBAC Enforcement

**Goal**: Verify role-based access control.

1. As Sales Executive, attempt DELETE `/api/v1/contacts/:id` (archive) — expect `403`.
2. As CRM Admin, attempt DELETE `/api/v1/contacts/:id` — expect `200`.
3. As any authenticated user, attempt GET `/api/v1/contacts` — expect `200`.
4. As Sales Executive, attempt GET `/api/v1/unmatched-emails` — expect `403`.
5. As CRM Admin, GET `/api/v1/unmatched-emails` — expect `200`.

**Pass criteria**: All role violations return `403`; authorised operations succeed.

---

## Scenario 7: Full-Text Search Performance

**Goal**: Verify search returns results within 2 seconds on a meaningful dataset.

1. Seed 1,000 contacts (use the bulk import from Lead Management or a seed script).
2. GET `/api/v1/contacts?search=<term>` — measure response time.
3. Expect results returned in < 2 seconds and matching contacts in `data`.

**Pass criteria**: Search completes in < 2s; results accurate.

---

## References

- API contracts: [`contracts/contacts-api.md`](contracts/contacts-api.md)
- Data model: [`data-model.md`](data-model.md)
- Feature spec: [`spec.md`](spec.md)
- Constitution: [`.specify/memory/constitution.md`](../../.specify/memory/constitution.md)
