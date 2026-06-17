# Feature Specification: Lead Management

**Feature Branch**: `001-lead-management`

**Created**: 2026-06-16

**Status**: Draft

**SRS Requirements**: LM-001 (Must Have), LM-002 (Must Have), LM-003 (Should Have)

**Phase**: Phase 1

---

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Lead Capture from Multiple Sources (Priority: P1)

A Sales Executive or Marketing team member receives inquiries from various channels —
web forms, email, LinkedIn, referrals, and manual entry. The system must capture these
leads consistently, regardless of source, and immediately assign them to the right
sales rep without manual intervention.

**Why this priority**: Without reliable lead capture, no other module has data to operate on.
This is the entry point of the entire sales funnel.

**Independent Test**: A tester submits a web form lead, emails a lead to the intake address,
and manually creates a lead — all three appear in the Lead list with correct source tags,
UTM parameters (where applicable), and are auto-assigned to a sales rep. Verifiable
without any other module being built.

**Acceptance Scenarios**:

1. **Given** a prospect submits a web form with name, company, email, and service interest,
   **When** the form is submitted,
   **Then** a new Lead record is created with source = "Web Form", UTM parameters captured,
   and the lead is auto-assigned to a sales rep per the active assignment rule.

2. **Given** an email arrives at the CRM intake address from a prospect,
   **When** the email is parsed,
   **Then** a Lead record is created with source = "Email" and the sender's details populated.

3. **Given** a Sales Executive manually enters a lead via the CRM UI,
   **When** the form is saved,
   **Then** a Lead record is created with source = "Manual Entry" and assigned to the
   entering user by default (overridable).

4. **Given** a lead is submitted that matches an existing lead by email or phone,
   **When** the system detects the duplicate,
   **Then** the user is alerted and offered a merge option; no duplicate record is silently created.

---

### User Story 2 - Lead Qualification and Scoring (Priority: P2)

A Sales Executive or CRM Admin needs to evaluate which leads are worth pursuing. The
system must score leads automatically based on configurable criteria and present them
on a Kanban board so reps can prioritise their pipeline.

**Why this priority**: Qualification turns raw leads into actionable pipeline; without it,
reps have no way to prioritise effort across large lead volumes.

**Independent Test**: Create 5 leads with varying company sizes, industries, and engagement
levels. Verify the scoring engine assigns different scores, the leads are categorised
(MQL / SQL / Unqualified), and the Kanban board reflects their current stage. Testable
without Lead Conversion being built.

**Acceptance Scenarios**:

1. **Given** a Lead record exists with company size, industry, and budget information,
   **When** the scoring engine evaluates it,
   **Then** a numeric score is calculated and displayed, and the lead is categorised as
   MQL, SQL, or Unqualified based on configurable thresholds.

2. **Given** a CRM Admin updates the scoring criteria (e.g., raises the weight for "Enterprise" company size),
   **When** the configuration is saved,
   **Then** all existing lead scores are recalculated within 5 minutes and categories updated.

3. **Given** a Sales Executive views the Lead Qualification Kanban board,
   **When** they drag a lead from "MQL" to "SQL",
   **Then** the lead's stage is updated, the action is logged in the lead's activity history,
   and the lead score reflects the manual override.

4. **Given** a lead is being created or updated with BANT fields,
   **When** the rep fills in Budget, Authority, Need, and Timeline information,
   **Then** these fields contribute to the lead score and are displayed in the BANT
   qualification section of the lead record.

---

### User Story 3 - Lead Conversion to Account, Contact, and Opportunity (Priority: P3)

A Sales Executive with a qualified (SQL) lead needs to convert it into the CRM's core
entities — Account, Contact, and Opportunity — in a single action, preserving all
history and activities logged against the original lead.

**Why this priority**: Conversion is the handoff from marketing/prospecting to active sales.
It depends on Capture (P1) and Qualification (P2) being functional first.

**Independent Test**: Convert a lead that has logged calls, emails, and notes. Verify that
an Account, Contact, and Opportunity are created with pre-filled data from the lead,
and that all prior activity history is visible on the new records. The original lead
record should be marked "Converted" and linked to the new entities.

**Acceptance Scenarios**:

1. **Given** a lead is categorised as SQL,
   **When** a Sales Executive clicks "Convert Lead",
   **Then** the system presents a confirmation screen pre-filled with Account name,
   Contact details, and an Opportunity name derived from the lead.

2. **Given** the conversion is confirmed,
   **When** the system processes it,
   **Then** an Account record, a Contact record, and an Opportunity record are created;
   the Lead is marked "Converted" and linked to all three; all prior activities
   (calls, emails, notes) are accessible from the new records.

3. **Given** an Account with the same company name already exists,
   **When** the conversion screen is shown,
   **Then** the system suggests merging the contact into the existing Account rather
   than creating a duplicate Account.

4. **Given** the conversion completes,
   **When** any team member views the original lead,
   **Then** the lead record shows "Converted" status with links to the resulting
   Account, Contact, and Opportunity — no data is deleted.

---

### Edge Cases

- What happens when a lead is submitted with only an email address and no other fields?
  System must create the lead with available data and flag it as "Incomplete" for follow-up.
- What happens if the auto-assignment rule has no eligible reps (e.g., all reps at capacity
  or territory unmapped)? Lead must be placed in an "Unassigned" queue visible to CRM Admin.
- What happens if duplicate detection fires during bulk import (100+ leads)?
  Each duplicate must be flagged in the import report; valid records proceed; duplicates
  are held for manual review.
- What happens if a lead's scoring criteria field (e.g., company size) is empty?
  The field contributes 0 to the score; the lead is not blocked from creation.
- What happens if a conversion creates an Account that already exists?
  User is prompted to link to the existing Account; a second identical Account is never
  silently created.

---

## Requirements *(mandatory)*

### Functional Requirements

**Lead Capture**

- **FR-001**: System MUST capture leads from web forms, email, LinkedIn import, referral entry, and manual entry via the CRM UI.
- **FR-002**: System MUST auto-assign newly captured leads to sales reps based on configurable rules: territory, service type, or round-robin rotation.
- **FR-003**: System MUST detect duplicate leads by matching on email address and/or phone number at time of creation or import.
- **FR-004**: System MUST present a merge option when a duplicate is detected; it MUST NOT silently create duplicate records.
- **FR-005**: System MUST capture and store UTM parameters (source, medium, campaign, term, content) for leads arriving via web form or tracked URLs.
- **FR-006**: System MUST record the lead source (Web Form, Email, LinkedIn, Referral, Manual) on every Lead record.
- **FR-007**: System MUST place leads with no eligible auto-assignment target into an "Unassigned" queue visible to CRM Admin.

**Lead Qualification**

- **FR-008**: System MUST provide a configurable scoring engine where CRM Admin can assign weights to criteria: company size, industry, estimated budget, and engagement level.
- **FR-009**: System MUST automatically calculate and display a numeric lead score on each Lead record whenever the lead's data or scoring configuration changes.
- **FR-010**: System MUST categorise each lead as MQL, SQL, or Unqualified based on configurable score thresholds set by CRM Admin.
- **FR-011**: System MUST support BANT fields (Budget, Authority, Need, Timeline) on the Lead record; these fields MUST contribute to the lead score.
- **FR-012**: System MUST provide a Kanban board view of leads grouped by qualification stage (New, MQL, SQL, Unqualified) with drag-and-drop stage transitions.
- **FR-013**: System MUST log every stage change (manual or automated) in the Lead's activity history with timestamp and actor.
- **FR-014**: System MUST recalculate all lead scores within 5 minutes of a scoring configuration change by CRM Admin.

**Lead Conversion**

- **FR-015**: System MUST allow one-click conversion of an SQL lead into an Account, Contact, and Opportunity from the lead detail view.
- **FR-016**: System MUST pre-fill the conversion form with data from the Lead record (company name → Account, contact name/email/phone → Contact, lead value/service type → Opportunity).
- **FR-017**: System MUST detect an existing Account with the same company name during conversion and prompt the user to link to it rather than create a duplicate.
- **FR-018**: System MUST mark the original Lead as "Converted" after a successful conversion and link it to the resulting Account, Contact, and Opportunity records.
- **FR-019**: System MUST make all activity history (calls, emails, notes, stage changes) logged on the original Lead accessible from the converted Account and Contact records.
- **FR-020**: System MUST restrict lead conversion to Sales Executives and CRM Admins (RBAC enforcement).

### Key Entities

- **Lead**: The central entity. Attributes: ID, first name, last name, email, phone, company name, job title, lead source, UTM parameters, assigned rep, qualification stage (New / MQL / SQL / Unqualified / Converted), lead score, BANT fields (budget, authority, need, timeline), status, created date, last activity date, converted flag, links to Account / Contact / Opportunity (post-conversion).
- **Assignment Rule**: Defines how leads are routed. Attributes: rule type (territory / service type / round-robin), criteria, target rep or rep group, priority order, active flag.
- **Scoring Configuration**: Admin-managed. Attributes: criterion name, weight, threshold for MQL, threshold for SQL, last updated date.
- **Lead Activity**: Immutable log. Attributes: lead ID, actor, action type (stage change / note / email / call), timestamp, detail.

---

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: A new lead from any supported source (web form, email, LinkedIn, referral, manual) appears in the CRM within 60 seconds of submission.
- **SC-002**: Auto-assignment correctly routes 100% of leads with a matching rule to the designated rep without manual intervention.
- **SC-003**: Duplicate detection identifies all leads sharing an identical email address or phone number at time of capture, with zero false negatives for exact matches.
- **SC-004**: Lead score is recalculated and displayed on the lead record within 30 seconds of any data change or scoring rule update (individual lead); bulk recalculation completes within 5 minutes for up to 10,000 leads.
- **SC-005**: Kanban board loads and displays up to 500 leads across all stages within 2 seconds on standard broadband.
- **SC-006**: Lead conversion (Lead → Account + Contact + Opportunity) completes in a single user action with no data loss; 100% of pre-conversion activity history is accessible on the resulting records.
- **SC-007**: Zero duplicate Account or Contact records are created by the conversion flow when an existing matching record is detected.
- **SC-008**: All lead operations (create, update, stage change, convert) are captured in the audit log with actor and timestamp, with no gaps.

---

## Assumptions

- The CRM already has a User and Role management system in place (Phase 1 foundation); this spec assumes Sales Executive, Marketing Team, and CRM Admin roles exist and are assignable.
- Email intake for lead capture uses a dedicated CRM mailbox; the email parsing mechanism (polling or webhook) is an infrastructure concern outside this spec's scope.
- LinkedIn lead import is via manual CSV export from LinkedIn Sales Navigator in Phase 1; direct API integration is Phase 2.
- Lead scoring recalculation on configuration change is an async background job; individual lead score updates on data change are synchronous.
- The Kanban board displays leads for the logged-in rep's assigned leads by default; CRM Admin and Sales Managers see all leads across the team.
- BANT fields are optional at lead creation; a lead can exist with partial or no BANT data.
- Bulk lead import (CSV) supports up to 10,000 records per batch in Phase 1.
- Mobile access to Lead Management is via responsive web (Phase 1); native mobile app is Phase 2.
- The system enforces the constitution's RBAC principle: only authorised roles can convert, merge, or delete leads.
