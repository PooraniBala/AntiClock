---
description: "Task list for Lead Management implementation"
---

# Tasks: Lead Management

**Input**: Design documents from `specs/001-lead-management/`

**Prerequisites**: plan.md âœ… Â· spec.md âœ… Â· research.md âœ… Â· data-model.md âœ… Â· contracts/leads-api.md âœ… Â· quickstart.md âœ…

**Stack**: Node.js 20 LTS + TypeScript 5.x Â· Express.js 4.x Â· PostgreSQL 15+ Â· Redis Â· Bull Â· React 18 + TypeScript Â· Jest + Supertest

**Tests**: TDD per Constitution Principle IV â€” write contract/integration tests first (confirm they FAIL), then implement.

**Organization**: Tasks grouped by user story for independent implementation and testing.

---

## Format: `[ID] [P?] [Story?] Description`

- **[P]**: Can run in parallel (different files, no shared dependencies)
- **[Story]**: User story this task belongs to (US1, US2, US3)
- All tasks include exact file paths

---

## Phase 1: Setup (Project Initialization)

**Purpose**: Scaffold project structure and tooling so all subsequent phases can begin.

- [X] T001 Initialize `backend/` Node.js + TypeScript project: `package.json`, `tsconfig.json`, `.env.example`
- [X] T002 [P] Initialize `frontend/` React + TypeScript project via Vite: `package.json`, `tsconfig.json`
- [X] T003 [P] Configure ESLint + Prettier for both `backend/` and `frontend/`
- [X] T004 Configure Jest + Supertest in `backend/`: `jest.config.ts`, `tests/` directory structure (`contract/`, `integration/`, `unit/`)
- [ ] T004b [P] Configure Jest + React Testing Library in `frontend/`: install `@testing-library/react`, `@testing-library/user-event`, `@testing-library/jest-dom`, `jest-environment-jsdom`; create `frontend/jest.config.ts` and `frontend/src/setupTests.ts`; verify RTL can render a Hello World component
- [X] T005 [P] Create Docker Compose file at repo root: services for `postgres`, `redis`, `backend`, `frontend`
- [X] T006 [P] Create Knex.js configuration and migrations runner in `backend/src/db/knex.ts` and `backend/src/db/migrations/`

**Checkpoint**: Run `npm install` in both `backend/` and `frontend/`; confirm no dependency errors. Run `npx tsc --noEmit` in `backend/` — 0 errors. Docker Compose starts `postgres` and `redis` services cleanly. Proceed to Phase 2 only after this passes.

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Core infrastructure that ALL user stories depend on. No story work begins until this phase is complete.

**âš ï¸ CRITICAL**: Complete every task in this phase before Phase 3.

- [X] T007 Create DB migration `001_create_leads_table.ts` in `backend/src/db/migrations/` â€” leads, lead_activities, entity_activities, round_robin_state tables per data-model.md
- [X] T008 [P] Create DB migration `002_create_lead_assignment_rules_table.ts` in `backend/src/db/migrations/`
- [X] T009 [P] Create DB migration `003_create_lead_scoring_config_table.ts` in `backend/src/db/migrations/`
- [X] T010 [P] Create DB migration `004_create_indexes_and_materialized_view.ts` â€” all indexes + `lead_stage_counts` materialised view per data-model.md
- [X] T011 Implement JWT auth middleware in `backend/src/middleware/auth.ts` â€” validate Bearer token, extract user id and role
- [X] T012 [P] Implement RBAC guard middleware in `backend/src/middleware/rbac.ts` â€” role-permission map loaded from DB at startup with 5-min TTL cache
- [X] T013 [P] Implement global error handler middleware in `backend/src/middleware/errorHandler.ts` â€” standard `{ error, message, details }` response shape per contracts/leads-api.md
- [X] T014 [P] Implement rate limiter middleware in `backend/src/middleware/rateLimiter.ts` using express-rate-limit + Redis store
- [X] T015 Create TypeScript interfaces and enums in `backend/src/modules/leads/lead.types.ts` â€” Lead, AssignmentRule, ScoringConfig, LeadActivity, all enums (QualificationStage, LeadSource, ActionType, LeadStatus)
- [X] T016 [P] Configure Bull job queues in `backend/src/config/queues.ts` â€” `scoring-queue` and `import-queue` connected to Redis
- [X] T017 [P] Create Express app entry point `backend/src/app.ts` and server `backend/src/server.ts` â€” mount middleware, connect DB pool and Redis

**Checkpoint**: Run `npm run migrate` â€” all 4 migrations apply cleanly. Server starts. Auth middleware returns 401 for missing token.

---

## Phase 3: User Story 1 â€” Lead Capture from Multiple Sources (Priority: P1) ðŸŽ¯ MVP

**Goal**: Any authorised user can create a lead from any supported source; leads are auto-assigned, deduplicated, and audit-logged.

**Independent Test**: Quickstart Scenarios 1 & 2 â€” create leads via API, verify assignment, detect and merge a duplicate.

### Tests for User Story 1 (TDD â€” write first, confirm FAIL before implementing)

- [X] T018 [P] [US1] Write contract test for `POST /api/v1/leads` (201, 409 duplicate, 422 validation) in `backend/tests/contract/leads-create.test.ts`
- [X] T019 [P] [US1] Write contract test for `GET /api/v1/leads` and `GET /api/v1/leads/:id` in `backend/tests/contract/leads-read.test.ts` -- assert list returns paginated leads with correct fields; assert detail response includes all FR-016 prefill fields: company_name, first_name, last_name, email, phone, lead_value, service_type, qualification_stage
- [X] T020 [P] [US1] Write contract test for `POST /api/v1/leads/:id/merge` (200, 400, 404) in `backend/tests/contract/leads-merge.test.ts`
- [X] T021 [P] [US1] Write contract test for `POST /api/v1/leads/import` and `GET /api/v1/leads/import/:id/status` in `backend/tests/contract/leads-import.test.ts`
- [X] T022 [P] [US1] Write integration test for full capture â†’ assign â†’ dedup flow in `backend/tests/integration/lead-capture.test.ts`
- [ ] T022b [P] [US1] Write unit test for assignment fallback in `backend/tests/unit/lead-assignment.test.ts` -- assert that when no assignment rule matches (territory miss, service-type miss, round-robin pool empty), lead is placed in Unassigned queue (`assigned_rep_id = null`, `status = UNASSIGNED`)

### Implementation for User Story 1

- [X] T023 [US1] Implement `LeadModel` DB queries in `backend/src/modules/leads/lead.model.ts` â€” insert, findById, findByEmail, findByPhone, list with filters/pagination, markConverted
- [X] T024 [US1] Implement duplicate detection logic in `backend/src/modules/leads/lead.service.ts` â€” normalise email (lowercase + trim), normalise phone (E.164), check against existing records before insert
- [X] T025 [US1] Implement assignment rule evaluator in `backend/src/modules/leads/lead.service.ts` â€” evaluate active rules in priority order (TERRITORY â†’ SERVICE_TYPE â†’ ROUND_ROBIN); fallback to Unassigned queue; atomic round-robin counter update
- [X] T026 [US1] Implement UTM parameter capture in `backend/src/modules/leads/lead.service.ts` â€” extract and store `utm_params` JSONB on lead creation
- [X] T027 [US1] Implement `createLead` service method in `backend/src/modules/leads/lead.service.ts` â€” orchestrate: validate â†’ dedup check â†’ insert â†’ assign â†’ log CREATED activity
- [X] T028 [US1] Implement Zod request validators in `backend/src/modules/leads/lead.validator.ts` â€” createLeadSchema, updateLeadSchema, mergeLeadSchema, importSchema
- [X] T029 [US1] Implement `POST /api/v1/leads` controller + route in `backend/src/modules/leads/lead.controller.ts` and `lead.router.ts`
- [X] T030 [US1] Implement `GET /api/v1/leads` (list with filters/pagination) and `GET /api/v1/leads/:id` (full detail) controller + routes
- [X] T031 [US1] Implement `POST /api/v1/leads/:id/merge` â€” re-link source activities to target, archive source lead, append MERGED activity log entry
- [X] T032 [US1] Implement Bull import job in `backend/src/modules/leads/jobs/import.job.ts` â€” parse CSV (LinkedIn export format + CRM template), validate rows, dedup check per row, batch insert valid records, produce error report
- [X] T033 [US1] Implement `POST /api/v1/leads/import` and `GET /api/v1/leads/import/:job_id/status` controller + routes
- [X] T034 [US1] Implement `GET /api/v1/leads/unassigned` (CRM Admin only) controller + route
- [X] T035 [US1] Implement `GET /api/v1/lead-assignment-rules` (CRUD) controller + routes â€” CRM Admin only, backed by AssignmentRule model
- [X] T036 [US1] Mount leads router on Express app in `backend/src/app.ts`; register RBAC guards per role matrix in contracts/leads-api.md

**Checkpoint**: Run Quickstart Scenarios 1 & 2. Contract tests T018â€“T021 pass. Integration test T022 passes.

---

## Phase 4: User Story 2 â€” Lead Qualification & Scoring (Priority: P2)

**Goal**: Leads are automatically scored and categorised (MQL/SQL/Unqualified); Sales Executives can move leads through stages on a Kanban board.

**Independent Test**: Quickstart Scenarios 3 & 4 â€” verify scoring, category thresholds, Kanban load/stage-transition, STAGE_CHANGED activity log.

### Tests for User Story 2 (TDD â€” write first, confirm FAIL before implementing)

- [X] T037 [P] [US2] Write unit test for scoring engine in `backend/tests/unit/lead-scoring.test.ts` â€” cover all criterion combinations, threshold boundaries, empty-field behaviour (score = 0)
- [X] T038 [P] [US2] Write contract test for `PATCH /api/v1/leads/:id` (stage transitions, 400 invalid transition) in `backend/tests/contract/leads-update.test.ts`
- [X] T039 [P] [US2] Write contract test for `GET /api/v1/leads/kanban` in `backend/tests/contract/leads-kanban.test.ts`
- [X] T040 [P] [US2] Write contract test for `GET /api/v1/lead-scoring-config` and `PUT /api/v1/lead-scoring-config` in `backend/tests/contract/leads-scoring-config.test.ts`
- [X] T041 [P] [US2] Write integration test for scoring recalculation after config change in `backend/tests/integration/lead-scoring.test.ts`

### Implementation for User Story 2

- [X] T042 [US2] Implement scoring engine in `backend/src/modules/leads/lead.service.ts` â€” load active `lead_scoring_config`, evaluate BANT + criterion fields, compute numeric score, apply MQL/SQL/Unqualified thresholds
- [X] T043 [US2] Integrate scoring into `createLead` and `updateLead` service methods â€” recalculate score synchronously on every lead save; update `qualification_stage` automatically; append SCORE_UPDATED activity if score changed
- [X] T044 [US2] Implement state transition guard in `backend/src/modules/leads/lead.service.ts` â€” validate stage transitions against allowed matrix (data-model.md); reject invalid transitions with `INVALID_STAGE_TRANSITION` error
- [X] T045 [US2] Implement Bull scoring job in `backend/src/modules/leads/jobs/scoring.job.ts` â€” bulk recalculate all active lead scores in batches of 500; triggered after `PUT /api/v1/lead-scoring-config`
- [X] T046 [US2] Implement `PATCH /api/v1/leads/:id` controller â€” partial update with stage transition validation, RBAC (own lead or admin), log STAGE_CHANGED and ASSIGNED activities as applicable
- [X] T047 [US2] Implement `GET /api/v1/leads/kanban` controller â€” query `lead_stage_counts` materialised view for totals; paginated lead summaries per stage (25 per column default); scoped by role
- [X] T048 [US2] Implement materialised view refresh job â€” scheduled every 60 seconds via Bull; `REFRESH MATERIALIZED VIEW CONCURRENTLY lead_stage_counts`
- [X] T049 [US2] Implement `GET /api/v1/lead-scoring-config` and `PUT /api/v1/lead-scoring-config` controller + routes â€” CRM Admin only; PUT triggers scoring Bull job; return `recalculation_job_id`
- [X] T050 [US2] Add BANT fields to `updateLead` service â€” persist bant_budget, bant_authority, bant_need, bant_timeline; trigger score recalculation

### Frontend Tests for User Story 2 (TDD -- write first, confirm FAIL before implementing)

- [ ] T075 [P] [US2] Write RTL tests for `useLeads` hook in `frontend/src/modules/leads/hooks/useLeads.test.ts` -- mock `leads.api.ts`; assert fetch on mount, pagination state update, cache invalidation on mutation
- [ ] T076 [P] [US2] Write RTL tests for `LeadKanban` in `frontend/src/modules/leads/components/LeadKanban.test.tsx` -- render 4 columns; assert lead cards appear in correct column; assert PATCH call on drag-drop; assert pagination controls
- [ ] T077 [P] [US2] Write RTL tests for `LeadsListPage` in `frontend/src/modules/leads/pages/LeadsListPage.test.tsx` -- renders Kanban; filter bar triggers re-fetch with correct query params; search input debounces
### Frontend for User Story 2

- [X] T051 [P] [US2] Implement `useLeads` React hook in `frontend/src/modules/leads/hooks/useLeads.ts` â€” fetch, paginate, and cache lead list; call `leads.api.ts` service
- [X] T052 [US2] Implement `LeadKanban` component in `frontend/src/modules/leads/components/LeadKanban.tsx` â€” four columns (NEW/MQL/SQL/UNQUALIFIED), server-side pagination per column, drag-and-drop PATCH stage transition
- [X] T053 [US2] Implement `LeadsListPage` in `frontend/src/modules/leads/pages/LeadsListPage.tsx` â€” embed Kanban; filter bar (stage, source, assigned rep); search

**Checkpoint**: Run Quickstart Scenarios 3 & 4. Unit tests T037 pass. Contract/integration tests T038-T041 pass. Frontend tests T075-T077 written and FAILING before T051-T053 implementation begins. Kanban loads <= 2s.

---

## Phase 5: User Story 3 â€” Lead Conversion (Priority: P3)

**Goal**: Sales Executives convert a qualified (SQL) lead into Account + Contact + Opportunity in one action; all history is preserved and accessible on the new records.

**Independent Test**: Quickstart Scenario 5 â€” convert an SQL lead, verify 3 new records, verify original lead is marked Converted, verify pre-conversion activities appear on Account and Contact.

### Tests for User Story 3 (TDD â€” write first, confirm FAIL before implementing)

- [X] T054 [P] [US3] Write contract test for `POST /api/v1/leads/:id/convert` (201, 400 not-SQL, 409 duplicate-account, 403) in `backend/tests/contract/leads-convert.test.ts`
- [X] T055 [P] [US3] Write integration test for full conversion flow in `backend/tests/integration/lead-conversion.test.ts` â€” verify Account, Contact, Opportunity created; lead marked converted; entity_activities linked
- [X] T056 [P] [US3] Write integration test for duplicate Account detection during conversion in `backend/tests/integration/lead-conversion-dedup.test.ts`

### Implementation for User Story 3

- [X] T057 [US3] Implement `convertLead` service method in `backend/src/modules/leads/lead.service.ts`:
  - Gate: lead must be in SQL stage; reject with `CONVERSION_NOT_ALLOWED` otherwise
  - Detect existing Account by company name; if found and `existing_account_id` not supplied, return `409` with `suggested_account_id`
  - In a single DB transaction: create Account, create Contact, create Opportunity, update lead (`converted = true`, `status = CONVERTED`, set foreign keys, `converted_at`)
  - Duplicate all lead_activities into `entity_activities` linking to new Account and Contact
  - Append CONVERTED activity to lead_activities
- [X] T058 [US3] Implement `POST /api/v1/leads/:id/convert` controller + route â€” RBAC: Sales Executive (own lead) or CRM Admin; validate request body via Zod
- [X] T059 [US3] Implement `GET /api/v1/leads/:id/activities` controller + route â€” return full immutable activity log with actor details, paginated
### Frontend Tests for User Story 3 (TDD -- write first, confirm FAIL before implementing)

- [ ] T078 [P] [US3] Write RTL tests for `LeadConvertModal` in `frontend/src/modules/leads/components/LeadConvertModal.test.tsx` -- assert form pre-fills company name, contact name/email/phone, opportunity name from GET lead response; assert duplicate account warning renders when 409 received; assert redirect to Opportunity on success
- [ ] T079 [P] [US3] Write RTL tests for `LeadDetail` in `frontend/src/modules/leads/components/LeadDetail.test.tsx` -- renders BANT fields; renders activity timeline; Convert button visible only for SQL leads with authorised role; Convert button hidden for other stages
- [ ] T080 [P] [US3] Write RTL tests for `LeadDetailPage` in `frontend/src/modules/leads/pages/LeadDetailPage.test.tsx` -- renders `LeadDetail` with id from route param
- [X] T060 [US3] Implement `LeadConvertModal` component in `frontend/src/modules/leads/components/LeadConvertModal.tsx` â€” pre-fill form from lead data; duplicate account warning; submit calls convert API; redirect to new Opportunity on success
- [X] T061 [US3] Implement `LeadDetail` component in `frontend/src/modules/leads/components/LeadDetail.tsx` â€” full lead record view; BANT section; activity timeline; Convert button (visible only for SQL leads to authorised roles)
- [X] T062 [US3] Implement `LeadDetailPage` in `frontend/src/modules/leads/pages/LeadDetailPage.tsx` â€” embed LeadDetail; route param `:id`

**Checkpoint**: Run Quickstart Scenario 5. Contract tests T054 pass. Integration tests T055-T056 pass. Frontend tests T078-T080 written and FAILING before T060-T062 implementation begins. Re-convert attempt returns 400.

---

## Phase 6: Polish & Cross-Cutting Concerns

**Purpose**: Improvements affecting all stories; RBAC validation; performance; audit completeness.

- [X] T063 [P] Run Quickstart Scenario 7 (RBAC) â€” fix any role leakage found; ensure 403 for all unauthorised operations
- [X] T064 [P] Run Quickstart Scenario 6 (Bulk Import) â€” validate 10,000-row CSV completes within 5 minutes; fix performance if needed
- [X] T065 [P] Add API response time logging middleware in `backend/src/middleware/requestLogger.ts` â€” log P95 metrics per endpoint; alert if > 500ms
- [X] T066 [P] Add OpenAPI/Swagger documentation generation in `backend/src/config/swagger.ts` â€” auto-generated from route + Zod schemas; served at `/api/v1/docs`
### Frontend Tests for Phase 6 (TDD -- write first)

- [ ] T081 [P] Write RTL tests for `leads.api.ts` in `frontend/src/modules/leads/services/leads.api.test.ts` -- mock global fetch; assert correct URLs, headers, and request bodies for each endpoint wrapper; assert 401 triggers redirect
- [ ] T082 [P] Write RTL tests for `LeadForm` in `frontend/src/modules/leads/components/LeadForm.test.tsx` -- renders all fields including BANT; UTM params read-only; source selector options match LeadSource enum; submit calls correct API method
- [ ] T083 Write routing tests in `frontend/src/App.test.tsx` -- assert `/leads` renders `LeadsListPage`; assert `/leads/123` renders `LeadDetailPage`; assert unauthenticated user redirected to `/login`
- [X] T067 [P] Add `leads.api.ts` API client in `frontend/src/modules/leads/services/leads.api.ts` â€” typed fetch wrappers for all leads endpoints; handle 401 â†’ redirect to login
- [X] T068 [P] Implement `LeadForm` component in `frontend/src/modules/leads/components/LeadForm.tsx` â€” create/edit lead; all fields including BANT; UTM params display (read-only on manual entry); source selector
- [X] T069 Run load test simulating 200 concurrent users against leads list + kanban endpoints â€” confirm P95 < 500ms; document results
- [X] T070 [P] Audit all 20 functional requirements (FR-001 â†’ FR-020) against implementation â€” mark each verified or flag gaps
- [X] T071 Run `quickstart.md` all 7 validation scenarios end-to-end â€” all must pass before release sign-off
- [ ] T072 [P] Add `LeadStatus.INCOMPLETE` enum value to `lead.types.ts` and handle in `createLead` service -- when only email is supplied set `status = INCOMPLETE`; add unit test asserting INCOMPLETE status on minimal-field creation; add contract test asserting 201 with `status: "INCOMPLETE"` for email-only POST
- [ ] T073 [P] Wire frontend routes in `frontend/src/App.tsx` -- register `/leads` to `LeadsListPage` and `/leads/:id` to `LeadDetailPage`; add protected route wrapper redirecting unauthenticated users to login
- [ ] T074 Phase 6 Gate -- T063-T073 all complete; T070 FR audit shows all 20 FRs verified; T071 all 7 quickstart scenarios pass; T069 P95 < 500ms confirmed; coverage gate (`npx jest --coverage`) meets 100% thresholds -- BLOCKING before PR creation

---

## Dependencies & Execution Order

### Phase Dependencies

- **Phase 1 (Setup)**: No dependencies â€” start immediately
- **Phase 2 (Foundational)**: Depends on Phase 1 â€” BLOCKS all user stories
- **Phase 3 (US1 â€” Lead Capture)**: Depends on Phase 2 â€” P1 / MVP
- **Phase 4 (US2 â€” Qualification)**: Depends on Phase 2 âœ… + Phase 3 scoring hook in `createLead` â€” begin after T027
- **Phase 5 (US3 â€” Conversion)**: Depends on Phase 3 (Lead model) + Phase 4 (SQL stage) â€” begin after T046
- **Phase 6 (Polish)**: Depends on Phases 3, 4, 5 all complete

### Within Each User Story

1. Tests written first â†’ confirmed FAILING
2. Types / models â†’ services â†’ controllers â†’ routes â†’ frontend
3. Story complete and independently testable before next story begins

### Parallel Opportunities

- T001 â€– T002 (backend init â€– frontend init)
- T007, T008, T009, T010 (migrations can be authored in parallel, applied sequentially)
- T011, T012, T013, T014 (middleware files are independent)
- T018, T019, T020, T021, T022 (all US1 tests parallelizable)
- T037, T038, T039, T040, T041 (all US2 tests parallelizable)
- T054, T055, T056 (all US3 tests parallelizable)
- T063, T064, T065, T066, T067, T068 (polish tasks fully independent)

---

## Implementation Strategy

### MVP First (User Story 1 Only)

1. Complete Phase 1: Setup
2. Complete Phase 2: Foundational (CRITICAL â€” blocks everything)
3. Complete Phase 3: User Story 1 (Lead Capture)
4. **STOP and VALIDATE**: Run Quickstart Scenarios 1 & 2
5. Demo to stakeholders: leads flowing in, assigned, deduplicated âœ…

### Incremental Delivery

1. Setup + Foundational â†’ infrastructure ready
2. US1 (Lead Capture) â†’ independently testable â†’ demo/deploy
3. US2 (Qualification + Kanban) â†’ independently testable â†’ demo/deploy
4. US3 (Conversion) â†’ independently testable â†’ demo/deploy
5. Polish â†’ load test + RBAC audit â†’ production ready

### Parallel Team Strategy (3 developers)

1. All complete Setup + Foundational together (Phases 1â€“2)
2. Dev A: US1 backend (T018â€“T036)
3. Dev B: US2 backend (T037â€“T050) â€” can begin after T027 lands
4. Dev C: Frontend scaffolding (T051â€“T053 Kanban, T060â€“T062 Conversion) in parallel
5. Polish: all three verify RBAC + load test together

---

## Notes

- `[P]` = parallelizable (different files, no unresolved dependencies)
- `[USn]` = maps task to user story for traceability
- TDD: all tests MUST fail before corresponding implementation tasks begin
- Commit after each checkpoint
- Each user story should be independently demonstrable before moving to the next
- Avoid: vague tasks, two tasks touching the same file concurrently, cross-story coupling that breaks independent testability




