# Tasks: Account Management

**Input**: Design documents from `specs/003-account-management/`

**Prerequisites**: plan.md âœ… | spec.md âœ… | research.md âœ… | data-model.md âœ… | contracts/accounts-api.md âœ… | quickstart.md âœ…

**Tech Stack**: Node.js 20 + TypeScript 5.x, Express.js 4.x, PostgreSQL 15+, Knex.js, Zod, multer, Jest + Supertest, React 18 + TypeScript

**Organization**: Tasks are grouped by user story to enable independent implementation and testing of each story.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: Which user story this task belongs to

---

## Phase 1: Setup

**Purpose**: Module scaffolding and migration files â€” no shared infrastructure changes needed (already exists from 001/002).

- [X] T001 Create module directory structure: `backend/src/modules/accounts/` with empty placeholder files (account.types.ts, account.validator.ts, account.model.ts, account.service.ts, account.controller.ts, account.router.ts)
- [X] T002 [P] Create migration `backend/src/db/migrations/010_create_accounts_table.ts` with accounts table, enums (account_type_enum, account_status_enum, account_source_enum), GIN FTS index, B-tree indexes on status/owner_id/parent_account_id, and account_audit_log table
- [X] T003 [P] Create migration `backend/src/db/migrations/011_create_account_notes_table.ts` with account_notes table and B-tree index on (account_id, created_at DESC)
- [X] T004 [P] Create migration `backend/src/db/migrations/012_create_account_documents_table.ts` with account_documents table, document_type_enum, and B-tree index on (account_id, uploaded_at DESC)
- [X] T005 Create frontend module directory structure: `frontend/src/modules/accounts/` with subdirectories services/, hooks/, components/, pages/

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Core types, validation schemas, and base model functions â€” MUST be complete before any user story implementation.

**âš ï¸ CRITICAL**: No user story work can begin until this phase is complete.

- [X] T006 Define all TypeScript types and enums in `backend/src/modules/accounts/account.types.ts`: AccountType, AccountStatus, AccountSource, DocumentType enums; Account, AccountAuditLog, AccountNote, AccountDocument interfaces; CreateAccountDto, UpdateAccountDto, ListAccountsQuery, PaginatedResult<T>, CreateNoteDto, UploadDocumentDto DTOs
- [X] T007 Implement Zod validation schemas in `backend/src/modules/accounts/account.validator.ts`: createAccountSchema (name required, account_type enum, website URL optional, owner_id UUID), updateAccountSchema (all fields optional), statusSchema (status enum + transition rules), ownerSchema, parentSchema, listAccountsSchema (q, account_type, status, owner_id, page, limit), createNoteSchema (content required), uploadDocumentSchema (document_type enum, version_label optional)
- [X] T008 Install multer: run `npm install multer @types/multer` in `backend/`

**Checkpoint**: Types + validators + multer ready â€” user story implementation can begin.

---

## Phase 3: User Story 1 â€” Account Records (Priority: P1) ðŸŽ¯ MVP

**Goal**: Full account CRUD with status transitions, owner reassignment, audit logging, duplicate-name warning, lead-conversion source, and contact linking via existing junction table.

**Independent Test**: Create an account â†’ search by name â†’ change status â†’ reassign owner â†’ archive (admin) â†’ verify audit log has all entries. Verifiable with curl commands from quickstart.md Scenario 1.

### Contract Tests for US1

> **Write FIRST, ensure they FAIL before implementation**

- [X] T009 [P] [US1] Write contract tests for POST/GET /accounts in `backend/tests/contract/accounts-create.test.ts` (201 on valid create, duplicate_warning flag, 400 on missing name, 401 without token, 403 for wrong role)
- [X] T010 [P] [US1] Write contract tests for GET /accounts, GET /accounts/:id, PATCH /accounts/:id in `backend/tests/contract/accounts-read.test.ts` (200 with pagination, 404 on unknown id, field updates, 403 SE editing others account)
- [X] T011 [P] [US1] Write contract tests for PATCH /accounts/:id/status, PATCH /accounts/:id/owner, DELETE /accounts/:id in `backend/tests/contract/accounts-status.test.ts` (valid transitions, 400 on invalid transition, 403 SE archive attempt, 204 admin archive, 400 HAS_OPEN_OPPORTUNITIES)
- [X] T012 [P] [US1] Write contract tests for GET /accounts/:id/audit-log in `backend/tests/contract/accounts-audit.test.ts` (200 paginated entries, 403 SE access, 404 unknown account)

### Implementation for US1

- [X] T013 [US1] Implement account model functions in `backend/src/modules/accounts/account.model.ts`: insertAccount, findAccountById, findAccountByName (for duplicate check), updateAccount, archiveAccount, listAccounts (FTS via to_tsvector), changeAccountStatus, reassignOwner; insertAuditLog, listAuditLog. Use named import `{ db } from '../../db/knex'`
- [X] T014 [US1] Implement account service in `backend/src/modules/accounts/account.service.ts`: createAccount (duplicate-name warning, audit log), patchAccount (RBAC: SE own accounts only), archiveAccountById (check open opportunities â€” returns empty for now since Opportunity module not yet built), changeStatus (validate transitions, CHURNED admin-only), reassignOwner, getAccounts, getAccountById (includes engagement_score + days_since_last_interaction computed on-read), getAuditLog. Use `createError(message, statusCode, code)` signature from `../../middleware/errorHandler`
- [X] T015 [US1] Implement account controller handlers in `backend/src/modules/accounts/account.controller.ts`: handleCreateAccount, handleListAccounts, handleGetAccount, handlePatchAccount, handleChangeStatus, handleReassignOwner, handleArchiveAccount, handleGetAuditLog
- [X] T016 [US1] Implement account router in `backend/src/modules/accounts/account.router.ts`: mount all US1 endpoints (POST /, GET /, GET /:id, PATCH /:id, PATCH /:id/status, PATCH /:id/owner, DELETE /:id, GET /:id/audit-log) with authenticate middleware and requireRoles guards per contracts/accounts-api.md
- [X] T017 [US1] Mount accountRouter in `backend/src/app.ts`: `import accountRouter from './modules/accounts/account.router'` and `app.use('/api/v1/accounts', accountRouter)`
- [X] T018 [US1] Write integration test for account record full lifecycle in `backend/tests/integration/account-records.test.ts`: create â†’ search â†’ update â†’ status change â†’ owner reassign â†’ archive â†’ audit log verification
- [X] T019 [P] [US1] Write unit test for engagement score computation in `backend/tests/unit/account-engagement.test.ts`: HIGH (â‰¥5 activities), MEDIUM (2-4), LOW (0-1), edge case (0 activities)
- [X] T020 [P] [US1] Create frontend API service `frontend/src/modules/accounts/services/accounts.api.ts`: typed fetch wrappers for all US1 endpoints (createAccount, listAccounts, getAccount, patchAccount, changeStatus, reassignOwner, archiveAccount, getAuditLog)
- [X] T021 [US1] Create React hook `frontend/src/modules/accounts/hooks/useAccounts.ts`: state management for list/search with duplicateWarning handling
- [X] T022 [US1] Create `frontend/src/modules/accounts/components/AccountForm.tsx`: create/edit form with all fields (name, industry, account_type, website, billing address, employee_count, annual_revenue, owner_id); show duplicate-warning banner when API returns duplicate_warning: true
- [X] T023 [US1] Create `frontend/src/modules/accounts/pages/AccountsListPage.tsx`: searchable, filterable (type/status), paginated table with create button
- [X] T024 [US1] Create `frontend/src/modules/accounts/components/AccountDetail.tsx`: account detail card with status badge, owner display, archive button (CRM Admin only), status-change dropdown (Admin/AM)
- [X] T025 [US1] Create `frontend/src/modules/accounts/pages/AccountDetailPage.tsx`: tabbed view shell (Profile / Hierarchy / Notes+Activities / Documents); render Profile tab using AccountDetail

**Checkpoint**: Account Records fully functional â€” create, search, update, status change, archive, audit log all work independently.

---

## Phase 4: User Story 2 â€” Account Hierarchy & Relationships (Priority: P2)

**Goal**: Set/remove parent account, view full ancestor+descendant tree up to 5 levels, detect and reject circular references.

**Independent Test**: Create parent + child â†’ set parent â†’ view hierarchy tree â†’ attempt circular reference (child as parent's parent) â†’ verify 400 CIRCULAR_REFERENCE. See quickstart.md Scenario 2.

### Contract Tests for US2

- [X] T026 [P] [US2] Write contract tests for PATCH /accounts/:id/parent and GET /accounts/:id/hierarchy in `backend/tests/contract/accounts-hierarchy.test.ts` (set parent 200, remove parent null 200, circular reference 400, parent not found 404, hierarchy tree structure correct)

### Implementation for US2

- [X] T027 [US2] Add hierarchy model functions to `backend/src/modules/accounts/account.model.ts`: setParentAccount, getHierarchyTree (recursive CTE with max 5 levels â€” ancestors + descendants), getAncestorIds (for circular reference check)
- [X] T028 [US2] Add hierarchy service functions to `backend/src/modules/accounts/account.service.ts`: setParent (circular-reference detection via getAncestorIds, then setParentAccount + audit log), getHierarchy
- [X] T029 [US2] Add hierarchy controller handlers to `backend/src/modules/accounts/account.controller.ts`: handleSetParent, handleGetHierarchy
- [X] T030 [US2] Add hierarchy routes to `backend/src/modules/accounts/account.router.ts`: PATCH /:id/parent (AM, ADMIN), GET /:id/hierarchy (SE, AM, ADMIN)
- [X] T031 [US2] Write unit tests for circular reference detection in `backend/tests/unit/account-hierarchy.test.ts`: direct cycle (Aâ†’Bâ†’A), indirect cycle (Aâ†’Bâ†’Câ†’A), valid parent (no cycle), self-parent
- [X] T032 [US2] Create `frontend/src/modules/accounts/components/AccountHierarchyTree.tsx`: recursive tree component rendering ancestors above and children below the current account; "Set Parent" button (AM/ADMIN only); remove parent link
- [X] T033 [US2] Wire AccountHierarchyTree into the Hierarchy tab of `frontend/src/modules/accounts/pages/AccountDetailPage.tsx`

**Checkpoint**: Hierarchy fully functional â€” parent-child relationships, tree view, and circular-reference protection all work.

---

## Phase 5: User Story 3 â€” Account Activity & Engagement (Priority: P3)

**Goal**: Unified timeline aggregating contact activities + account notes; engagement score (HIGH/MEDIUM/LOW) and health indicator on account detail view; add account notes directly.

**Independent Test**: Add account note â†’ seed contact activities on linked contacts â†’ view /accounts/:id/activities â†’ verify ACCOUNT_NOTE and CONTACT_ACTIVITY entries in correct order â†’ check engagement_score field on GET /accounts/:id. See quickstart.md Scenario 3.

### Contract Tests for US3

- [X] T034 [P] [US3] Write contract tests for POST /accounts/:id/notes, GET /accounts/:id/notes, GET /accounts/:id/activities in `backend/tests/contract/accounts-notes.test.ts` (201 on note create, 405 on DELETE/PUT note, paginated timeline with both source types, engagement_score in account detail)

### Implementation for US3

- [X] T035 [US3] Add notes model functions to `backend/src/modules/accounts/account.model.ts`: insertAccountNote, listAccountNotes; add aggregated timeline query getAccountTimeline (UNION of account_notes + contact_activities for linked contacts, ordered by occurred_at DESC, paginated)
- [X] T036 [US3] Add notes and timeline service functions to `backend/src/modules/accounts/account.service.ts`: addNote, getNotes, getTimeline; engagement score already computed in getAccountById (T014) â€” verify it uses the correct 30-day window query
- [X] T037 [US3] Add notes and timeline controller handlers to `backend/src/modules/accounts/account.controller.ts`: handleAddNote, handleGetNotes, handleGetTimeline; add handleNoteNotAllowed (returns 405) for DELETE/PUT/PATCH on notes
- [X] T038 [US3] Add notes and timeline routes to `backend/src/modules/accounts/account.router.ts`: POST /:id/notes, GET /:id/notes, DELETE /:id/notes/:noteId â†’ 405, PUT /:id/notes/:noteId â†’ 405, GET /:id/activities
- [X] T039 [US3] Create `frontend/src/modules/accounts/components/AccountActivityTimeline.tsx`: paginated unified timeline rendering ACCOUNT_NOTE items (with note content) and CONTACT_ACTIVITY items (with contact name, interaction type, duration); includes AccountNoteForm inline
- [X] T040 [US3] Create `frontend/src/modules/accounts/components/AccountNoteForm.tsx`: simple textarea + submit form for adding account-level notes
- [X] T041 [US3] Update `frontend/src/modules/accounts/components/AccountDetail.tsx`: add engagement_score badge (HIGH=green, MEDIUM=amber, LOW=red) and days_since_last_interaction display; Low Engagement warning when score is LOW
- [X] T042 [US3] Wire AccountActivityTimeline into the Notes+Activities tab of `frontend/src/modules/accounts/pages/AccountDetailPage.tsx`

**Checkpoint**: Activity timeline and engagement indicators fully functional â€” notes append-only, timeline aggregates both sources, engagement score reflects 30-day activity window.

---

## Phase 6: User Story 4 â€” Account Documents & Attachments (Priority: P4)

**Goal**: Upload documents (PDF/DOCX/XLSX/PNG/JPG, max 25 MB) to an account, store metadata, download, and admin-only delete.

**Independent Test**: Upload a PDF â†’ list documents â†’ download â†’ SE delete attempt (403) â†’ admin delete (204) â†’ oversized upload (413) â†’ unsupported type (422). See quickstart.md Scenario 4.

### Contract Tests for US4

- [X] T043 [P] [US4] Write contract tests for POST /accounts/:id/documents, GET /accounts/:id/documents, GET /accounts/:id/documents/:docId/download, DELETE /accounts/:id/documents/:docId in `backend/tests/contract/accounts-documents.test.ts` (201 on valid upload, 413 on >25MB, 422 on wrong MIME, 403 SE delete, 204 admin delete, 200 download with Content-Disposition header)

### Implementation for US4

- [X] T044 [US4] Create upload directory: ensure `backend/uploads/accounts/` exists (add creation logic to server startup in `backend/src/server.ts` using `fs.mkdirSync`)
- [X] T045 [US4] Add document model functions to `backend/src/modules/accounts/account.model.ts`: insertDocument, listDocuments, findDocumentById, deleteDocument
- [X] T046 [US4] Add document service functions to `backend/src/modules/accounts/account.service.ts`: uploadDocument (validate MIME type against allowed list, write file to `uploads/accounts/<uuid>-<originalname>`, insert metadata), getDocuments, downloadDocument (resolve absolute path, return storage_path + file_name), removeDocument (delete DB row + fs.unlinkSync file)
- [X] T047 [US4] Configure multer middleware in `backend/src/modules/accounts/account.router.ts`: `multer({ storage: multer.memoryStorage(), limits: { fileSize: 25 * 1024 * 1024 } })` â€” use memoryStorage for MIME validation before disk write
- [X] T048 [US4] Add document controller handlers to `backend/src/modules/accounts/account.controller.ts`: handleUploadDocument (multer middleware applied), handleListDocuments, handleDownloadDocument (res.download()), handleDeleteDocument
- [X] T049 [US4] Add document routes to `backend/src/modules/accounts/account.router.ts`: POST /:id/documents (multer + SE/AM/ADMIN), GET /:id/documents (all auth), GET /:id/documents/:docId/download (all auth), DELETE /:id/documents/:docId (ADMIN only)
- [X] T050 [US4] Write integration test for document upload/download/delete in `backend/tests/integration/account-documents.test.ts`: upload small PDF â†’ verify metadata â†’ download â†’ admin delete â†’ verify 404 on re-download
- [X] T051 [US4] Create `frontend/src/modules/accounts/components/AccountDocumentList.tsx`: table of uploaded documents with file name, type, version, size, upload date; Download button (all roles); Delete button (CRM Admin only with confirm dialog); Upload form (file input + document_type select + version_label)
- [X] T052 [US4] Wire AccountDocumentList into the Documents tab of `frontend/src/modules/accounts/pages/AccountDetailPage.tsx`

**Checkpoint**: Document management fully functional â€” upload with validation, download, and admin-only delete all work.

---

## Phase 7: Polish & Cross-Cutting Concerns

**Purpose**: Integration wiring, hardening, and end-to-end validation.

- [X] T053 Add `.gitignore` entry for `backend/uploads/` to prevent accidental commit of uploaded files (edit `backend/.gitignore`)
- [X] T054 [P] Add multer error handler to `backend/src/middleware/errorHandler.ts`: catch `MulterError` with code `LIMIT_FILE_SIZE` and return HTTP 413 with message "File exceeds 25 MB limit"
- [X] T055 [P] Add account router export to `backend/src/app.ts` RBAC integration test: verify unauthenticated requests to all new endpoints return 401
- [X] T056 Run full account test suite and verify coverage â‰¥ 80%: `cd backend && NODE_ENV=test npx jest tests/contract/accounts-*.test.ts tests/integration/account-*.test.ts tests/unit/account-*.test.ts --runInBand --coverage`
- [X] T057 Run quickstart.md Scenario 1â€“5 manually with curl and confirm all expected responses
- [X] T058 [P] Add accounts navigation link to frontend sidebar/navigation component (wherever leads and contacts links are rendered)
- [X] T059 [P] Add React Router routes for `/accounts` and `/accounts/:id` in `frontend/src/App.tsx` (or wherever routing is defined), pointing to AccountsListPage and AccountDetailPage
- [X] T060 Verify TypeScript compiles without errors: `cd backend && npx tsc --noEmit` and `cd frontend && npx tsc --noEmit`

---

## Dependencies & Execution Order

### Phase Dependencies

- **Phase 1 (Setup)**: No dependencies â€” start immediately; T002/T003/T004 parallel
- **Phase 2 (Foundational)**: Depends on Phase 1 â€” BLOCKS all user story phases
- **Phase 3 (US1 Account Records)**: Depends on Phase 2 â€” PRIMARY MVP
- **Phase 4 (US2 Hierarchy)**: Depends on Phase 2 â€” can start after Phase 2 (builds on account.model.ts from US1 but adds new functions)
- **Phase 5 (US3 Notes/Activity)**: Depends on Phase 3 (account notes require accounts table + account model)
- **Phase 6 (US4 Documents)**: Depends on Phase 2 (independent of US2/US3 beyond base account model)
- **Phase 7 (Polish)**: Depends on all story phases

### User Story Dependencies

- **US1 (P1)**: After Foundational â€” no story dependencies
- **US2 (P2)**: After Foundational â€” extends account.model.ts but does not depend on US1 completion
- **US3 (P3)**: After US1 â€” requires accounts table and account detail endpoint
- **US4 (P4)**: After Foundational â€” independent of US2/US3

### Within Each User Story

- Contract tests MUST be written and FAIL before implementation
- Model functions before service functions
- Service functions before controller handlers
- Controller handlers before router registration
- Backend complete before frontend components

### Parallel Opportunities

- T002, T003, T004 (migrations) â€” parallel
- T009, T010, T011, T012 (US1 contract tests) â€” parallel
- T020, T021 (frontend API service + hook) â€” parallel
- T026, T031 (US2 contract test + hierarchy unit test) â€” parallel
- T034 (US3 contract tests) â€” parallel with US2 work
- T043 (US4 contract tests) â€” parallel with US2/US3 work
- T053, T054, T055, T058, T059 (polish tasks) â€” parallel

---

## Parallel Example: User Story 1

```bash
# Run all US1 contract tests in parallel (write first, confirm they fail):
Task T009: accounts-create.test.ts
Task T010: accounts-read.test.ts
Task T011: accounts-status.test.ts
Task T012: accounts-audit.test.ts

# Run frontend tasks in parallel after backend US1 is complete:
Task T020: accounts.api.ts
Task T021: useAccounts.ts
```

---

## Implementation Strategy

### MVP First (User Story 1 Only)

1. Complete Phase 1: Setup (T001â€“T005)
2. Complete Phase 2: Foundational (T006â€“T008)
3. Complete Phase 3: User Story 1 (T009â€“T025)
4. **STOP and VALIDATE**: Run quickstart.md Scenario 1, verify all 6 acceptance scenarios pass
5. Demo account creation, search, status transitions, archiving

### Incremental Delivery

1. Phase 1 + 2 â†’ Foundation ready
2. Phase 3 (US1) â†’ Account Records MVP â€” standalone company directory
3. Phase 4 (US2) â†’ Add hierarchy â€” enterprise account mapping
4. Phase 5 (US3) â†’ Add activity/engagement â€” relationship health visibility
5. Phase 6 (US4) â†’ Add documents â€” contract and proposal management
6. Phase 7 â†’ Polish and ship

### Parallel Team Strategy

With multiple developers after Phase 2:
- Developer A: US1 (Account Records) â€” critical path
- Developer B: US2 (Hierarchy) â€” can start after Phase 2
- Developer C: US4 (Documents) â€” can start after Phase 2 independently

---

## Notes

- `[P]` tasks affect different files and have no incomplete task dependencies
- `[Story]` label maps every task to its user story for traceability
- All `createError` calls use signature: `createError(message, statusCode, code, details?)`
- All db imports use named import: `import { db } from '../../db/knex'`
- multer returns HTTP 413 for oversized files â€” map in errorHandler (T054)
- Append-only notes: 405 handlers required (same pattern as contact activities in 002)
- Engagement score: computed in getAccountById service function â€” COUNT contact_activities WHERE occurred_at >= NOW() - INTERVAL '30 days' for all linked contacts
- Circular reference check: traverse ancestors of proposed parent using recursive CTE; if current account id appears, reject with 400 CIRCULAR_REFERENCE
- Upload directory `backend/uploads/accounts/` must be created at server startup (T044)
