# Nivas Marketplace — Migration 0.1.0 Expected Schema Specification (Design Only)

**Status:** Phase 28.2 preparation only. **No SQL, no migration file, no execution, no tables created.** `nivas_marketplace` has `0` tables and `nivas_marketplace_db_version = '0.0.0'`.

**Source:** `backend/docs/phase-27-database-schema-design.md` §3.1 (`nivas_broker_profile`), §3.2 (`nivas_broker_profile_change_request`), §5, §6, §7.1, §7.2, §16.3. Machine-readable design-only fixture: `tests/fixtures/expected-schema-0.1.0.php`.

**Common storage rules:** `InnoDB`, `utf8mb4` (compact `ascii_bin` only for future hash columns), `BIGINT UNSIGNED` aligned with `nivas.wp_users.ID` (`bigint(20) unsigned`), `DATETIME(6)` supplied from `Nivas\Marketplace\Utils\UtcTimestamp` (UTC only), no `CURRENT_TIMESTAMP` defaults, no triggers, no cross-database FKs, no `wp-config.php` changes. MySQL 5.7 `CHECK` constraints are **not enforced** (< 8.0.16), so all `CHECK`-style rules below are **application-enforced invariants**.

---

## 1. `nivas_broker_profile`

**Purpose:** 1:1 marketplace profile keyed to a WordPress user; holds *currently effective, Admin-approved* contact/business details, verification status, and activation state. No password or WordPress auth data.

| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| `broker_user_id` | `BIGINT UNSIGNED` | NO | — | PK; logical FK → `nivas.wp_users.ID` (application-enforced) |
| `phone` | `VARCHAR(20)` | NO | — | Canonically normalized E.164 **[Assumption +91]**; **globally unique approved broker login phone** **[Approved]**; never exposed publicly (§7.2) |
| `email` | `VARCHAR(190)` | NO | — | Approved effective *marketplace contact* email; email-sync conflict/rollback policy **[Deferred]** (§7.1) |
| `agency_name` | `VARCHAR(190)` | NO | — | Approved effective agency/company name |
| `office_address` | `VARCHAR(500)` | NO | — | Approved effective office address |
| `verification_status` | `ENUM('pending','verified','rejected','suspended')` | NO | `'pending'` | **[Approved]** status; enum labels **[Assumption]** |
| `verified_at` | `DATETIME(6)` | YES | `NULL` | Set when Admin marks `verified` |
| `verified_by_user_id` | `BIGINT UNSIGNED` | YES | `NULL` | Logical FK → `nivas.wp_users.ID` |
| `account_status` | `ENUM('active','deactivated')` | NO | `'active'` | Deactivation/reactivation **[Approved]** |
| `deactivated_at` | `DATETIME(6)` | YES | `NULL` | Set on deactivation, cleared on reactivation |
| `reactivated_at` | `DATETIME(6)` | YES | `NULL` | Set on reactivation |
| `wp_email_sync_status` | `ENUM('not_required','pending','synced','failed','conflict')` | NO | `'not_required'` | Best-effort `wp_users.user_email` sync state; no PII **[Proposed safeguard]** |
| `wp_email_sync_attempts` | `INT UNSIGNED` | NO | `0` | Idempotent retry counter **[Proposed safeguard]** |
| `wp_email_sync_last_attempt_at` | `DATETIME(6)` | YES | `NULL` | UTC last attempt; no error text/PII stored **[Proposed safeguard]** |
| `created_at` | `DATETIME(6)` | NO | — | UTC |
| `updated_at` | `DATETIME(6)` | NO | — | UTC |

- **Primary key:** `(broker_user_id)` — natural PK, no `AUTO_INCREMENT`.
- **Unique indexes:** `uq_broker_phone (phone)` **[Approved]** — final DB authority for globally unique approved broker phone / login-by-phone.
- **Ordinary indexes (exact column order):**
  - `idx_broker_status (account_status, verification_status)`
  - `idx_broker_email_sync (wp_email_sync_status)` — retry queue
- **Generated columns:** none.
- **Foreign keys:** none (real or cross-DB). `broker_user_id` and `verified_by_user_id` are **logical** FKs to `nivas.wp_users.ID`, validated in PHP via WordPress user APIs.
- **Enum definitions:** `verification_status`, `account_status`, `wp_email_sync_status` as above (exact lowercase labels/order).
- **Application-enforced invariants:**
  - `phone` is normalized through `PhoneNormalizer::normalize()` before insert/approval; no `requested_phone` value is written until Admin approval.
  - No public query, serializer, or cache selects `phone`, `email`, or `office_address`; capability-gated access only, no `SELECT *`, `Cache-Control: no-store`.
  - Account deactivation is a status change, **not** row deletion; listings/inquiries remain intact for reactivation.
  - Hard deletion of the profile row is **[Deferred]**; WP user permanent-deletion retention policy is unresolved.

---

## 2. `nivas_broker_profile_change_request`

**Purpose:** Proposed changes to the four sensitive fields. Old approved values in `nivas_broker_profile` stay effective while pending; new values become effective **only** after Admin approval. Brokers **cannot** view change history **[Approved]**.

| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| `id` | `BIGINT UNSIGNED` | NO | — | PK, `AUTO_INCREMENT` |
| `broker_user_id` | `BIGINT UNSIGNED` | NO | — | Real FK → `nivas_broker_profile.broker_user_id` |
| `requested_phone` | `VARCHAR(20)` | YES | `NULL` | Pending proposed phone; does not replace approved `phone` until Admin approval; uniqueness checked before approval **[Approved]** |
| `requested_email` | `VARCHAR(190)` | YES | `NULL` | Populated only if email changed |
| `requested_agency_name` | `VARCHAR(190)` | YES | `NULL` | Populated only if agency/company changed |
| `requested_office_address` | `VARCHAR(500)` | YES | `NULL` | Populated only if office address changed |
| `status` | `ENUM('pending','approved','rejected')` | NO | `'pending'` | Review status **[Approved]** |
| `submitted_at` | `DATETIME(6)` | NO | — | UTC |
| `decided_at` | `DATETIME(6)` | YES | `NULL` | Admin decision timestamp **[Approved]** |
| `decided_by_user_id` | `BIGINT UNSIGNED` | YES | `NULL` | Logical FK → `nivas.wp_users.ID` |
| `rejection_reason` | `VARCHAR(500)` | YES | `NULL` | Optional Admin rejection reason **[Approved]** |
| `effective_at` | `DATETIME(6)` | YES | `NULL` | Set to `decided_at` on approval |
| `pending_key` | `BIGINT UNSIGNED GENERATED ALWAYS AS (IF(status = 'pending', broker_user_id, NULL)) STORED` | YES | — | Stored generated column (MySQL 5.7+) enabling a unique "one pending request per broker" index |

- **Primary key:** `(id)` with `AUTO_INCREMENT`.
- **Unique indexes:** `uq_profile_change_one_pending (pending_key)` — at most one pending request per broker; `NULL` values in the unique index allow any number of non-pending rows (MySQL lacks partial indexes).
- **Ordinary indexes (exact column order):**
  - `idx_profile_change_broker_status (broker_user_id, status)`
  - `idx_profile_change_status_submitted (status, submitted_at)`
- **Generated column definition:** `pending_key` is `STORED` generated with expression `IF(status = 'pending', broker_user_id, NULL)`, type `BIGINT UNSIGNED`, nullable, deterministic; verified via `information_schema.COLUMNS.GENERATION_EXPRESSION` and `EXTRA`.
- **Foreign keys (exact rules):**
  - `broker_user_id` → `nivas_broker_profile.broker_user_id`, **`ON DELETE CASCADE`**, **`ON UPDATE CASCADE`** (the only approved `ON DELETE CASCADE` in the Phase 27 schema).
  - `decided_by_user_id` is a **logical** FK → `nivas.wp_users.ID` (no cross-DB constraint).
- **Enum definition:** `status ENUM('pending','approved','rejected')` (exact lowercase labels/order).
- **Application-enforced invariants (MySQL 5.7 `CHECK` not enforced):**
  - At least one `requested_*` column is non-null on insert.
  - `decided_at` and `decided_by_user_id` are non-null when `status` is `approved` or `rejected`.
  - `effective_at` is non-null only when `approved` (and equals `decided_at`).
  - Approval is a single transaction on the dedicated connection: `SELECT ... FOR UPDATE` on the request row and profile row, pre-check normalized `requested_phone` against `uq_broker_phone`, copy non-null `requested_*` to profile, mark request approved, then best-effort email sync (§7.1, §7.2).
  - Broker role has **no** read endpoint to this table; rows are retained as Admin/auditor approval history with no automatic purge **[Deferred]**.

---

## 3. Verification targets (read-only)

`tests/schema-inspection.php` uses isolated in-memory `information_schema` fixtures plus a live read-only check; it never creates production test tables. Future migration verification must assert:

1. **Exact table names:** only `nivas_broker_profile` and `nivas_broker_profile_change_request`, no unexpected `nivas_` tables.
2. **Exact column definitions:** name order, `COLUMN_TYPE`, nullability, defaults, `AUTO_INCREMENT`, `GENERATION_EXPRESSION`.
3. **Unique broker phone index:** `uq_broker_phone (phone)` present and unique.
4. **Generated `pending_key`:** `VIRTUAL` generated `BIGINT UNSIGNED` with `IF(status = 'pending', broker_user_id, NULL)` (Phase 30.2 owner-approved deviation from STORED for MySQL 5.7.24 FK compatibility).
5. **One pending profile change per broker:** `uq_profile_change_one_pending (pending_key)`.
6. **Foreign-key integrity:** `broker_user_id` → `nivas_broker_profile.broker_user_id` with `ON DELETE CASCADE` / `ON UPDATE CASCADE`; no cross-DB constraints.
7. **No unexpected tables** and **`nivas` / global `$wpdb` untouched**.
8. **MySQL 5.7 compatibility:** `DATETIME(6)`, stored generated columns with unique indexes, `InnoDB` FKs; `CHECK` treated as application-enforced only.
