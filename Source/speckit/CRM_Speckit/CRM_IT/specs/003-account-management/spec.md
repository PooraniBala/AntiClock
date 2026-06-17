# Feature Specification: Account Management

**Feature Branch**: `003-account-management`

**Created**: 2026-06-16

**Status**: Draft

**Input**: User description: "Account Management module for CRM IT Service Company application — Account Records, Account Hierarchy & Relationships, Account Activity & Engagement, Account Documents & Attachments."

---

## User Scenarios & Testing *(mandatory)*

### User Story 1 — Account Records (Priority: P1)

An Account Manager or Sales Executive needs to create and manage company profiles (accounts) in the CRM. Each account stores all essential company information — name, industry, type, website, address, employee count, revenue, owner — and can be linked to multiple contacts. Accounts can be searched, filtered by type or status, and archived when no longer relevant.

**Why this priority**: Accounts are the central entity of the CRM. Every deal, contact, and activity is ultimately anchored to an account. Without account records, contact linking, opportunity tracking, and lead conversion cannot function.

**Independent Test**: Can be fully tested by creating an account, linking a contact, searching by name or industry, and verifying all fields are stored and retrievable. Delivers standalone value as a company directory.

**Acceptance Scenarios**:

1. **Given** an Account Manager is logged in, **When** they submit a new account with name, industry, type, and owner, **Then** the account is created with status ACTIVE and a unique ID is returned.
2. **Given** an existing account, **When** a contact is linked to it with a role tag, **Then** the contact appears in the account's contact list.
3. **Given** a Sales Executive searches accounts by industry or type, **When** they submit the search, **Then** matching accounts are returned in under 2 seconds.
4. **Given** a CRM Admin, **When** they change an account's status to CHURNED, **Then** the account is marked churned and no longer appears in active account lists by default.
5. **Given** a Sales Executive attempts to delete (archive) an account, **When** the request is submitted, **Then** the system rejects it with a "permission denied" message (only CRM Admin may archive).
6. **Given** an account is created from a converted lead, **When** the account is viewed, **Then** it shows source = CONVERTED and retains the originating lead reference.

---

### User Story 2 — Account Hierarchy & Relationships (Priority: P2)

An Account Manager needs to model parent-child relationships between companies — for example, a regional subsidiary under a global parent. Users can set a parent account on any account, view the full hierarchy tree, and understand the organisational structure of a client group.

**Why this priority**: IT service companies frequently deal with enterprise clients that have multiple subsidiaries. Understanding the hierarchy is essential for account planning and revenue roll-up, but accounts can exist and deliver value independently of hierarchy.

**Independent Test**: Can be fully tested by creating two accounts, setting one as the parent of the other, and verifying the hierarchy view shows the correct parent-child relationship. Independently valuable for enterprise account mapping.

**Acceptance Scenarios**:

1. **Given** two existing accounts, **When** an Account Manager sets Account B as a child of Account A, **Then** Account A shows Account B in its children list and Account B shows Account A as its parent.
2. **Given** a multi-level hierarchy (A → B → C), **When** a user views Account A's hierarchy, **Then** all descendants are shown in a tree structure.
3. **Given** an account with children, **When** a user attempts to set one of its own descendants as its parent, **Then** the system rejects the circular reference with an error.
4. **Given** an account has a parent, **When** the parent is archived, **Then** child accounts remain active and the parent reference is flagged as inactive.

---

### User Story 3 — Account Activity & Engagement (Priority: P3)

An Account Manager wants a unified view of all interactions that have happened with a specific account — pulled from activities logged against linked contacts. They can also add account-level notes directly. An engagement score summarises recent activity frequency, and health indicators flag accounts with no recent interaction.

**Why this priority**: Aggregated activity view and engagement scoring add analytical depth but require US1 and Contact Management to be operational. They are "Should Have" per SRS AC-003 and can be deferred to a later sprint without blocking core account management.

**Independent Test**: Can be tested independently once accounts and contact links exist by seeding activities on linked contacts and verifying they appear in the account-level timeline. Account notes can be tested standalone.

**Acceptance Scenarios**:

1. **Given** an account with linked contacts who have logged activities, **When** a user views the account's activity timeline, **Then** all activities from linked contacts are shown in chronological order.
2. **Given** an Account Manager, **When** they add a note directly on an account, **Then** the note appears at the top of the account's activity timeline marked as an account-level note.
3. **Given** an account with no activities logged in the last 30 days, **When** the account is viewed, **Then** a "Low Engagement" health indicator is shown.
4. **Given** an account with 5 or more activities in the last 30 days, **When** the account is viewed, **Then** the engagement score reflects HIGH and a positive health indicator is shown.

---

### User Story 4 — Account Documents & Attachments (Priority: P4)

Sales Executives and Account Managers need to attach documents (contracts, proposals, SOWs, NDAs) to an account record. Documents are stored with metadata (name, type, version, uploader, date), can be downloaded, and CRM Admins can delete outdated documents.

**Why this priority**: Document management is operationally useful but not blocking for CRM core workflows. It is a "Should Have" feature for Phase 1 and can be deferred if time is constrained.

**Independent Test**: Can be tested independently by uploading a document to an existing account, verifying metadata is stored, and downloading it. Does not depend on hierarchy or engagement features.

**Acceptance Scenarios**:

1. **Given** an Account Manager is viewing an account, **When** they upload a PDF with type "Contract" and version "v1.0", **Then** the document appears in the account's documents list with correct metadata.
2. **Given** a document attached to an account, **When** any authenticated user clicks download, **Then** the file is served correctly with its original filename.
3. **Given** a Sales Executive, **When** they attempt to delete a document, **Then** the system rejects the request (only CRM Admin may delete documents).
4. **Given** a CRM Admin, **When** they delete a document, **Then** the document is removed and no longer accessible.
5. **Given** a document upload exceeding 25 MB, **When** submitted, **Then** the system rejects it with a clear file-size error message.

---

### Edge Cases

- What happens when an account name already exists? — System warns but does not block (account names are not unique identifiers; company name duplicates are legitimate).
- What happens when a linked contact is archived? — The contact-account link remains but the contact is flagged as archived in the account's contact list.
- What happens when all contacts linked to an account are removed? — The account remains active; contact count shows zero.
- What happens when a document upload is interrupted mid-transfer? — The upload is rolled back; no partial document is stored.
- What happens when a circular parent reference is attempted? — System detects the cycle and rejects with a clear error before any change is saved.
- What happens when an account's owner is a user who later leaves the company? — The account retains the owner reference; CRM Admin must reassign ownership manually.

---

## Requirements *(mandatory)*

### Functional Requirements

**US1 — Account Records**

- **FR-001**: System MUST allow Sales Executives, Account Managers, and CRM Admins to create an account with: name (required), industry, account type (Prospect/Customer/Partner/Vendor), website URL, billing address (street, city, state, country, postal code), employee count, annual revenue, and account owner (assigned user).
- **FR-002**: System MUST enforce account status transitions: ACTIVE → INACTIVE → CHURNED (and ACTIVE ↔ INACTIVE). Only CRM Admin may change status to CHURNED or archive an account.
- **FR-003**: System MUST allow all authenticated users to search accounts by name, industry, or account type with results returned in under 2 seconds for up to 50,000 accounts.
- **FR-004**: System MUST paginate account list results (default 25 per page, maximum 100).
- **FR-005**: System MUST allow linking multiple contacts to an account (many-to-many, with role tag per the Contact Management spec).
- **FR-006**: System MUST allow the account owner field to be reassigned to any active CRM user; only CRM Admin or Account Manager may reassign ownership.
- **FR-007**: System MUST record which user created each account and when, and maintain a full audit log of field changes (who changed what, and when).
- **FR-008**: System MUST support account creation via lead conversion, marking the account source as CONVERTED and storing the originating lead reference.
- **FR-009**: System MUST prevent deletion of accounts that have linked open opportunities; archiving is offered instead.

**US2 — Account Hierarchy & Relationships**

- **FR-010**: System MUST allow setting a parent account on any account (one parent, unlimited children).
- **FR-011**: System MUST detect and reject circular parent references before saving.
- **FR-012**: System MUST display the full ancestor and descendant chain (hierarchy tree) for any account, up to 5 levels of depth.
- **FR-013**: System MUST show parent account summary and children list on the account detail view.

**US3 — Account Activity & Engagement**

- **FR-014**: System MUST aggregate and display all contact-level activities for an account on a unified timeline, ordered by date descending.
- **FR-015**: System MUST allow authenticated users to add account-level notes directly (distinct from contact activity notes).
- **FR-016**: System MUST calculate an engagement score (HIGH / MEDIUM / LOW) based on activity frequency in the trailing 30 days: HIGH = 5+ activities, MEDIUM = 2–4, LOW = 0–1.
- **FR-017**: System MUST display a health indicator on the account record showing engagement level and days since last interaction.

**US4 — Account Documents & Attachments**

- **FR-018**: System MUST allow Sales Executives, Account Managers, and CRM Admins to upload documents (PDF, DOCX, XLSX, PNG, JPG) up to 25 MB per file to an account.
- **FR-019**: System MUST store document metadata: file name, document type (Contract/Proposal/SOW/NDA/Other), version label, uploaded by, upload date.
- **FR-020**: System MUST allow any authenticated user to download attached documents.
- **FR-021**: System MUST allow only CRM Admin to delete documents; deletion is permanent (not soft-delete).
- **FR-022**: System MUST reject uploads exceeding 25 MB with a clear error message before the file is transferred.

### Key Entities

- **Account**: A company record — the primary entity. Attributes: id, name, industry, type, website, address (billing), employee count, annual revenue, status, source, owner (user), parent account (optional), created by, created at, updated at.
- **AccountNote**: An account-level note authored by a CRM user. Immutable after creation (append-only, same as contact activities).
- **AccountDocument**: A file attachment on an account. Attributes: id, account id, file name, document type, version, file size, storage path, uploaded by, upload date.
- **AccountHierarchy**: Derived view of parent-child account relationships; not stored as a separate table — computed from the `parent_account_id` field on Account.

---

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Account creation (all required fields) completes in under 30 seconds, including duplicate-name warning if applicable.
- **SC-002**: Account search returns results in under 2 seconds for a dataset of 50,000 accounts.
- **SC-003**: Account hierarchy tree (up to 5 levels) renders in under 2 seconds.
- **SC-004**: Activity timeline for an account with 500+ aggregated entries loads in under 2 seconds.
- **SC-005**: Document upload (up to 25 MB) completes in under 30 seconds on standard broadband.
- **SC-006**: All role-based permission rules are enforced — 100% of unauthorised operations return a permission-denied response (0 bypass incidents in test suite).
- **SC-007**: All account field changes are audit-logged — 100% of create/update/archive operations produce a traceable audit entry.

---

## Assumptions

- Account names are not globally unique; two accounts may share a name (e.g., "Acme Corp India" and "Acme Corp UK" could both exist). The system will warn on exact-match names but not block creation.
- Account owner must be an existing CRM user; the system validates the owner's user ID at creation and update time.
- Documents are stored in the application's configured file storage; the storage backend (local disk, object storage) is an infrastructure concern resolved in planning.
- Phase 1 document preview (in-browser) is out of scope; download-only is sufficient.
- Engagement score is computed on-read (not pre-computed) for Phase 1; if performance is impacted at scale, pre-computation will be introduced in a future phase.
- Account-level notes follow the same append-only immutability rule as contact activities (per Constitution Principle I — audit trail).
- The accounts table is created in this module; the `contact_account_links` junction table established in Contact Management (002) references accounts by UUID and will resolve once this migration runs.
- Annual revenue and employee count are optional free-form fields; no currency conversion or validation against external data sources is required in Phase 1.
- A maximum of 5 levels of parent-child hierarchy is enforced to keep tree rendering performant.
