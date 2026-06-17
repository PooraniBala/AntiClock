# Data Model: Lead Management

**Date**: 2026-06-16
**Database**: PostgreSQL 15+

---

## Entities & Schema

### leads

Primary record for a prospective customer before conversion.

| Column | Type | Constraints | Notes |
|---|---|---|---|
| id | UUID | PK, default gen_random_uuid() | |
| first_name | VARCHAR(100) | NOT NULL | |
| last_name | VARCHAR(100) | NOT NULL | |
| email | VARCHAR(255) | NOT NULL, UNIQUE (normalised) | Lowercase, trimmed |
| phone | VARCHAR(30) | NULLABLE | E.164 normalised |
| company_name | VARCHAR(255) | NOT NULL | |
| job_title | VARCHAR(150) | NULLABLE | |
| lead_source | VARCHAR(50) | NOT NULL | Enum: WEB_FORM, EMAIL, LINKEDIN, REFERRAL, MANUAL |
| utm_params | JSONB | NULLABLE | {source, medium, campaign, term, content} |
| assigned_to | UUID | FK → users.id, NULLABLE | NULL = Unassigned |
| qualification_stage | VARCHAR(20) | NOT NULL, default 'NEW' | Enum: NEW, MQL, SQL, UNQUALIFIED, CONVERTED |
| lead_score | INTEGER | NOT NULL, default 0 | Calculated by scoring engine |
| bant_budget | VARCHAR(100) | NULLABLE | |
| bant_authority | VARCHAR(100) | NULLABLE | |
| bant_need | TEXT | NULLABLE | |
| bant_timeline | VARCHAR(100) | NULLABLE | |
| status | VARCHAR(20) | NOT NULL, default 'ACTIVE' | Enum: ACTIVE, INCOMPLETE, CONVERTED, ARCHIVED |
| converted | BOOLEAN | NOT NULL, default false | |
| converted_account_id | UUID | FK → accounts.id, NULLABLE | Set on conversion |
| converted_contact_id | UUID | FK → contacts.id, NULLABLE | Set on conversion |
| converted_opportunity_id | UUID | FK → opportunities.id, NULLABLE | Set on conversion |
| converted_at | TIMESTAMPTZ | NULLABLE | |
| created_by | UUID | FK → users.id, NOT NULL | |
| created_at | TIMESTAMPTZ | NOT NULL, default now() | |
| updated_at | TIMESTAMPTZ | NOT NULL, default now() | |

**Indexes**:
- `idx_leads_email` — unique index on `lower(email)` (duplicate detection)
- `idx_leads_assigned_to` — for rep's lead queue queries
- `idx_leads_qualification_stage` — for Kanban board queries
- `idx_leads_created_at` — for time-range reporting

**State Transitions**:
```
NEW → MQL → SQL → CONVERTED
NEW → UNQUALIFIED
MQL → UNQUALIFIED
SQL → UNQUALIFIED
(Any stage) → ARCHIVED (admin only)
```

---

### lead_assignment_rules

Configurable routing rules evaluated at lead creation.

| Column | Type | Constraints | Notes |
|---|---|---|---|
| id | UUID | PK | |
| name | VARCHAR(150) | NOT NULL | Human-readable label |
| rule_type | VARCHAR(20) | NOT NULL | Enum: TERRITORY, SERVICE_TYPE, ROUND_ROBIN |
| criteria | JSONB | NOT NULL | e.g., {"region": "South India", "service": "AMS"} |
| target_user_id | UUID | FK → users.id, NULLABLE | Null for round-robin (uses team) |
| target_team_id | UUID | FK → teams.id, NULLABLE | Used for round-robin |
| priority | INTEGER | NOT NULL, default 100 | Lower = evaluated first |
| active | BOOLEAN | NOT NULL, default true | |
| created_by | UUID | FK → users.id, NOT NULL | |
| created_at | TIMESTAMPTZ | NOT NULL, default now() | |
| updated_at | TIMESTAMPTZ | NOT NULL, default now() | |

---

### lead_scoring_config

Admin-managed scoring criteria weights and thresholds.

| Column | Type | Constraints | Notes |
|---|---|---|---|
| id | UUID | PK | |
| criterion_key | VARCHAR(50) | NOT NULL, UNIQUE | e.g., company_size, industry, budget_range |
| criterion_label | VARCHAR(150) | NOT NULL | Display name |
| weight | INTEGER | NOT NULL | 1–100 |
| value_map | JSONB | NOT NULL | e.g., {"Enterprise": 30, "Mid-Market": 20} |
| mql_threshold | INTEGER | NOT NULL | Minimum score to become MQL |
| sql_threshold | INTEGER | NOT NULL | Minimum score to become SQL |
| active | BOOLEAN | NOT NULL, default true | |
| updated_by | UUID | FK → users.id, NOT NULL | |
| updated_at | TIMESTAMPTZ | NOT NULL, default now() | |

---

### lead_activities

Immutable audit log of all actions on a lead.

| Column | Type | Constraints | Notes |
|---|---|---|---|
| id | UUID | PK | |
| lead_id | UUID | FK → leads.id, NOT NULL | |
| actor_id | UUID | FK → users.id, NOT NULL | |
| action_type | VARCHAR(30) | NOT NULL | Enum: CREATED, STAGE_CHANGED, NOTE_ADDED, EMAIL_LOGGED, CALL_LOGGED, SCORE_UPDATED, ASSIGNED, CONVERTED |
| previous_value | TEXT | NULLABLE | For STAGE_CHANGED / SCORE_UPDATED |
| new_value | TEXT | NULLABLE | |
| detail | TEXT | NULLABLE | Free-text note or email subject |
| created_at | TIMESTAMPTZ | NOT NULL, default now() | |

**Note**: This table is append-only. No UPDATE or DELETE permitted.

**Index**: `idx_lead_activities_lead_id` on `(lead_id, created_at DESC)`

---

### entity_activities (junction — for conversion history sharing)

Allows a single `lead_activities` record to appear on converted Account/Contact records.

| Column | Type | Constraints | Notes |
|---|---|---|---|
| id | UUID | PK | |
| lead_activity_id | UUID | FK → lead_activities.id, NOT NULL | |
| entity_type | VARCHAR(20) | NOT NULL | Enum: ACCOUNT, CONTACT |
| entity_id | UUID | NOT NULL | References accounts.id or contacts.id |

---

### round_robin_state

Tracks current round-robin position per team to ensure fair distribution.

| Column | Type | Constraints | Notes |
|---|---|---|---|
| team_id | UUID | FK → teams.id, PK | |
| current_index | INTEGER | NOT NULL, default 0 | |
| updated_at | TIMESTAMPTZ | NOT NULL, default now() | |

---

## Relationships Summary

```
users ──< leads (assigned_to)
users ──< leads (created_by)
leads ──< lead_activities
lead_activities ──< entity_activities
leads >── accounts (converted_account_id)
leads >── contacts (converted_contact_id)
leads >── opportunities (converted_opportunity_id)
lead_assignment_rules >── users (target_user_id)
lead_assignment_rules >── teams (target_team_id)
lead_scoring_config (standalone, referenced by scoring engine)
teams ── round_robin_state
```

---

## Validation Rules

| Entity | Field | Rule |
|---|---|---|
| Lead | email | Must match RFC 5322; normalised to lowercase before storage |
| Lead | phone | Normalised to E.164 format; non-conforming values stored as-is with a `phone_raw` flag |
| Lead | lead_score | Must be 0–1000 |
| Lead | qualification_stage | Must follow valid state transitions (enforced in service layer) |
| ScoringConfig | weight | 1–100 inclusive |
| ScoringConfig | mql_threshold | Must be < sql_threshold |
| AssignmentRule | priority | Must be unique per rule_type group |

---

## Materialised View: lead_stage_counts

Used by the Kanban board for fast aggregate display. Refreshed every 60 seconds by a scheduled job.

```sql
CREATE MATERIALIZED VIEW lead_stage_counts AS
SELECT
  qualification_stage,
  assigned_to,
  COUNT(*) AS lead_count,
  SUM(CASE WHEN status = 'INCOMPLETE' THEN 1 ELSE 0 END) AS incomplete_count
FROM leads
WHERE status NOT IN ('CONVERTED', 'ARCHIVED')
GROUP BY qualification_stage, assigned_to;
```
