# Feature Specification: Contact Management

**Feature Branch**: `002-contact-management`

**Created**: 2026-06-16

**Status**: Draft

**SRS Requirements**: CO-001 (Must Have), CO-002 (Must Have)

**Phase**: Phase 1

**Related modules**: Account Management (contacts linked to accounts), Lead Management (contacts created via lead conversion)

---

## User Scenarios & Testing *(mandatory)*

### User Story 1 — Create and Manage Contact Records (Priority: P1)

A Sales Executive or Account Manager needs to store a complete profile for each individual
they interact with at a client or prospect company. A contact must be linkable to one or
more accounts and must carry a role tag that describes their position in the buying or
relationship process.

**Why this priority**: Contacts are the foundational people-data entity. All activities,
tasks, and communications are logged against contacts. Without this, Account Management
and the activity log have no subject to operate on.

**Independent Test**: Create a contact with all fields populated, link it to an account,
assign a role tag (Decision Maker), and retrieve the full contact record. Verifiable
without Interaction History being built.

**Acceptance Scenarios**:

1. **Given** a Sales Executive is logged in, **When** they create a contact with name,
   designation, email, phone, LinkedIn URL, and timezone, **Then** a Contact record is
   saved with all fields persisted and a unique ID assigned.

2. **Given** a Contact record exists, **When** a user links it to an Account, **Then**
   the association is saved and the contact appears in the account's contact list.

3. **Given** multiple contacts exist for the same account, **When** a user views the
   account's contacts, **Then** all associated contacts are listed with their role tags.

4. **Given** a contact is created, **When** a user assigns a role tag (Decision Maker /
   Influencer / End User / Technical POC), **Then** the tag is saved and displayed on
   the contact record.

5. **Given** a Lead is converted (via Lead Management), **When** the conversion completes,
   **Then** a Contact record is automatically created with data from the Lead, linked to
   the new Account, and marked as created via conversion.

6. **Given** a user searches for a contact by name, email, or company, **When** the
   search is submitted, **Then** matching contacts are returned within 2 seconds.

---

### User Story 2 — Log and View Interaction History (Priority: P2)

A Sales Executive or Account Manager needs to record every interaction with a contact —
emails, calls, meetings, demos, notes, and site visits — and view them as a chronological
timeline. They also need to create tasks and reminders tied to a contact to ensure follow-ups
happen on time.

**Why this priority**: Interaction history is what turns a contact record into a living
relationship record. Without it, reps have no visibility into prior communications and
cannot coordinate handoffs.

**Independent Test**: Log a call, an email note, and a meeting against an existing contact.
Create a task with a due date. Verify the activity timeline shows all three interactions
in chronological order, the task appears in the task list, and an overdue alert fires when
the due date passes. Testable without Account Management or Opportunity modules.

**Acceptance Scenarios**:

1. **Given** a Contact record exists, **When** a Sales Executive logs a call with duration
   and outcome note, **Then** the call appears in the contact's activity timeline with
   timestamp, actor, and detail.

2. **Given** a Contact record exists, **When** a user creates a task with a due date,
   priority (High / Medium / Low), and assignee, **Then** the task is saved and appears
   in the contact's task list and the assignee's personal task queue.

3. **Given** a task's due date has passed and it is not marked complete, **When** the
   system checks for overdue tasks, **Then** the assignee receives an in-app overdue alert
   and the task is visually flagged in the UI.

4. **Given** a CRM Admin has connected a Gmail or Outlook mailbox, **When** an email is
   sent to or received from a contact's email address, **Then** the email is automatically
   logged in the contact's activity timeline within 5 minutes of sending/receiving.

5. **Given** a contact has 30+ activity entries, **When** a user views the activity
   timeline, **Then** entries are paginated (25 per page) and load within 2 seconds.

6. **Given** a user marks a task as complete, **When** the update is saved, **Then** the
   task status changes to Completed, a completion timestamp is recorded, and the task
   is removed from the overdue alert list.

---

### Edge Cases

- What happens when a contact is created with an email address that already exists in the
  system? The system must warn the user of a potential duplicate and offer a merge option;
  it must not silently create a duplicate.
- What happens when a contact is linked to an account that is subsequently deleted or
  archived? The contact must remain accessible but its account link should show "Account
  Archived" with a reference to the original account name.
- What happens when auto-log email parsing cannot identify a matching contact by email
  address? The email is queued in an "Unmatched Emails" inbox for CRM Admin review.
- What happens when a task is reassigned after its due date has passed? The new assignee
  receives the overdue alert immediately.
- What happens when the same contact is linked to multiple accounts? All account links
  are stored; the contact appears in each account's contact list.
- What happens when a contact record is created from lead conversion and a contact with
  the same email already exists? The system prompts the user to merge rather than create
  a duplicate.

---

## Requirements *(mandatory)*

### Functional Requirements

**Contact Records**

- **FR-001**: System MUST allow authorised users to create a Contact record with the
  following fields: first name, last name, designation/job title, email (required),
  phone, LinkedIn URL, timezone, and notes.
- **FR-002**: System MUST enforce email uniqueness per contact; duplicate email detection
  MUST run on every contact creation and offer a merge option if a match is found.
- **FR-003**: System MUST allow a contact to be linked to one or more Account records;
  a contact with no account link is valid (standalone contact).
- **FR-004**: System MUST support assigning exactly one role tag per contact-account
  relationship from a fixed set: Decision Maker, Influencer, End User, Technical POC.
  A contact may hold different role tags at different accounts.
- **FR-005**: System MUST allow users to update any contact field at any time; all updates
  MUST be reflected immediately in search results and account contact lists.
- **FR-006**: System MUST support full-text search across contact first name, last name,
  email, company name, and designation.
- **FR-007**: System MUST automatically create a Contact record when a Lead is converted
  via the Lead Management module, pre-filling all available fields from the Lead.
- **FR-008**: System MUST enforce RBAC: Sales Executives and Account Managers can create
  and edit contacts; CRM Admins have full access including delete; read access is granted
  to all authenticated roles.

**Interaction History**

- **FR-009**: System MUST allow users to manually log the following interaction types
  against a contact: Email, Call, Meeting, Demo, Note, Site Visit.
- **FR-010**: Each activity log entry MUST capture: interaction type, date/time, actor,
  duration (for calls and meetings), outcome/notes, and linked contact.
- **FR-011**: System MUST display all activity entries for a contact in a chronological
  timeline, paginated at 25 entries per page, sortable by date descending by default.
- **FR-012**: System MUST allow users to create Tasks against a contact with: title,
  description, due date, priority (High / Medium / Low), and assignee (defaults to
  current user).
- **FR-013**: System MUST display tasks in the contact's task list and in the assignee's
  personal task queue, sorted by due date ascending.
- **FR-014**: System MUST trigger an in-app overdue alert when a task's due date passes
  and the task has not been marked complete; the alert MUST be visible to the assignee.
- **FR-015**: System MUST allow users to mark a task as Complete; completion MUST record
  a timestamp and remove the task from overdue alerts.
- **FR-016**: System MUST auto-log emails from a connected Gmail or Outlook mailbox
  within 5 minutes of send/receive when the email address matches a contact's email.
- **FR-017**: Emails that cannot be matched to a contact by email address MUST be placed
  in an "Unmatched Emails" queue accessible to CRM Admin.
- **FR-018**: All activity log entries MUST be immutable once created (append-only);
  corrections are made by adding a new entry with a note referencing the original.

### Key Entities

- **Contact**: Attributes — id, first name, last name, email (unique), phone, designation,
  linkedin_url, timezone, notes, status (Active / Archived), created_by, created_at,
  updated_at, source (MANUAL / CONVERTED).
- **ContactAccountLink**: Junction — contact_id, account_id, role_tag (Decision Maker /
  Influencer / End User / Technical POC), linked_at. Composite PK: (contact_id, account_id).
- **ContactActivity**: Immutable log — id, contact_id, actor_id, interaction_type (EMAIL /
  CALL / MEETING / DEMO / NOTE / SITE_VISIT / EMAIL_AUTO_LOGGED), occurred_at, duration_minutes,
  outcome, detail, created_at.
- **ContactTask**: id, contact_id, title, description, due_date, priority (HIGH / MEDIUM /
  LOW), assignee_id, status (OPEN / COMPLETE / OVERDUE), completed_at, created_by, created_at.
- **UnmatchedEmail**: id, from_address, to_address, subject, received_at, raw_preview,
  reviewed_by, reviewed_at.

---

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: A new contact record can be created, all fields saved, and the record
  retrieved within 3 seconds of submission.
- **SC-002**: Duplicate email detection fires on every contact creation with zero false
  negatives for exact email matches.
- **SC-003**: Contact full-text search returns results within 2 seconds for a dataset of
  up to 50,000 contacts.
- **SC-004**: A contact's activity timeline with up to 500 entries loads within 2 seconds.
- **SC-005**: Auto-logged emails from connected mailboxes appear on the contact's activity
  timeline within 5 minutes of send/receive, with 100% match rate for exact email address
  matches.
- **SC-006**: Overdue task alerts are triggered within 15 minutes of a task's due date
  passing, with zero missed alerts for tasks in OPEN status.
- **SC-007**: Zero duplicate Contact records are created by the lead conversion flow when
  a contact with the same email already exists.
- **SC-008**: All contact mutations (create, update, link, tag) are captured in the system
  audit log with actor and timestamp.

---

## Assumptions

- Account records exist before contacts are linked to them; creating a contact does not
  implicitly create an account.
- Email auto-logging requires a CRM Admin to connect a Gmail or Outlook mailbox via OAuth
  in a settings screen; this connection setup is out of scope for this spec and is handled
  by the Integrations module (Phase 2). Phase 1 supports manual email logging only; the
  auto-log infrastructure (FR-016, FR-017) is built in Phase 1 but requires the mailbox
  integration to be active to fire.
- A contact may exist without being linked to any account (standalone contact for
  prospecting purposes).
- The role tag (Decision Maker / Influencer / End User / Technical POC) is scoped to
  the contact-account relationship, not the contact globally; a contact can be a Decision
  Maker at one account and an Influencer at another.
- Task assignees must be existing CRM users; assigning to a non-user email is not supported
  in Phase 1.
- Overdue alerts are in-app notifications only in Phase 1; email/SMS alert channels are
  Phase 2.
- Contact merge resolves to one surviving record; activities and account links from both
  records are preserved on the surviving record.
- RBAC follows the constitution: Sales Executives and Account Managers can manage contacts
  they created or are assigned to; CRM Admins can manage all contacts.
