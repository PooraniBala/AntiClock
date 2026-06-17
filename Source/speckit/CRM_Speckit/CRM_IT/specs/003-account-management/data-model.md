# Data Model: Account Management

**Date**: 2026-06-16 | **Plan**: [plan.md](plan.md)

---

## Entities

### 1. Account

Primary entity. One row per company.

| Column | Type | Constraints | Notes |
|---|---|---|---|
| id | UUID | PK, default gen_random_uuid() | |
| name | VARCHAR(255) | NOT NULL | Not unique — warning only on exact match |
| industry | VARCHAR(100) | | e.g., "IT Services", "Banking" |
| account_type | ENUM | NOT NULL | Prospect / Customer / Partner / Vendor |
| website | VARCHAR(500) | | URL, validated format |
| billing_street | VARCHAR(255) | | |
| billing_city | VARCHAR(100) | | |
| billing_state | VARCHAR(100) | | |
| billing_country | VARCHAR(100) | | |
| billing_postal_code | VARCHAR(20) | | |
| employee_count | INTEGER | | ≥ 0 |
| annual_revenue | NUMERIC(18,2) | | ≥ 0 |
| status | ENUM | NOT NULL, default ACTIVE | ACTIVE / INACTIVE / CHURNED |
| source | ENUM | NOT NULL, default DIRECT | DIRECT / CONVERTED / IMPORTED |
| converted_from_lead_id | UUID | NULLABLE | Originating lead reference |
| owner_id | UUID | NOT NULL | FK → users table (by convention, not DB FK in Phase 1) |
| parent_account_id | UUID | NULLABLE | Self-reference; FK → accounts(id) ON DELETE SET NULL |
| created_by | UUID | NOT NULL | User who created the record |
| created_at | TIMESTAMPTZ | NOT NULL, default NOW() | |
| updated_at | TIMESTAMPTZ | NOT NULL, default NOW() | |
| archived_at | TIMESTAMPTZ | NULLABLE | Set on archive; NULL = not archived |

**Indexes**:
- GIN index on `to_tsvector('english', name || ' ' || COALESCE(industry,'') || ' ' || account_type::text)` for full-text search
- B-tree on `status` (filter active accounts)
- B-tree on `owner_id` (list accounts by owner)
- B-tree on `parent_account_id` (children lookup)

**Status transitions**:
```
ACTIVE ↔ INACTIVE
ACTIVE → CHURNED (CRM Admin only)
INACTIVE → CHURNED (CRM Admin only)
CHURNED → [no transition out — terminal state]
```

**ENUM types**:
```sql
CREATE TYPE account_type_enum AS ENUM ('PROSPECT','CUSTOMER','PARTNER','VENDOR');
CREATE TYPE account_status_enum AS ENUM ('ACTIVE','INACTIVE','CHURNED');
CREATE TYPE account_source_enum AS ENUM ('DIRECT','CONVERTED','IMPORTED');
```

---

### 2. AccountAuditLog

Append-only; one row per field change.

| Column | Type | Constraints | Notes |
|---|---|---|---|
| id | UUID | PK | |
| account_id | UUID | NOT NULL, FK → accounts(id) | |
| changed_by | UUID | NOT NULL | User UUID |
| changed_at | TIMESTAMPTZ | NOT NULL, default NOW() | |
| field_name | VARCHAR(100) | NOT NULL | e.g., "status", "owner_id" |
| old_value | TEXT | NULLABLE | Serialised previous value |
| new_value | TEXT | NULLABLE | Serialised new value |

**Index**: B-tree on `(account_id, changed_at DESC)`

---

### 3. AccountNote

Append-only; direct account-level notes (distinct from contact activities).

| Column | Type | Constraints | Notes |
|---|---|---|---|
| id | UUID | PK | |
| account_id | UUID | NOT NULL, FK → accounts(id) | |
| author_id | UUID | NOT NULL | User UUID |
| content | TEXT | NOT NULL | |
| created_at | TIMESTAMPTZ | NOT NULL, default NOW() | |

No UPDATE or DELETE permitted (append-only, same rule as contact activities).

**Index**: B-tree on `(account_id, created_at DESC)`

---

### 4. AccountDocument

One row per uploaded file.

| Column | Type | Constraints | Notes |
|---|---|---|---|
| id | UUID | PK | |
| account_id | UUID | NOT NULL, FK → accounts(id) | |
| file_name | VARCHAR(500) | NOT NULL | Original filename from upload |
| document_type | ENUM | NOT NULL | Contract / Proposal / SOW / NDA / Other |
| version_label | VARCHAR(100) | | e.g., "v1.0", "Draft 2" |
| file_size | INTEGER | NOT NULL | Bytes |
| storage_path | VARCHAR(1000) | NOT NULL | Relative path under upload root |
| mime_type | VARCHAR(100) | NOT NULL | Validated MIME type |
| uploaded_by | UUID | NOT NULL | User UUID |
| uploaded_at | TIMESTAMPTZ | NOT NULL, default NOW() | |

**ENUM type**:
```sql
CREATE TYPE document_type_enum AS ENUM ('CONTRACT','PROPOSAL','SOW','NDA','OTHER');
```

**Index**: B-tree on `(account_id, uploaded_at DESC)`

---

## Relationships

```
Account (1) ←——— (N) AccountAuditLog    [audit trail]
Account (1) ←——— (N) AccountNote        [account-level notes]
Account (1) ←——— (N) AccountDocument    [file attachments]
Account (1) ←——— (0..1) Account         [parent_account_id self-reference]
Account (1) ←——— (N) contact_account_links  [from 002-contact-management]
```

---

## Existing Table (from 002-contact-management — no changes)

```
contact_account_links
├── contact_id UUID (FK → contacts)
├── account_id UUID (stored; no DB-level FK to accounts in Phase 1)
├── role_tag ENUM
└── linked_at TIMESTAMPTZ
```

After migration 010 creates the `accounts` table, account UUIDs referenced in `contact_account_links` will be valid. A DB-level FK can be added in a follow-up migration if desired.

---

## Migration Order

```
010_create_accounts_table.ts
011_create_account_notes_table.ts
012_create_account_documents_table.ts
```

(Migrations 001–009 already exist from Lead Management and Contact Management.)
