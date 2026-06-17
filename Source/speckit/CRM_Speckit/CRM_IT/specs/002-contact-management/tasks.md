---
description: "Task list for Contact Management implementation"
---

# Tasks: Contact Management

**Input**: Design documents from `specs/002-contact-management/`

**Prerequisites**: plan.md ✅ · spec.md ✅ · research.md ✅ · data-model.md ✅ · contracts/contacts-api.md ✅ · quickstart.md ✅

**Stack**: Node.js 20 LTS + TypeScript 5.x · Express.js 4.x · PostgreSQL 15+ · Redis · Bull · React 18 + TypeScript · Jest + Supertest

**Tests**: TDD per Constitution Principle IV — write contract/integration tests first (confirm they FAIL), then implement.

**Organization**: Tasks grouped by user story for independent implementation and testing.

---

## Format: `[ID] [P?] [Story?] Description`

- **[P]**: Can run in parallel (different files, no shared dependencies)
- **[Story]**: User story this task belongs to (US1, US2, US3)
- All tasks include exact file paths

---

## Phase 1: Setup (Migrations)

**Purpose**: Create database tables for all contact entities before any application code is written.

**Completion criteria**: Migrations 005–009 run successfully against a local PostgreSQL instance; `\dt` shows all 5 new tables.

- [X] T001 Create migration 005 — contacts table with unique lower(email) index and GIN FTS index in `backend/src/db/migrations/005_create_contacts_table.ts`
- [X] T002 Create migration 006 — contact_account_links junction table (PK: contact_id + account_id) in `backend/src/db/migrations/006_create_contact_account_links_table.ts`
- [X] T003 Create migration 007 — contact_activities append-only table with composite index on (contact_id, occurred_at DESC) in `backend/src/db/migrations/007_create_contact_activities_table.ts`
- [X] T004 Create migration 008 — contact_tasks table with status enum (OPEN/OVERDUE/COMPLETE) and assignee index in `backend/src/db/migrations/008_create_contact_tasks_table.ts`
- [X] T005 Create migration 009 — unmatched_emails table and any remaining performance indexes in `backend/src/db/migrations/009_create_unmatched_emails_and_indexes.ts`

---

## Phase 2: Foundational (Shared Types & Validators)

**Purpose**: Define TypeScript types and Zod validators that all subsequent phases depend on.

**Completion criteria**: `tsc --noEmit` passes on the contacts module files; Zod schemas accept valid payloads and reject invalid ones in a REPL test.

- [X] T006 Define ContactStatus, ContactSource, RoleTag, InteractionType, TaskStatus, TaskPriority enums and all interfaces (Contact, ContactAccountLink, ContactActivity, ContactTask, UnmatchedEmail, CreateContactDto, UpdateContactDto, MergeContactDto, CreateActivityDto, CreateTaskDto, UpdateTaskDto) in `backend/src/modules/contacts/contact.types.ts`
- [X] T007 [P] Implement Zod validation schemas: createContactSchema, updateContactSchema, mergeContactSchema, createActivitySchema, createTaskSchema, updateTaskSchema, listContactsSchema in `backend/src/modules/contacts/contact.validator.ts`

---

## Phase 3: US1 — Contact Records

**Story goal**: A Sales Executive can create, search, view, update, archive, merge, and account-link contacts; duplicate emails are rejected with a merge URL.

**Completion criteria**: All contract tests in `contacts-create.test.ts`, `contacts-read.test.ts`, `contacts-merge.test.ts` pass. Quickstart Scenarios 1, 2, 3, and 6 (RBAC) pass end-to-end.

### Contract Tests (write first — must FAIL before implementation)

- [X] T008 [US1] Write contract tests for POST /api/v1/contacts (201 created, 409 duplicate, 422 validation, 403 forbidden) in `backend/tests/contract/contacts-create.test.ts`
- [X] T009 [P] [US1] Write contract tests for GET /api/v1/contacts (list with search, filters, pagination) and GET /api/v1/contacts/:id (full detail, 404) in `backend/tests/contract/contacts-read.test.ts`
- [X] T010 [P] [US1] Write contract tests for PATCH /api/v1/contacts/:id (200, 403, 404), DELETE /api/v1/contacts/:id (200 CRM Admin only), POST /api/v1/contacts/:id/merge (200, 400 same id, 404) in `backend/tests/contract/contacts-merge.test.ts`
- [X] T011 [P] [US1] Write contract tests for POST /api/v1/contacts/:id/accounts (201, 409 already linked, 422), PATCH /api/v1/contacts/:id/accounts/:accountId (200), DELETE /api/v1/contacts/:id/accounts/:accountId (200, 403) in `backend/tests/contract/contacts-accounts.test.ts`

### Unit Tests

- [X] T012 [P] [US1] Write unit tests for duplicate detection logic (exact email normalisation, case insensitivity) in `backend/tests/unit/contact-dedup.test.ts`

### Model Layer

- [X] T013 [US1] Implement contact.model.ts with functions: insertContact, findContactById, findContactByEmail, updateContact, archiveContact, listContacts (FTS + filters + pagination), mergeContacts (re-link activities/tasks/accounts + archive source), insertAccountLink, updateAccountLink, deleteAccountLink, getAccountLinksForContact in `backend/src/modules/contacts/contact.model.ts`

### Service Layer

- [X] T014 [US1] Implement contact.service.ts with: detectDuplicate, createContact, patchContact, archiveContact, mergeContacts, getContacts, getContactById, linkAccount, updateAccountLink, unlinkAccount in `backend/src/modules/contacts/contact.service.ts`

### Controller & Router

- [X] T015 [US1] Implement contact.controller.ts with request handlers for all 10 contact + account-link endpoints; attach req.user from JWT middleware in `backend/src/modules/contacts/contact.controller.ts`
- [X] T016 [US1] Implement contact.router.ts: mount all routes under /api/v1/contacts with requireRoles() guards per contract spec in `backend/src/modules/contacts/contact.router.ts`
- [X] T017 [US1] Register contactRouter on the Express app in `backend/src/app.ts`

### Integration Tests

- [X] T018 [US1] Write and run integration tests covering: create → read → search; dedup → merge with history preserved; account link + role tag update; RBAC enforcement (403 for non-admin delete) in `backend/tests/integration/contact-records.test.ts`

### Frontend — US1

- [X] T019 [P] [US1] Implement contacts.api.ts: typed wrappers for all contacts REST endpoints (CRUD, merge, account links) in `frontend/src/modules/contacts/services/contacts.api.ts`
- [X] T020 [P] [US1] Implement useContacts.ts React hook: state management for contacts list, search, selected contact, loading/error states in `frontend/src/modules/contacts/hooks/useContacts.ts`
- [X] T021 [P] [US1] Implement ContactForm.tsx: create/edit form with Zod-validated fields (first_name, last_name, email, phone, designation, linkedin_url, timezone, notes); shows duplicate error with merge link on 409 in `frontend/src/modules/contacts/components/ContactForm.tsx`
- [X] T022 [P] [US1] Implement ContactDetail.tsx: full contact profile card with account links list and role tags; archive button (CRM Admin only) in `frontend/src/modules/contacts/components/ContactDetail.tsx`
- [X] T023 [P] [US1] Implement ContactsListPage.tsx: searchable, filterable (account, status) paginated contacts table with link to detail in `frontend/src/modules/contacts/pages/ContactsListPage.tsx`
- [X] T024 [P] [US1] Implement ContactDetailPage.tsx: full detail view with tabs (Profile, Activities, Tasks); loads contact by :id in `frontend/src/modules/contacts/pages/ContactDetailPage.tsx`

---

## Phase 4: US2 — Interaction History

**Story goal**: Users can log calls, emails, notes, meetings; create tasks with due dates; receive overdue alerts; and ingest email events via webhook. Admins can review unmatched emails.

**Completion criteria**: All contract tests in `contacts-activities.test.ts` and `contacts-tasks.test.ts` pass. Quickstart Scenarios 4, 5, and 7 (search perf) pass end-to-end. Overdue Bull job marks past-due tasks within 15 minutes.

### Contract Tests (write first — must FAIL before implementation)

- [X] T025 [US2] Write contract tests for GET /api/v1/contacts/:id/activities (paginated, type filter) and POST /api/v1/contacts/:id/activities (201, 422 missing duration for CALL, 403) and verify DELETE returns 405 in `backend/tests/contract/contacts-activities.test.ts`
- [X] T026 [P] [US2] Write contract tests for GET/POST/PATCH/DELETE /api/v1/contacts/:id/tasks, GET /api/v1/my/tasks, GET+PATCH /api/v1/unmatched-emails and POST /api/v1/contacts/email-webhook in `backend/tests/contract/contacts-tasks.test.ts`

### Model Layer

- [X] T027 [US2] Implement activity and task model functions: insertActivity, listActivities (paginated, type filter); insertTask, listTasks (status filter), getTaskById, updateTask, deleteOpenTask, listMyTasks; insertUnmatchedEmail, listUnmatchedEmails, resolveUnmatchedEmail; markTasksOverdue (batch update for Bull job) in `backend/src/modules/contacts/contact.model.ts` (extend existing file)

### Service Layer

- [X] T028 [US2] Implement activity and task service functions: logActivity (validate duration_minutes for CALL/MEETING), createTask (reject past due_date), completeTask, deleteTask, getMyTasks, processEmailWebhook (match email → activity or unmatched_email), reviewUnmatchedEmail in `backend/src/modules/contacts/contact.service.ts` (extend existing file)

### Controller & Router (Activity + Task endpoints)

- [X] T029 [US2] Add handlers for activity endpoints (GET/POST /contacts/:id/activities) and task endpoints (GET/POST/PATCH/DELETE /contacts/:id/tasks, GET /my/tasks, GET+PATCH /unmatched-emails, POST /contacts/email-webhook) in `backend/src/modules/contacts/contact.controller.ts` (extend existing file)
- [X] T030 [US2] Add activity and task routes to contactRouter; add /my/tasks and /unmatched-emails routes with correct RBAC (CRM Admin only for unmatched-emails); add webhook route with X-Webhook-Secret check in `backend/src/modules/contacts/contact.router.ts` (extend existing file)

### Bull Job — Overdue Tasks

- [X] T031 [US2] Implement overdueTasksJob: Bull repeatable job running every 15 minutes; queries contact_tasks WHERE status = 'OPEN' AND due_date < now(); bulk updates to OVERDUE; logs count in `backend/src/modules/contacts/jobs/overdue-tasks.job.ts`
- [X] T032 [US2] Register overdueTasksQueue in `backend/src/config/queues.ts` and start the repeatable job in `backend/src/server.ts`

### Integration Tests

- [X] T033 [US2] Write and run integration tests covering: log CALL activity (with duration), log NOTE (no duration), retrieve timeline ordered DESC; create task, verify OPEN, simulate Bull job for overdue, mark COMPLETE; email-webhook match and unmatched paths in `backend/tests/integration/contact-tasks.test.ts`

### Frontend — US2

- [X] T034 [P] [US2] Implement ContactActivityTimeline.tsx: paginated activity feed with interaction type icons, actor name, occurred_at, outcome; POST form to log new activity (type selector hides duration for NOTE/EMAIL) in `frontend/src/modules/contacts/components/ContactActivityTimeline.tsx`
- [X] T035 [P] [US2] Implement ContactTaskList.tsx: task list with status badges (OPEN/OVERDUE/COMPLETE), priority indicators, assignee, due date; inline "Mark Complete" button; create task form in `frontend/src/modules/contacts/components/ContactTaskList.tsx`

---

## Phase 5: Polish & Cross-Cutting

**Purpose**: Verify RBAC completeness, confirm GIN FTS search performance, and validate all quickstart scenarios end-to-end.

- [X] T036 Audit all 14 contact endpoints — confirm requireRoles() guard is present and role list matches contracts/contacts-api.md; log any gaps in `backend/src/modules/contacts/contact.router.ts`
- [X] T037 [P] Verify GIN FTS index is active: run EXPLAIN ANALYZE on `GET /api/v1/contacts?search=<term>` with 1000 seeded rows; confirm index scan used and response < 2s; document result in `specs/002-contact-management/quickstart.md`
- [X] T038 [P] Verify append-only enforcement: attempt UPDATE and DELETE directly against contact_activities in integration test; confirm both are rejected by application layer; add assertion to `backend/tests/integration/contact-records.test.ts`
- [X] T039 [P] Run full quickstart validation suite (Scenarios 1–7) against local Docker stack; mark each scenario PASS/FAIL in `specs/002-contact-management/quickstart.md`
- [X] T040 Update `specs/002-contact-management/plan.md` Artifacts table — mark Tasks and Implementation rows as ✅ Complete

---

## Dependencies

```
Phase 1 (Migrations) → Phase 2 (Types) → Phase 3 (US1) → Phase 4 (US2) → Phase 5 (Polish)
```

Within Phase 3: T008–T012 (tests) → T013 (model) → T014 (service) → T015–T017 (controller/router) → T018 (integration)

Within Phase 4: T025–T026 (tests) → T027 (model) → T028 (service) → T029–T030 (controller/router) → T031–T032 (job) → T033 (integration)

Frontend tasks (T019–T024, T034–T035) can start in parallel once the corresponding API endpoints (T016, T030) are implemented.

---

## Parallel Execution Opportunities

**Phase 3 contract tests** (T008, T009, T010, T011, T012) — all independent, different test files.

**Phase 3 frontend** (T019–T024) — all independent React files, can be developed in parallel once the API contract is known.

**Phase 4 contract tests** (T025, T026) — independent files.

**Phase 5 polish** (T036, T037, T038, T039) — all read-only audits, no shared writes.

---

## Implementation Strategy

**MVP scope (Phase 3 only)**: Delivers Contact Records (US1) — create, search, merge, account link. Sufficient for demo to stakeholders.

**Full delivery (Phases 3 + 4)**: Adds Interaction History (US2) — activity log, tasks, overdue alerts, email webhook.

**Polish (Phase 5)**: Required before release to production (performance verification + RBAC audit).
