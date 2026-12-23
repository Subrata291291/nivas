# Nivas Marketplace — Phase 27: Database Schema Design Report

**Status:** Design and analysis only. No tables, migrations, models, SQL files, application code, frontend files, WordPress configuration, Git commits, or database changes were created or modified.

**Labels used throughout:**
- **[Approved]** Explicitly stated in the Phase 27 / owner-approved business or execution requirements.
- **[Proposed safeguard]** Technical design safeguard proposed for review; not a new business rule.
- **[Assumption]** Design choice needed to make the schema concrete; requires owner confirmation before implementation.
- **[Deferred]** Unresolved business decision; no speculative rule, price, period, or structure proposed.
- **[Hosting verification]** Requires deployment-time verification on Hostinger; do not assume support.
- **[Conflict / Risk]** Contradiction, compatibility issue, or implementation hazard identified during review.

---

## 1. Existing architecture findings

Inspected read-only in `backend/wordpress/wp-content/plugins/nivas-marketplace/` and local MAMP MySQL/WordPress (no files altered).

### 1.1 Database connection
- `includes/Config/Constants.php` validates `NIVAS_DB_NAME`, `NIVAS_DB_USER`, `NIVAS_DB_PASSWORD`, `NIVAS_DB_HOST`; optional `NIVAS_DB_CHARSET` (default `utf8mb4`) and `NIVAS_DB_COLLATE`.
- `includes/Database/Connection.php` returns a cached `Database\DedicatedWpdb` instance (a `\wpdb` subclass) targeting `nivas_marketplace`. Global `$wpdb` is never replaced. `Connection::status()` runs `SELECT 1` and returns only non-sensitive booleans/constant names/generic error text.
- `includes/Database/DedicatedWpdb.php` connects with `$allow_bail = false`, sets `suppress_errors = true`, overrides `init_charset()` for `NIVAS_DB_*` charset/collate, and overrides `select()` to avoid WordPress's fatal DB error page.
- Local verification: MySQL `5.7.24`, `sql_mode` includes `ONLY_FULL_GROUP_BY`, `STRICT_TRANS_TABLES`, `NO_ZERO_DATE`, `NO_ENGINE_SUBSTITUTION`; `nivas_marketplace` currently has **0 tables**; WordPress `wp_users.ID` is `bigint(20) unsigned NOT NULL AUTO_INCREMENT`.

### 1.2 Migration conventions
- `includes/Database/Migrations.php`: versioned registry `registry(): array<string, callable>` (currently empty), baseline option `nivas_marketplace_db_version = '0.0.0'`, applied-history option `nivas_marketplace_migrations`, transactional `START TRANSACTION` / `COMMIT` / `ROLLBACK` wrapper per migration, version/history stored in WordPress options (`nivas` DB), not in `nivas_marketplace`.
- `Migrations::status()` reports `current_version`, `applied_count`, `registered_count`, `tables_created` (currently `0`).
- `includes/Installer.php` calls `Migrations::run()` on activation only; no schema exists yet.

**MySQL 5.7 DDL migration recovery warning [Conflict / Risk — implementation requirement]:**
- **Never assume transactional DDL.** In MySQL 5.7, `CREATE TABLE`, `ALTER TABLE`, `DROP TABLE`, and similar DDL statements cause **implicit commits**. Wrapping DDL in `START TRANSACTION` / `ROLLBACK` does **not** guarantee full schema rollback; a later failure after an implicit commit cannot undo earlier DDL.
- Every future migration must be **idempotent and safely recoverable after partial failure**: verify existing tables, indexes, columns, foreign keys, and schema state (via `information_schema` / `SHOW` on the dedicated `nivas_marketplace` connection) **before** retrying, and use guarded "create/alter only if missing" steps so retries do not error or duplicate objects.
- Update `nivas_marketplace_db_version` and `nivas_marketplace_migrations` **only after successful post-migration validation** of all expected objects and constraints, never before or mid-way through DDL.
- Document and provide **manual or automated recovery** for partially applied DDL (inspect actual schema state, resolve leftover/partially created objects, restore from a verified backup where necessary, then re-run the idempotent migration). Backups must cover both `nivas_marketplace` and `nivas` **[Hosting verification]**.
- **Never drop, alter, or overwrite existing WordPress tables** in `nivas`, never modify global `$wpdb`, and never rely on cross-database transactions (§5, §7.1). `uninstall.php` must continue to leave `nivas_marketplace` tables intact.
- **Do not modify the existing migration implementation in this phase** — this is a design/report warning only.

### 1.3 WordPress user and role integration
- `includes/Config/Capabilities.php` registers 5 roles (`nivas_buyer`, `nivas_seller`, `nivas_broker`, `nivas_ops`, `nivas_auditor`) and 6 foundation capabilities (`nivas_access_admin_health`, `nivas_use_rest_api`, `nivas_manage_platform`, `nivas_audit_view`, `nivas_view_own_account`, `nivas_manage_own_account`). No business access rules are enforced yet.
- Broker identity must use WordPress authentication (`wp_users.ID`); no duplicate password/authentication table is permitted.

### 1.4 Plugin architecture and naming conventions
- Namespace `Nivas\Marketplace\*`, PSR-4 autoload under `includes/`.
- `includes/Database/Repository.php` provides `table()` (whitelist-validated backtick identifier via `Security\Sanitizer::identifier()`), `prepare()` (`wpdb::prepare()`), `get_rows()`, and `clean_text()`.
- `includes/REST/RestRegistrar.php` registers `/wp-json/nivas/v1/`; `AbstractController::register_route()` refuses any route without a callable `permission_callback`; `GET /nivas/v1/health` is the only route today.
- Security utilities: `Nonce` (`wp_rest`), `Sanitizer`, `PreparedSql`, `SafeError`, `RateLimiter` (WordPress transients keyed by HMAC-SHA256 of user ID + IP using `AUTH_SALT`), `Redactor`, `AuditLogger` (interface only), `Crypto` (availability check only).
- `uninstall.php` removes plugin options and roles only; it never drops the separate database.

### 1.5 Schema assumptions inherited from the foundation
- Table identifiers must match `^[a-z][a-z0-9_]{0,63}$` to work with `Sanitizer::identifier()`.
- All marketplace tables use `InnoDB`, `utf8mb4`, UTC timestamps, `BIGINT UNSIGNED` IDs to match `wp_users.ID`.
- Personal data must not appear in logs, REST error responses, health output, or caches (`Cache-Control: no-store` for private responses).
- Cross-database foreign keys to `nivas.wp_users` are **not** proposed (see §5).
- Existing `Security\RateLimiter` transient keys use HMAC-SHA256 with `AUTH_SALT`; the phone-uniqueness HMAC secret is **dedicated and separate** from `AUTH_SALT` (§12.1). Broker login supports registered email or phone, while `wp_users.user_email` remains WordPress's authentication email (§7.1).

---

## 2. Proposed database architecture

**Database:** `nivas_marketplace` only. WordPress `nivas` database tables remain untouched.

**Common conventions for every table:**
- Engine `InnoDB`, default charset `utf8mb4`, collation `utf8mb4_unicode_ci`.
- Primary keys: `BIGINT UNSIGNED NOT NULL AUTO_INCREMENT`, except `nivas_broker_profile` whose PK is `broker_user_id` (1:1 with `wp_users.ID`).
- All timestamps: `DATETIME(6)` in **UTC**, supplied explicitly by PHP (`gmdate('Y-m-d H:i:s.u')`) rather than relying on MySQL session `CURRENT_TIMESTAMP`. Reason: exact 720-hour retention and expiration math must not drift with session time zones. The dedicated connection should execute `SET time_zone = '+00:00'` once when opened.
- No `DEFAULT CURRENT_TIMESTAMP(6)` and no `ON UPDATE CURRENT_TIMESTAMP(6)` on business tables; every insert/update supplies explicit UTC values.
- Hash columns: `CHAR(64) CHARACTER SET ascii COLLATE ascii_bin` storing **exactly 64 lowercase hexadecimal characters** from `hash_hmac('sha256', $normalizedPhone, $secret)` of the **canonically normalized phone** using a **dedicated secret separate from WordPress `AUTH_SALT`**, with a per-row key version for rotation; never used for authentication, only for privacy-preserving uniqueness and lookup (full strategy in §12.1) **[Proposed safeguard]**. Key-independent canonical unique anchors on `buyer_phone` / `reporter_phone` and broker `phone` guard rotation-safe uniqueness (§7.2, §12.1).
- Money (when decided): integer minor units (paise) + `CHAR(3)` currency code, never `FLOAT`/`DECIMAL` guesses. No price column is mandatory in this design because pricing rules are not approved.
- No database triggers, events, or stored procedures (explicitly out of scope; also avoids Hostinger privilege issues).
- **MySQL 5.7.24 compatibility:** `JSON` (5.7.8+), stored generated columns with unique indexes (5.7+), `DATETIME(6)` (5.6.4+), InnoDB foreign keys, and `SELECT ... FOR UPDATE` are supported. `CHECK` constraints are parsed but **not enforced before MySQL 8.0.16**, and `FOR UPDATE SKIP LOCKED` is **not available before MySQL 8.0.1**; therefore all `CHECK` rules below are documented as application-enforced invariants with optional declarative `CHECK` for MySQL 8.0.16+, and cleanup locking must be 5.7-compatible (§14.1). Full compatibility checklist in §16.3.

### Entity list (6 tables + 1 optional read-only view)

| Object | Type | Purpose |
|---|---|---|
| `nivas_broker_profile` | Table | Marketplace-only broker profile, verification status, active/deactivated state |
| `nivas_broker_profile_change_request` | Table | Pending/approved/rejected changes to 4 sensitive fields; old values stay effective until approval |
| `nivas_listing` | Table | Currently effective approved listing data + publication, expiration, renewal state |
| `nivas_listing_revision` | Table | Full pending/historical post-approval edit snapshots with review outcome |
| `nivas_buyer_inquiry` | Table | Guest buyer inquiries, explicit consent, exclusive broker routing, consent revocation |
| `nivas_buyer_report` | Table | Guest buyer reports, admin decision, authoritative 720-hour UTC retention eligibility timestamp (`delete_after`) |
| `nivas_admin_review_queue_v` | View (optional) | Unified read-only pending-review queue across the 4 review workflows; no duplicated data |

**Explicitly not proposed:** subscription plans, payments, invoices, commissions, tax/refund rules, lead assignment/entitlement tables, buyer accounts, authentication tables, report deletion audit tables, exact-address/coordinate columns, or the alternative `nivas_phone_uniqueness_token` table (§12.1; would require owner approval).

---

## 3. Complete table-by-table schema proposal

### 3.1 `nivas_broker_profile`

**Business purpose:** Marketplace-specific broker profile keyed 1:1 to a WordPress user. Holds the *currently effective* approved contact/business details, verification status, and account activation state. No password or WordPress authentication data is stored.

| Column | MySQL type | Null | Default | Notes |
|---|---|---|---|---|
| `broker_user_id` | `BIGINT UNSIGNED` | NO | — | PK; logical FK → `wp_users.ID` (`nivas` DB) |
| `phone` | `VARCHAR(20)` | NO | — | Canonically normalized E.164 **[Assumption]**; **globally unique approved broker login phone** **[Approved]**; never exposed publicly (§7.2) |
| `email` | `VARCHAR(190)` | NO | — | Approved effective *marketplace contact* email; email-sync conflict/rollback policy is **[Deferred]** (§7.1, §15 item 4, §16.2 item 4) |
| `agency_name` | `VARCHAR(190)` | NO | — | Approved effective agency/company name |
| `office_address` | `VARCHAR(500)` | NO | — | Approved effective office address |
| `verification_status` | `ENUM('pending','verified','rejected','suspended')` | NO | `'pending'` | Broker verification status **[Approved]**; enum labels **[Assumption]** |
| `verified_at` | `DATETIME(6)` | YES | `NULL` | Set when admin marks `verified` |
| `verified_by_user_id` | `BIGINT UNSIGNED` | YES | `NULL` | Logical FK → `wp_users.ID` |
| `account_status` | `ENUM('active','deactivated')` | NO | `'active'` | Deactivation/reactivation **[Approved]** |
| `deactivated_at` | `DATETIME(6)` | YES | `NULL` | Set on deactivation; cleared on reactivation |
| `reactivated_at` | `DATETIME(6)` | YES | `NULL` | Set on reactivation |
| `wp_email_sync_status` | `ENUM('not_required','pending','synced','failed','conflict')` | NO | `'not_required'` | Operational state for best-effort `user_email` sync; no PII **[Proposed safeguard]** |
| `wp_email_sync_attempts` | `INT UNSIGNED` | NO | `0` | Retry counter for idempotent sync **[Proposed safeguard]** |
| `wp_email_sync_last_attempt_at` | `DATETIME(6)` | YES | `NULL` | UTC last attempt; no error text/PII stored **[Proposed safeguard]** |
| `created_at` | `DATETIME(6)` | NO | — | UTC |
| `updated_at` | `DATETIME(6)` | NO | — | UTC |

- **PK:** `(broker_user_id)`.
- **Foreign keys:** Logical cross-DB FK `broker_user_id` → `nivas.wp_users.ID`, `verified_by_user_id` → `nivas.wp_users.ID` (application-enforced; no cross-DB constraint).
- **Unique constraints:** PK enforces one profile per WordPress user; **`UNIQUE KEY uq_broker_phone (phone)` enforces globally unique approved broker phone for login-by-phone** **[Approved]** (§7.2). No `requested_phone` value is ever stored in this column until Admin approval.
- **Indexes:** `uq_broker_phone (phone)` also serves phone-login lookup; `KEY idx_broker_status (account_status, verification_status)`, `KEY idx_broker_email_sync (wp_email_sync_status)` (retry queue **[Proposed safeguard]**).
- **Relationships:** 1:1 with `wp_users`; 1:N with `nivas_broker_profile_change_request`, `nivas_listing`, `nivas_buyer_inquiry`.
- **Deletion / retention:** Account deactivation is a status change, **not** a row deletion; listings/inquiries remain intact for reactivation and legal/operational continuity. Hard deletion of the profile row is **[Deferred]**; if a WP user is permanently deleted, choose anonymization/retention policy before implementation.

### 3.2 `nivas_broker_profile_change_request`

**Business purpose:** Stores proposed changes to the four sensitive fields. Old approved values in `nivas_broker_profile` remain effective while pending; new values become effective **only** after Admin approval. Brokers **cannot** view change history **[Approved]**.

| Column | MySQL type | Null | Default | Notes |
|---|---|---|---|---|
| `id` | `BIGINT UNSIGNED` | NO | — | PK, AUTO_INCREMENT |
| `broker_user_id` | `BIGINT UNSIGNED` | NO | — | Real FK → `nivas_broker_profile.broker_user_id` `ON DELETE CASCADE` |
| `requested_phone` | `VARCHAR(20)` | YES | `NULL` | Pending proposed phone; **does not replace approved `nivas_broker_profile.phone`** until Admin approval; uniqueness checked before approval **[Approved]** (§7.2) |
| `requested_email` | `VARCHAR(190)` | YES | `NULL` | Populated only if email changed |
| `requested_agency_name` | `VARCHAR(190)` | YES | `NULL` | Populated only if agency/company changed |
| `requested_office_address` | `VARCHAR(500)` | YES | `NULL` | Populated only if office address changed |
| `status` | `ENUM('pending','approved','rejected')` | NO | `'pending'` | Review status **[Approved]** |
| `submitted_at` | `DATETIME(6)` | NO | — | UTC |
| `decided_at` | `DATETIME(6)` | YES | `NULL` | Admin decision timestamp **[Approved]** |
| `decided_by_user_id` | `BIGINT UNSIGNED` | YES | `NULL` | Logical FK → `wp_users.ID` |
| `rejection_reason` | `VARCHAR(500)` | YES | `NULL` | Optional Admin rejection reason **[Approved]** |
| `effective_at` | `DATETIME(6)` | YES | `NULL` | Set to `decided_at` on approval; makes effective-date explicit |
| `pending_key` | `BIGINT UNSIGNED GENERATED ALWAYS AS (IF(status = 'pending', broker_user_id, NULL)) VIRTUAL` | YES | — | Generated column for single-pending-request rule (MySQL 5.7+). **[Owner-approved deviation, Phase 30.2]** Original design specified STORED; real MySQL 5.7.24 DDL testing (Phase 30/30.1) showed STORED + FK on same referenced column (`broker_user_id`) fails with `Cannot add foreign key constraint` (also fails when split into ALTER TABLE). VIRTUAL preserves the same expression, NULL/non-pending behavior, unique constraint, and FK/cascade rules; storage mode only changed. No business-behavior change. |

- **PK:** `(id)`.
- **Foreign keys:** Real FK `broker_user_id` → `nivas_broker_profile.broker_user_id` (`ON DELETE CASCADE`, `ON UPDATE CASCADE`). Logical FK `decided_by_user_id` → `wp_users.ID`.
- **Unique constraints:** `UNIQUE KEY uq_profile_change_one_pending (pending_key)` — at most one pending request per broker (generated-column technique required because MySQL lacks partial indexes).
- **Indexes:** `KEY idx_profile_change_broker_status (broker_user_id, status)`, `KEY idx_profile_change_status_submitted (status, submitted_at)`.
- **Application invariants (MySQL 5.7 `CHECK` not enforced):** at least one `requested_*` column must be non-null; `decided_at`/`decided_by_user_id` are non-null when status is `approved` or `rejected`; `effective_at` is non-null only when `approved`; broker role has **no** read endpoint to this table.
- **Relationships:** N:1 with `nivas_broker_profile`.
- **Deletion / retention:** Rows are retained as approval history for Admin/auditor review; no automatic purge is specified **[Deferred]**. Brokers never see this history.

### 3.3 `nivas_listing`

**Business purpose:** Holds the **currently approved, effective** listing information plus publication, moderation, expiration, and renewal state. Public reads use this table only; pending edits never modify it. Exact property address and exact coordinates are deliberately absent **[Approved]**.

| Column | MySQL type | Null | Default | Notes |
|---|---|---|---|---|
| `id` | `BIGINT UNSIGNED` | NO | — | PK, AUTO_INCREMENT |
| `broker_user_id` | `BIGINT UNSIGNED` | NO | — | Real FK → `nivas_broker_profile.broker_user_id` `ON DELETE RESTRICT` |
| `title` | `VARCHAR(190)` | NO | — | Public headline |
| `description` | `TEXT` | NO | — | Public description |
| `property_type` | `VARCHAR(60)` | NO | — | Controlled vocabulary **[Assumption]**; enum values unresolved |
| `city` | `VARCHAR(100)` | NO | — | Indexed search field **[Approved]** |
| `area_locality` | `VARCHAR(150)` | NO | — | Area/locality **[Approved]** |
| `approx_map_cell` | `VARCHAR(32)` | NO | — | Coarse geohash/grid cell or zone token **[Assumption]**; never exact coordinates |
| `price_minor_units` | `BIGINT UNSIGNED` | YES | `NULL` | Integer minor units if price is published; nullability **[Assumption]** |
| `currency_code` | `CHAR(3)` | NO | `'INR'` | ISO 4217; value **[Assumption]** |
| `details_json` | `JSON` | YES | `NULL` | Non-indexed listing details (e.g., area, rooms, amenities); keys **[Assumption]** |
| `moderation_status` | `ENUM('pending','approved','rejected')` | NO | `'pending'` | Initial/overall admin approval status **[Approved]** |
| `moderation_decided_at` | `DATETIME(6)` | YES | `NULL` | Initial review decision timestamp |
| `moderation_decided_by_user_id` | `BIGINT UNSIGNED` | YES | `NULL` | Logical FK → `wp_users.ID` |
| `moderation_rejection_reason` | `VARCHAR(500)` | YES | `NULL` | Optional rejection reason **[Approved]** |
| `publication_status` | `ENUM('unpublished','published','withdrawn')` | NO | `'unpublished'` | Publication lifecycle **[Approved]** |
| `published_at` | `DATETIME(6)` | YES | `NULL` | **Original** publication timestamp; never changed by renewal **[Approved]** |
| `expires_at` | `DATETIME(6)` | YES | `NULL` | Initial `published_at + 720 HOUR`; renewal extension base is **[Deferred]** (§8.1, §15 item 5); expiration update on renewal **[Approved]** |
| `renewal_count` | `INT UNSIGNED` | NO | `0` | Cumulative count of approved 30-day renewals; represents repeated renewals as current state **[Proposed safeguard]** |
| `last_renewed_at` | `DATETIME(6)` | YES | `NULL` | Last renewal timestamp **[Approved]**; no per-renewal history table proposed (§8.1) |
| `created_at` | `DATETIME(6)` | NO | — | UTC |
| `updated_at` | `DATETIME(6)` | NO | — | UTC |

- **PK:** `(id)`.
- **Foreign keys:** Real FK `broker_user_id` → `nivas_broker_profile.broker_user_id` (`ON DELETE RESTRICT`, `ON UPDATE CASCADE`). Logical FK `moderation_decided_by_user_id` → `wp_users.ID`.
- **Unique constraints:** None (multiple listings per broker allowed; duplicate-listing detection is a report category, not a DB uniqueness rule).
- **Indexes:**
  - `KEY idx_listing_broker (broker_user_id)` — broker dashboard, deactivation visibility checks.
  - `KEY idx_listing_public (publication_status, moderation_status, expires_at)` — public search + expired label derivation.
  - `KEY idx_listing_city_area (city, area_locality)` — geo search.
  - `KEY idx_listing_property_type (property_type)` — filter.
  - `KEY idx_listing_published_at (published_at)` — ordering; read-only original publication date.
- **Relationships:** N:1 with `nivas_broker_profile`; 1:N with `nivas_listing_revision`, `nivas_buyer_inquiry`, `nivas_buyer_report`.
- **Deletion / retention:** No hard-delete workflow is approved yet; `publication_status = 'withdrawn'` is the non-destructive withdrawal state **[Assumption]**. Cascading deletion of inquiries/reports on listing deletion is **[Deferred]**.

### 3.4 `nivas_listing_revision`

**Business purpose:** Stores complete snapshots of broker-submitted edits to an already-approved listing. Previously approved data in `nivas_listing` stays public while a revision is pending; rejected revisions never replace approved data; approved revisions are applied in the same transaction as the approval decision **[Approved]**.

| Column | MySQL type | Null | Default | Notes |
|---|---|---|---|---|
| `id` | `BIGINT UNSIGNED` | NO | — | PK, AUTO_INCREMENT |
| `listing_id` | `BIGINT UNSIGNED` | NO | — | Real FK → `nivas_listing.id` `ON DELETE RESTRICT` **[Proposed safeguard]** (prevents silent loss of unapproved revision history; §3.4, §15 item 12) |
| `submitted_by_user_id` | `BIGINT UNSIGNED` | NO | — | Logical FK → `wp_users.ID` |
| `revision_payload` | `JSON` | NO | — | Full snapshot of editable listing fields only (excludes `published_at`, `expires_at`, `broker_user_id`, statuses) |
| `revision_notes` | `VARCHAR(500)` | YES | `NULL` | Optional broker note |
| `status` | `ENUM('pending','approved','rejected')` | NO | `'pending'` | Review status **[Approved]** |
| `submitted_at` | `DATETIME(6)` | NO | — | UTC |
| `decided_at` | `DATETIME(6)` | YES | `NULL` | Admin decision timestamp **[Approved]** |
| `decided_by_user_id` | `BIGINT UNSIGNED` | YES | `NULL` | Logical FK → `wp_users.ID` |
| `rejection_reason` | `VARCHAR(500)` | YES | `NULL` | Optional Admin rejection reason **[Approved]** |
| `pending_key` | `INT UNSIGNED GENERATED ALWAYS AS (IF(status = 'pending', listing_id, NULL)) VIRTUAL` | YES | — | Enforces one pending revision per listing. **[Compatibility note, Phase 30.2]** Same MySQL 5.7.24 STORED+FK limitation applies to this pattern; VIRTUAL preserves expression/uniqueness/FK behavior. Owner-approved deviation was recorded for 0.1.0 pending_key; apply same rule when implementing this future table. |

- **PK:** `(id)`.
- **Foreign keys:** Real FK `listing_id` → `nivas_listing.id` (`ON DELETE RESTRICT`, `ON UPDATE CASCADE`) **[Proposed safeguard]**; prevents silent purging of revision history before a retention/listing-deletion decision is made (§15 items 7, 12). Logical FKs `submitted_by_user_id`, `decided_by_user_id` → `wp_users.ID`.
- **Unique constraints:** `UNIQUE KEY uq_listing_one_pending (pending_key)` — prevents overlapping pending edits to the same listing.
- **Indexes:** `KEY idx_revision_listing (listing_id, submitted_at DESC)`, `KEY idx_revision_status_submitted (status, submitted_at)`.
- **Application invariants:** initial listing submission does **not** create a revision row (it is stored directly in `nivas_listing` with `moderation_status = 'pending'`); revision rows exist only for post-approval edits; approval applies `revision_payload` to `nivas_listing` without touching `published_at`, `expires_at`, `renewal_count`, or `broker_user_id`.
- **Relationships:** N:1 with `nivas_listing`.
- **Deletion / retention:** Revisions are **not** silently cascade-deleted with their parent listing (`ON DELETE RESTRICT` **[Proposed safeguard]**); standalone retention policy and hard-deletion of listings remain **[Deferred]** (§15 items 7, 12).

### 3.5 `nivas_buyer_inquiry`

**Business purpose:** Guest buyer inquiry (no buyer account). Stores buyer name and phone, explicit consent with policy version/text/timestamp, and routes exclusively to the listing's broker with no reassignment. Consent revocation immediately blocks broker access to buyer contact details **[Approved]**.

| Column | MySQL type | Null | Default | Notes |
|---|---|---|---|---|
| `id` | `BIGINT UNSIGNED` | NO | — | PK, AUTO_INCREMENT |
| `listing_id` | `BIGINT UNSIGNED` | NO | — | Real FK → `nivas_listing.id` `ON DELETE RESTRICT` **[Assumption]** |
| `broker_user_id` | `BIGINT UNSIGNED` | NO | — | Real FK → `nivas_broker_profile.broker_user_id` `ON DELETE RESTRICT`; copied from listing at submission, **immutable** |
| `buyer_name` | `VARCHAR(120)` | NO | — | PII |
| `buyer_phone` | `VARCHAR(20)` | NO | — | PII; normalized E.164 **[Assumption]** |
| `buyer_phone_hash` | `CHAR(64) CHARACTER SET ascii COLLATE ascii_bin` | NO | — | Exactly 64 lowercase hex chars from `hash_hmac('sha256', $normalizedPhone, $secret)` with dedicated rotatable secret; same implementation as reports and rotation backfill (§12.1) **[Proposed safeguard]** |
| `buyer_phone_hash_version` | `TINYINT UNSIGNED` | NO | `1` | HMAC key version used to compute `buyer_phone_hash` (rotation/backfill) **[Proposed safeguard]** |
| `consent_given` | `TINYINT(1)` | NO | `0` | Checkbox unchecked by default **[Approved]**; insert requires `1` |
| `consent_policy_version` | `VARCHAR(40)` | NO | — | Version of consent policy presented **[Approved]** |
| `consent_text_snapshot` | `VARCHAR(1000)` | NO | — | Exact consent copy shown at submission **[Approved]** |
| `consent_given_at` | `DATETIME(6)` | NO | — | UTC consent timestamp **[Approved]** |
| `consent_revoked_at` | `DATETIME(6)` | YES | `NULL` | Revocation timestamp; non-null = broker contact access denied immediately **[Approved]** |
| `created_at` | `DATETIME(6)` | NO | — | UTC |

- **PK:** `(id)`.
- **Foreign keys:** Real FKs `listing_id` → `nivas_listing.id` and `broker_user_id` → `nivas_broker_profile.broker_user_id`, both `ON DELETE RESTRICT` to avoid silent loss of consent/PII records **[Assumption]**.
- **Unique constraints:** `UNIQUE KEY uq_inquiry_listing_phone_hash (listing_id, buyer_phone_hash)` — explicit `UNIQUE (listing_id, buyer_phone_hash)` enforces exactly one inquiry per property per same phone number; different phone numbers can inquire on the same property **[Approved]**. **`UNIQUE KEY uq_inquiry_listing_phone (listing_id, buyer_phone)`** on the key-independent canonical phone is the rotation-safe final uniqueness guard **[Proposed safeguard — owner approved]** (§12.1). Both constraints and the dual-key pre-check are required because hash-only uniqueness cannot safely guard concurrent writes during key rotation.
- **Indexes:** `KEY idx_inquiry_broker_consent (broker_user_id, consent_revoked_at, created_at DESC)` — broker inbox with consent filter; `KEY idx_inquiry_listing (listing_id)` — deduplication lookup; `KEY idx_inquiry_phone_hash_version (buyer_phone_hash_version)` — bounded HMAC rehash batches **[Proposed safeguard]**.
- **Application invariants:** `consent_given = 1`, non-empty `consent_policy_version`/`consent_text_snapshot`, and `consent_given_at <= created_at` on insert (MySQL 5.7 `CHECK` not enforced; add `CHECK (consent_given = 1)` for MySQL 8.0.16+ as defense in depth). Inquiry is rejected if `nivas_listing` is not `published`/`approved` or is expired (`expires_at <= UTC_TIMESTAMP(6)`), or if the listing's broker is deactivated **[Approved]** or unverified **[Assumption for verification gating]**.
- **No reassignment:** There is no `assigned_broker_user_id`, no queue/assignment table, and no update path for `broker_user_id`. If listing ownership ever changed (not permitted under current assumptions), historical inquiries remain with the original broker.
- **No IP column:** IP rate limiting uses existing `Security\RateLimiter` WordPress transients keyed by HMAC of IP + user ID; raw or hashed IP is **not** stored in `nivas_marketplace`, satisfying data minimisation **[Approved]**.
- **Relationships:** N:1 with `nivas_listing`; N:1 with `nivas_broker_profile`.
- **Deletion / retention:** **[Approved]** consent revocation immediately blocks broker access to buyer contact details; **[Deferred]** inquiry retention period, post-revocation erasure/anonymisation, and re-consent/re-submission after revocation (§9.1, §15 item 6). No retention period or automatic deletion timestamp is invented.

### 3.6 `nivas_buyer_report`

**Business purpose:** Guest buyer reports on listings with mandatory category, optional description, one report per property per phone number, admin-only reporter phone visibility, and 720-hour (30 × 24 h) retention eligibility tracked in `delete_after` from submission (if pending) or admin decision. Physical deletion happens on the next successful one-minute real server cron execution. **No report-specific deletion audit record is retained** **[Approved]**.

| Column | MySQL type | Null | Default | Notes |
|---|---|---|---|---|
| `id` | `BIGINT UNSIGNED` | NO | — | PK, AUTO_INCREMENT |
| `listing_id` | `BIGINT UNSIGNED` | NO | — | Real FK → `nivas_listing.id` **`ON DELETE RESTRICT`** **[Approved / Proposed safeguard]** — a listing must not be hard-deleted while reports remain under the 720-hour retention eligibility period |
| `reporter_phone` | `VARCHAR(20)` | NO | — | PII; **Admin-only** visibility; canonically normalized E.164 **[Assumption]**; never selected by broker/seller queries or serializers (§12.2) **[Approved]** |
| `reporter_phone_hash` | `CHAR(64) CHARACTER SET ascii COLLATE ascii_bin` | NO | — | Exactly 64 lowercase hex chars from `hash_hmac('sha256', $normalizedPhone, $secret)` with dedicated rotatable secret; same implementation as inquiries and rotation backfill (§12.1) **[Proposed safeguard]** |
| `reporter_phone_hash_version` | `TINYINT UNSIGNED` | NO | `1` | HMAC key version used to compute `reporter_phone_hash` (rotation/backfill) **[Proposed safeguard]** |
| `category` | `ENUM('fraud_fake_listing','incorrect_information','duplicate_listing','suspicious_price','other')` | NO | — | Mandatory; **no default** **[Approved]** |
| `description` | `VARCHAR(2000)` | YES | `NULL` | Optional **[Approved]** |
| `status` | `ENUM('pending','approved','rejected')` | NO | `'pending'` | Review status **[Approved]** |
| `decision_reason` | `VARCHAR(500)` | YES | `NULL` | Optional admin decision / rejection reason |
| `submitted_at` | `DATETIME(6)` | NO | — | UTC |
| `decided_at` | `DATETIME(6)` | YES | `NULL` | Admin decision timestamp **[Approved]** |
| `decided_by_user_id` | `BIGINT UNSIGNED` | YES | `NULL` | Logical FK → `wp_users.ID` |
| `delete_after` | `DATETIME(6)` | NO | — | Authoritative UTC retention eligibility threshold: `submitted_at + 720 HOUR`, or `decided_at + 720 HOUR` after decision **[Approved]** |

- **PK:** `(id)`.
- **Foreign keys:** Real FK `listing_id` → `nivas_listing.id` (`ON DELETE RESTRICT`) **[Approved / Proposed safeguard]**; a listing cannot be hard-deleted while any of its buyer reports remain subject to the approved 720-hour `delete_after` eligibility period. Listing hard-deletion policy is otherwise **[Deferred]** (§15 item 7). Logical FK `decided_by_user_id` → `wp_users.ID`.
- **Unique constraints:** explicit `UNIQUE KEY uq_report_listing_phone_hash (listing_id, reporter_phone_hash)` — `UNIQUE (listing_id, reporter_phone_hash)` enforces one report per property per same phone number **[Approved]**. **`UNIQUE KEY uq_report_listing_phone (listing_id, reporter_phone)`** on the key-independent canonical phone is the rotation-safe final uniqueness guard **[Proposed safeguard — owner approved]** (§12.1). `reporter_phone` remains Admin-only; no broker/seller query, serializer, or view selects it (§12.2).
- **Indexes:** `KEY idx_report_delete_after (delete_after)` (one-minute cron eligibility lookup), `KEY idx_report_status_submitted (status, submitted_at)` (admin queue), `KEY idx_report_listing (listing_id)`, `KEY idx_report_phone_hash_version (reporter_phone_hash_version)` (bounded HMAC rehash batches **[Proposed safeguard]**).
- **Application invariants:** on insert `delete_after = DATE_ADD(submitted_at, INTERVAL 720 HOUR)`; on decision, in the **same transaction** (with `SELECT ... FOR UPDATE` on the report row) set `status`, `decided_at`, `decided_by_user_id`, `decision_reason`, and `delete_after = DATE_ADD(decided_at, INTERVAL 720 HOUR)` (§14.1). No trigger, no soft-delete column, no archive/deletion-audit table, no deletion log entry.
- **Access control (Admin-only `reporter_phone`) [Approved]:** only administrators (`manage_options` or a dedicated future report-review capability) may read `reporter_phone`; `reporter_phone_hash` is never exposed to any role. Broker/seller-facing queries, repositories, and API serializers must use explicit column allowlists (no `SELECT *`), role-scoped repository methods that cannot select `reporter_phone`, explicit DTO/serializer allowlists, mandatory `permission_callback`, and role-based tests asserting `reporter_phone` is absent **[Proposed safeguard]** (§12.2). Broker/seller may see only count/status of reports relevant to their listing if approved later **[Assumption]**.
- **Relationships:** N:1 with `nivas_listing`.
- **Deletion / retention:** Every minute, a real server cron cleanup selects only `delete_after <= UTC_TIMESTAMP(6)` and performs batched hard `DELETE` using the dedicated Nivas `wpdb` connection, with concurrency-safe execution (§10, §14). No deletion audit table or report-specific deletion record is retained **[Approved]**.

### 3.7 Optional read-only view: `nivas_admin_review_queue_v`

A `VIEW` (not a table; no duplicated data) unifying pending items for Admin review across all four workflows:

```text
review_type IN ('listing_review','listing_revision','broker_profile_change','buyer_report')
target_id, listing_id, broker_user_id, submitted_at, status
```

Backed by `UNION ALL` of pending rows from `nivas_listing`, `nivas_listing_revision`, `nivas_broker_profile_change_request`, and `nivas_buyer_report`. It is a convenience read model; all decisions still write to the owning table inside its transaction. MySQL 5.7 supports `VIEW` with `UNION ALL`.

---

## 4. Relationships and ER diagram (Mermaid)

```mermaid
erDiagram
    WP_USERS {
        bigint ID PK "nivas DB - external, read-only reference"
    }
    NIVAS_BROKER_PROFILE {
        bigint broker_user_id PK,FK
        varchar phone UK
        varchar email
        varchar agency_name
        varchar office_address
        enum verification_status
        enum account_status
        datetime verified_at
        datetime deactivated_at
        datetime reactivated_at
        enum wp_email_sync_status
        int wp_email_sync_attempts
    }
    NIVAS_BROKER_PROFILE_CHANGE_REQUEST {
        bigint id PK
        bigint broker_user_id FK
        varchar requested_phone
        varchar requested_email
        varchar requested_agency_name
        varchar requested_office_address
        enum status
        datetime submitted_at
        datetime decided_at
        bigint decided_by_user_id FK
        varchar rejection_reason
        datetime effective_at
    }
    NIVAS_LISTING {
        bigint id PK
        bigint broker_user_id FK
        varchar title
        text description
        varchar property_type
        varchar city
        varchar area_locality
        varchar approx_map_cell
        bigint price_minor_units
        json details_json
        enum moderation_status
        enum publication_status
        datetime published_at
        datetime expires_at
        int renewal_count
        datetime last_renewed_at
    }
    NIVAS_LISTING_REVISION {
        bigint id PK
        bigint listing_id FK
        bigint submitted_by_user_id FK
        json revision_payload
        enum status
        datetime submitted_at
        datetime decided_at
        bigint decided_by_user_id FK
        varchar rejection_reason
    }
    NIVAS_BUYER_INQUIRY {
        bigint id PK
        bigint listing_id FK
        bigint broker_user_id FK
        varchar buyer_name
        varchar buyer_phone UK
        char buyer_phone_hash UK
        tinyint buyer_phone_hash_version
        tinyint consent_given
        varchar consent_policy_version
        varchar consent_text_snapshot
        datetime consent_given_at
        datetime consent_revoked_at
    }
    NIVAS_BUYER_REPORT {
        bigint id PK
        bigint listing_id FK
        varchar reporter_phone UK
        char reporter_phone_hash UK
        tinyint reporter_phone_hash_version
        enum category
        varchar description
        enum status
        datetime submitted_at
        datetime decided_at
        datetime delete_after
    }

    WP_USERS ||..|| NIVAS_BROKER_PROFILE : "logical 1:1 (cross-DB)"
    WP_USERS ||..o{ NIVAS_BROKER_PROFILE_CHANGE_REQUEST : "decided_by (logical)"
    WP_USERS ||..o{ NIVAS_LISTING : "moderated_by (logical)"
    WP_USERS ||..o{ NIVAS_LISTING_REVISION : "submitted/decided (logical)"
    NIVAS_BROKER_PROFILE ||--o{ NIVAS_BROKER_PROFILE_CHANGE_REQUEST : "1:N"
    NIVAS_BROKER_PROFILE ||--o{ NIVAS_LISTING : "1:N owns"
    NIVAS_BROKER_PROFILE ||--o{ NIVAS_BUYER_INQUIRY : "1:N exclusive routing"
    NIVAS_LISTING ||--o{ NIVAS_LISTING_REVISION : "1:N edits"
    NIVAS_LISTING ||--o{ NIVAS_BUYER_INQUIRY : "1:N inquiries"
    NIVAS_LISTING ||--o{ NIVAS_BUYER_REPORT : "1:N reports"
```

Solid lines = real `FOREIGN KEY` inside `nivas_marketplace`. Dotted lines = logical cross-DB references to `wp_users.ID` in `nivas` (application-enforced; no cross-DB constraints). `UK` on canonical `phone` / `buyer_phone` / `reporter_phone` marks key-independent unique anchors (`uq_broker_phone` **[Approved]**; `uq_inquiry_listing_phone` / `uq_report_listing_phone` **[Proposed safeguard — owner approved]**).

---

## 5. Primary and foreign key strategy

| Aspect | Decision |
|---|---|
| PK type | `BIGINT UNSIGNED AUTO_INCREMENT` matching `wp_users.ID` (`bigint(20) unsigned`), except `nivas_broker_profile.broker_user_id` as natural PK |
| Intra-DB FKs | Real `FOREIGN KEY` constraints for `broker_user_id` and `listing_id` references within `nivas_marketplace`; explicit `ON DELETE` / `ON UPDATE` rules |
| Cross-DB FKs | **None.** `nivas.wp_users` is never referenced by a MySQL FK constraint (would couple schemas, require elevated privileges, and harm Hostinger portability). Existence/authorization is validated in PHP against WordPress user APIs |
| Reviewer IDs | `decided_by_user_id`, `moderation_decided_by_user_id`, `submitted_by_user_id` are logical FKs to `wp_users.ID`; `NULL` until decision where optional |
| Inquiry broker pinning | `nivas_buyer_inquiry.broker_user_id` is a real FK to `nivas_broker_profile` and is **write-once** to guarantee exclusive routing with no reassignment |
| Listing-related `ON DELETE` rules | `nivas_buyer_report.listing_id`, `nivas_buyer_inquiry.listing_id`, and `nivas_listing_revision.listing_id` use `ON DELETE RESTRICT` **[Approved / Proposed safeguard]**: reports remain subject to the approved 720-hour `delete_after` eligibility period and must not be silently cascade-deleted by a listing hard-delete; inquiries carry approved consent/PII and revisions have **[Deferred]** retention. Listing hard-deletion policy itself remains **[Deferred]** (§15 item 7); no new retention period is invented |
| WordPress user references (no cross-DB FKs) | `wp_users.ID` is `bigint(20) unsigned` (verified locally in `nivas`); marketplace columns use `BIGINT UNSIGNED` of matching type. Existence/authorization of `broker_user_id`, `decided_by_user_id`, `moderation_decided_by_user_id`, and `submitted_by_user_id` is validated via WordPress user APIs in PHP; `nivas` tables and global `$wpdb` are never written by marketplace workflows. Cleanup/reconciliation when a WP user is deleted is **[Deferred]** (§16.2 item 7) **[Proposed safeguard]** |

All real intra-DB foreign keys require `InnoDB` (specified for every table); MySQL 5.7.24 supports the declared `ON DELETE CASCADE` (only `nivas_broker_profile_change_request.broker_user_id`), `ON DELETE RESTRICT` (all listing-related child FKs), and `ON UPDATE CASCADE` rules. No cross-database constraint or cross-database transaction is assumed (§7.1).

---

## 6. Unique constraints and indexes

| Table | Constraint / Index | Purpose |
|---|---|---|
| `nivas_broker_profile` | `PRIMARY KEY (broker_user_id)` | 1:1 with WP user |
| | `uq_broker_phone (phone)` | **Globally unique approved broker phone for login** **[Approved]**; also phone-login lookup (§7.2) |
| | `idx_broker_status (account_status, verification_status)` | Public visibility filter on broker state |
| | `idx_broker_email_sync (wp_email_sync_status)` | Idempotent `user_email` sync retry queue **[Proposed safeguard]** |
| `nivas_broker_profile_change_request` | `uq_profile_change_one_pending (pending_key)` | One pending sensitive-change request per broker |
| | `idx_profile_change_broker_status (broker_user_id, status)` | Broker/admin status lookup |
| | `idx_profile_change_status_submitted (status, submitted_at)` | Admin queue ordering |
| `nivas_listing` | `idx_listing_broker (broker_user_id)` | Broker listings, deactivation checks |
| | `idx_listing_public (publication_status, moderation_status, expires_at)` | Public search + expired-label derivation |
| | `idx_listing_city_area (city, area_locality)` | City/locality filtering |
| | `idx_listing_property_type (property_type)` | Type filtering |
| | `idx_listing_published_at (published_at)` | Original publication ordering |
| `nivas_listing_revision` | `uq_listing_one_pending (pending_key)` | One pending revision per listing |
| | `idx_revision_listing (listing_id, submitted_at DESC)` | Revision history |
| | `idx_revision_status_submitted (status, submitted_at)` | Admin queue |
| `nivas_buyer_inquiry` | `uq_inquiry_listing_phone_hash (listing_id, buyer_phone_hash)` | Explicit `UNIQUE (listing_id, buyer_phone_hash)`; one inquiry per property per phone number **[Approved]** |
| | `uq_inquiry_listing_phone (listing_id, buyer_phone)` | **Key-independent canonical uniqueness guard** — rotation-safe final defence against concurrent duplicate inserts **[Proposed safeguard — owner approved]** (§12.1) |
| | `idx_inquiry_broker_consent (broker_user_id, consent_revoked_at, created_at DESC)` | Broker inbox with consent filtering |
| | `idx_inquiry_listing (listing_id)` | Deduplication lookup |
| | `idx_inquiry_phone_hash_version (buyer_phone_hash_version)` | Bounded HMAC key rotation/backfill batches **[Proposed safeguard]** |
| `nivas_buyer_report` | `uq_report_listing_phone_hash (listing_id, reporter_phone_hash)` | Explicit `UNIQUE (listing_id, reporter_phone_hash)`; one report per property per phone number **[Approved]** |
| | `uq_report_listing_phone (listing_id, reporter_phone)` | **Key-independent canonical uniqueness guard** — rotation-safe final defence against concurrent duplicate inserts; `reporter_phone` remains Admin-only **[Proposed safeguard — owner approved]** (§12.1, §12.2) |
| | `idx_report_delete_after (delete_after)` | One-minute cron retention eligibility cleanup (`delete_after <= UTC_TIMESTAMP(6)`) |
| | `idx_report_status_submitted (status, submitted_at)` | Admin queue |
| | `idx_report_listing (listing_id)` | Listing-level lookup |
| | `idx_report_phone_hash_version (reporter_phone_hash_version)` | Bounded HMAC key rotation/backfill batches **[Proposed safeguard]** |

**Generated-column unique constraints (MySQL 5.7.24):** `GENERATED ALWAYS AS (IF(status = 'pending', <id>, NULL)) VIRTUAL` with `UNIQUE KEY` requires MySQL 5.7+ (confirmed locally: 5.7.24); `IF()` is deterministic, generated column types match their referenced IDs, and multiple `NULL` values in the unique index permit any number of non-pending rows. Hash columns use `ascii_bin` collation so unique indexes remain compact under `utf8mb4`. Verify Hostinger MySQL version and generated-column/unique support at deployment **[Hosting verification]**.

**Phase 30.2 owner-approved deviation (0.1.0 pending_key):** original design specified STORED. Real MySQL 5.7.24 execution showed STORED + FK on same referenced column (`broker_user_id`) is incompatible (`Cannot add foreign key constraint`; also fails when split into ALTER TABLE). VIRTUAL was validated on MySQL 5.7.24 and preserves expression, uniqueness, NULL semantics, FK, and ON DELETE/UPDATE CASCADE behavior. No business-behavior change. Future tables with the same pattern should use VIRTUAL on MySQL 5.7.24 unless revalidated.

---

## 7. Broker account lifecycle

1. **Registration / identity:** WordPress user authenticates via existing WP cookies (`nivas_broker` role **[Assumption]**). A `nivas_broker_profile` row is created with `verification_status='pending'`, `account_status='active'`, and submitted approved-on-verification contact fields. No password column exists.
2. **Verification:** Admin sets `verification_status='verified'` (or `rejected`/`suspended`) with `verified_at` and `verified_by_user_id`. Listing creation/inquiry eligibility while `pending`/`rejected`/`suspended` is **[Deferred]**.
3. **Sensitive field change [Approved]:** Broker submits only changed fields among phone, email, agency name, office address → row in `nivas_broker_profile_change_request` with `status='pending'`, `submitted_at`. Old values in `nivas_broker_profile` remain effective; `requested_email` and `requested_phone` never affect login while pending. Broker cannot read change history. Admin approves → single transaction in `nivas_marketplace` checks phone uniqueness before applying (§7.2), copies non-null `requested_*` into profile and sets `status='approved'`, `decided_at`, `effective_at`; if email was approved, the best-effort `wp_users.user_email` synchronisation follows (§7.1). Or rejects → `status='rejected'`, `rejection_reason`, profile unchanged.
4. **Deactivation [Approved]:** Admin sets `account_status='deactivated'`, `deactivated_at`, clears `reactivated_at`. **Deactivation automatically hides all the broker's published listings** from public search/detail and disables inquiry submission; no listing status, `published_at`, or `expires_at` is altered.
5. **Reactivation [Approved]:** Admin sets `account_status='active'`, `reactivated_at`, clears `deactivated_at`. **Previously approved listings are automatically restored to their prior eligible state without requiring new Admin approval.** Unexpired listings return with unchanged `published_at` and `expires_at`; **expired listings remain expired** (publicly visible with the Expired label, inquiries disabled until renewed).
6. **No data loss:** Deactivation never deletes profile, listings, inquiries, or report rows.

### 7.1 Broker email synchronisation (registered email / phone login)

**Approved context:** Broker login supports registered email or phone; email is a sensitive field requiring Admin approval; old approved values remain effective while a request is pending; new values become effective only after approval. WordPress `wp_users.user_email` is the authentication email; `nivas_broker_profile.email` is the approved marketplace contact email.

- **Authoritative email during pending approval [Approved]:** `nivas_broker_profile.email` and `wp_users.user_email` stay unchanged while `nivas_broker_profile_change_request.status='pending'`. `requested_email` is never used for login or synced to WordPress before approval.
- **No cross-database transaction [Conflict / Risk]:** `nivas_marketplace` and `nivas` are separate databases; no distributed/XA transaction or cross-DB FK is assumed. Synchronisation is therefore a **two-phase, best-effort, idempotent** workflow **[Proposed safeguard]**:
  1. In one transaction on the dedicated Nivas connection, approve the request and update `nivas_broker_profile.email`, `effective_at`, `decided_at`, `decided_by_user_id`; when `requested_email` is non-null, set `wp_email_sync_status='pending'`, `wp_email_sync_attempts=0`, `wp_email_sync_last_attempt_at=NULL`.
  2. After commit, via WordPress user APIs on the `nivas` database, check for email conflicts and update **only** `wp_users.user_email` for `broker_user_id` (never global `$wpdb` reassignment, never any other WP row). Mark `wp_email_sync_status='synced'` only after the WordPress API confirms the target email is stored.
  3. On failure, keep `wp_email_sync_status='failed'` or `'conflict'` with aggregated `wp_email_sync_attempts` and UTC `wp_email_sync_last_attempt_at`; store only a generic error code, **never** the email or PII in error text/logs.
- **Authoritative approved email [Approved]:** once Admin approves an email change, the approved `nivas_broker_profile.email` is authoritative for the intended login email; `wp_users.user_email` remains the **operational** WordPress login identifier until synchronisation succeeds. Pending `requested_email` never becomes authoritative and never affects login before approval (§7 step 3).
- **Duplicate email conflicts [Proposed safeguard]:** before writing `wp_users.user_email`, canonicalize (trim/lowercase) and check whether another WordPress user already owns that email (and whether another `nivas_broker_profile` already uses it). **Never overwrite or duplicate another account's `user_email`.** On conflict, skip the WP write and mark `wp_email_sync_status='conflict'`; the other account's credentials remain untouched. The business choice between (a) rejecting the email approval and (b) approving profile contact email while leaving WP auth email unchanged is **[Deferred]** (§15 item 4).
- **Detectable failure [Proposed safeguard]:** every failure persists `wp_email_sync_status IN ('failed','conflict')`, increments `wp_email_sync_attempts`, and writes UTC `wp_email_sync_last_attempt_at` (generic error code/class only, never the email or other PII). Operations detect failed/stale sync via `idx_broker_email_sync` queries and a non-PII Admin/ops alert when status remains non-`synced` past the retry/backoff window; success is recorded only after the WordPress API confirms the target email is stored.
- **Idempotent retry and partial-failure recovery [Proposed safeguard]:** a bounded retry job keyed by `broker_user_id` scans `wp_email_sync_status IN ('pending','failed')` via `idx_broker_email_sync` with capped attempts and backoff. Each retry re-reads the **current** approved `nivas_broker_profile.email`, re-checks conflicts, and writes only `wp_users.user_email` for that `broker_user_id`; setting it to its already-synced value is a no-op, and stale approvals are never replayed (compare target email / `effective_at` before writing). Until reconciliation succeeds, the broker continues to log in with their previously approved `wp_users.user_email` or globally unique approved phone (§7.2), never with a pending value. Repeated unresolved failures or `conflict` are escalated to Admin/ops for manual resolution; whether to roll back an already-approved profile email after partial sync remains **[Deferred]** (§15 item 4).
- **Login protection [Approved / Proposed safeguard]:** only Admin-approved values are eligible for login. `requested_email` and `requested_phone` never affect login while pending. `wp_users.user_email` remains the operational login email until sync succeeds; login by registered phone reads only the globally unique approved `nivas_broker_profile.phone` (§7.2), never `requested_phone`. A failed or conflicting email sync is detectable, idempotently retried, and never disrupts login: the broker keeps using their previously approved `wp_users.user_email` or approved phone while the approved contact email may differ until reconciliation.

### 7.2 Broker phone login uniqueness and approval conflict handling

**Approved business decision:** brokers can log in using registered email **or** phone; therefore the **approved broker phone must be globally unique** across all broker profiles. Pending phone changes never replace the approved phone, and uniqueness is checked **before** Admin approval. Broker phone numbers are PII and must **never be exposed publicly** (no public listing/detail/search query, serializer, or cache may select `nivas_broker_profile.phone`; only the owning broker's own profile and authorized Admin/ops views may read it, with `Cache-Control: no-store` and no `SELECT *`).

- **Database-level authority [Approved / Proposed safeguard]:** `UNIQUE KEY uq_broker_phone (phone)` on the canonically normalized E.164 approved phone in `nivas_broker_profile` is the final authority; MySQL/InnoDB rejects any second broker profile with the same approved phone regardless of application races.
- **Application pre-check before approval [Proposed safeguard]:** before approving a request with `requested_phone`, normalize via the same canonical routine (§12.1) and check whether another `nivas_broker_profile` already holds that phone. If it does, reject/flag the approval as a conflict; **never** write `requested_phone` into `nivas_broker_profile.phone` and never overwrite another broker's login phone.
- **Concurrent approval/change conflicts [Proposed safeguard]:** two Admins approving different brokers' pending requests for the same phone (or concurrent approvals touching one broker) are serialized by InnoDB row locks plus the unique index:
  1. Begin one transaction on the dedicated Nivas connection; lock the `nivas_broker_profile_change_request` row with `SELECT ... FOR UPDATE` and verify `status='pending'` (second approver on the same request sees a non-pending state and exits safely).
  2. Lock the owning `nivas_broker_profile` row with `SELECT ... FOR UPDATE`, then update `phone` to the normalized `requested_phone` and mark the request `approved` with decision fields in the same transaction.
  3. The first committer wins. If a concurrent transaction attempts the same phone, `uq_broker_phone (phone)` raises a duplicate-key error (MySQL 1062 / SQLSTATE 23000); roll back the entire transaction, leave both previously approved phones unchanged, surface a generic non-PII conflict to Admin, and keep the losing pending request available for rejection or resubmission. No partially applied approval or duplicate login identity is possible.
- **HMAC key rotation [Approved / Proposed safeguard]:** broker phone identity uniqueness is anchored to the **key-independent canonical `phone` column**, not to the rotatable buyer/report HMAC secret. Rotating `NIVAS_PHONE_HASH_SECRET` (§12.1) never modifies `nivas_broker_profile.phone` and cannot create duplicate broker phone identities. If a future broker-phone HMAC lookup column is introduced for privacy-preserving authentication queries, it must be derived from the same globally unique canonical `phone` and must **never replace** `uq_broker_phone (phone)` as the uniqueness authority; its own rotation must maintain dual-key lookup without relaxing the canonical unique constraint.
- **Normalisation changes [Risk]:** changing the canonical phone normalisation rule (e.g., country-code assumptions, §15 item 9) is a separate data migration that must validate global uniqueness before activating, because `uq_broker_phone` enforces uniqueness on the stored canonical form.

---

## 8. Property listing lifecycle

1. **Submission:** Broker creates `nivas_listing` with descriptive/property fields; `moderation_status='pending'`, `publication_status='unpublished'`, `published_at=NULL`, `expires_at=NULL`. Not publicly visible, no inquiries.
2. **Admin approval:** Sets `moderation_status='approved'`, `moderation_decided_at`, `moderation_decided_by_user_id`, `publication_status='published'`, `published_at=UTC`, `expires_at = published_at + 720 HOUR` (30 × 24 hours). `published_at` is the **original** publication date and is never overwritten.
3. **Public visibility / expiry:** Public query requires `publication_status='published'`, `moderation_status='approved'`, and broker `account_status='active'` (automatic hiding/restoration on deactivation/reactivation **[Approved]**; verified status gating **[Assumption]**). When `expires_at <= UTC_TIMESTAMP(6)`, listing remains publicly visible with an **Expired** label derived at query time — no cron or status mutation needed — and inquiry submission is disabled.
4. **Edits / revisions:** Broker submits `nivas_listing_revision` with full editable snapshot; `nivas_listing` remains unchanged so previously approved information stays public. On approval, apply `revision_payload` to `nivas_listing` in the same transaction; on rejection, leave `nivas_listing` untouched. Revisions never alter `published_at`, `expires_at`, `renewal_count`, `broker_user_id`, or moderation columns.
5. **Renewal (30 days):** Broker may renew a listing for another 30 days **[Approved]**. `published_at` is never modified **[Approved]**, and repeated renewals are represented by `renewal_count` and `last_renewed_at` (§8.1). **The extension base (`expires_at` vs renewal action `UTC_TIMESTAMP(6)`), renewal of already-expired listings, maximum renewals, stacking of renewals, and whether per-renewal history is required are [Deferred]** (§15 item 5); no formula is silently chosen. Free if broker's subscription is active (checked via an external entitlement provider **[Deferred]**). **Inactive-subscription renewal fee is undecided** — no price column, fee row, or hardcoded amount is proposed.
6. **Withdrawal / deletion:** `publication_status='withdrawn'` hides the listing; hard deletion policy is **[Deferred]**.

### 8.1 Renewal representation, history, and expiry

- **Current-state representation [Proposed safeguard]:** `nivas_listing.expires_at`, `renewal_count` (cumulative approved renewals), and `last_renewed_at` (UTC) safely represent repeated renewals without a separate history table. Each renewal updates these fields atomically in a single transaction on `nivas_listing`, guarded by `SELECT ... FOR UPDATE` so two concurrent renewal requests cannot double-extend or mis-increment (§16.3).
- **Original publication date [Approved]:** `published_at` is immutable after initial publication; renewal never changes it.
- **Per-renewal history [Deferred]:** a separate renewal history table (recording each renewal timestamp, entitlement check, and any fee/payment reference) is **not** proposed because fee, payment, and entitlement rules are undecided. Whether such a table is needed is deferred to the subscription/payment decision (§15 item 2, §15 item 5).
- **Expired listings [Approved]:** when `expires_at <= UTC_TIMESTAMP(6)`, the listing remains publicly visible with an Expired label derived at query time and inquiry submission is disabled. Deactivation/reactivation hides/restores the listing without changing `expires_at`; expired listings remain expired (§7).

---

## 9. Buyer inquiry and consent lifecycle

1. **Guest submission:** No buyer account. Validate required `buyer_name`, normalized `buyer_phone`, listing is published/approved, not expired, and broker is active. Consent checkbox is unchecked by default in UI; server rejects submission unless `consent_given = 1` with `consent_policy_version`, `consent_text_snapshot`, and `consent_given_at`.
2. **Deduplication:** `UNIQUE (listing_id, buyer_phone_hash)` allows exactly one inquiry per property per phone number; the same phone may inquire on different properties, and different phones may inquire on the same property.
3. **Exclusive routing:** `broker_user_id` is copied from `nivas_listing.broker_user_id` at insert and is never updated. No reassignment/assignment table exists.
4. **Rate limiting:** `Security\RateLimiter` (WordPress transients keyed by HMAC of IP + user ID) throttles submission attempts; no IP address or raw client identifier is stored in `nivas_marketplace`.
5. **Consent revocation [Approved]:** Buyer revokes via a signed/tokenized revocation channel **[Deferred]**; sets `consent_revoked_at = UTC`. Broker contact queries require `consent_revoked_at IS NULL` for selecting/serializing `buyer_name` and `buyer_phone`, so revocation takes effect immediately on the next request (server-side masking at query/serializer layer; no cached contact payloads; `Cache-Control: no-store`). Whether the broker sees a redacted stub or no row at all is **[Assumption]**.
6. **Retention:** **[Deferred]** — no inquiry retention period or automatic purge is approved; define a privacy retention policy before launch (§9.1, §15 item 6).

### 9.1 Decided vs undecided inquiry rules and revocation consequences

| Aspect | Status | Detail |
|---|---|---|
| Guest submission, name + phone, explicit consent, one per property per phone, exclusive broker routing, no reassignment, immediate contact masking on revocation, IP rate limiting without storing IP | **[Approved]** | §3.5, §9 |
| Inquiry retention period / automatic deletion | **[Deferred]** | No retention duration or deletion timestamp is invented (§15 item 6) |
| Post-revocation erasure or anonymisation of `buyer_name` / `buyer_phone` | **[Deferred]** | Revocation currently masks contact data immediately; whether/how stored PII is later erased needs owner approval (§15 item 6) |
| Re-consent or re-submission after revocation | **[Deferred]** | `UNIQUE (listing_id, buyer_phone_hash)` (and the proposed canonical `UNIQUE (listing_id, buyer_phone)`) still blocks a second row for the same phone on the same listing; allowing re-consent requires an explicit decision on reusing or resetting the existing row |
| Broker view after revocation (redacted stub vs no row) | **[Assumption]** | §9 step 5 |

**Consequences of consent revocation [Approved / Proposed safeguard]:** as soon as `consent_revoked_at` is set, broker-facing queries and serializers must never return `buyer_name` or `buyer_phone`, including list/detail/inbox/export endpoints and cached responses; existing inquiry rows remain in `nivas_marketplace` solely under the undecided retention policy until owner-approved erasure rules are defined.

---

## 10. Buyer report retention lifecycle

**Approved execution policy (Option A — real server cron every minute).** `delete_after` is the authoritative UTC `DATETIME(6)` retention eligibility threshold. The 720-hour timestamp is **exact**; physical deletion occurs on the next successful cron execution. Under normal scheduling the expected delay is ≤ approximately one minute, but OS or hosting delays can increase it. This is **not guaranteed exact-time deletion** (see §14 and §16.2 item 1).

| Event | `delete_after` value | Deletion behaviour |
|---|---|---|
| Report submitted (`status='pending'`) | `DATE_ADD(submitted_at, INTERVAL 720 HOUR)` | Eligible for deletion 720 hours after submission if no admin decision is made |
| Admin approves (`status='approved'`) | `DATE_ADD(decided_at, INTERVAL 720 HOUR)` | Decision fields and `delete_after` updated atomically in the same transaction; eligible 720 hours after the decision |
| Admin rejects (`status='rejected'`) | `DATE_ADD(decided_at, INTERVAL 720 HOUR)` | Same as above |

- On approval or rejection, `status`, `decided_at`, `decided_by_user_id`, `decision_reason`, and `delete_after` are committed together in **one database transaction** so a report is never left with an inconsistent eligibility timestamp. A decision is rejected if `delete_after <= UTC_TIMESTAMP(6)` (row already due for deletion).
- Every minute, the real server cron cleanup selects **only** records satisfying `delete_after <= UTC_TIMESTAMP(6)` and deletes them via bounded batches (logical shape: `DELETE FROM nivas_buyer_report WHERE delete_after <= UTC_TIMESTAMP(6) ORDER BY delete_after LIMIT 500`, repeated until no eligible rows remain), avoiding long-running locks.
- Concurrency-safe execution: a short-lived, non-blocking, owner-safe run lock with TTL and stale-lock recovery prevents overlapping cleanup runs from doing duplicate work; if a run is already in progress, the new invocation exits cleanly and the next minute's run retries. Lock/transaction/race handling are specified in §14.1. Batched `DELETE` of already-eligible rows is idempotent, so no duplicate processing or unsafe state can occur even if a run is interrupted.
- The cleanup uses the **dedicated Nivas `wpdb` connection only** (`Database\Connection::get()` targeting `nivas_marketplace`); global `$wpdb` and WordPress `nivas` tables are never used for cleanup.
- **No deletion audit table or report-specific deletion record is retained** — no soft delete, no `deleted_at`, no archive table, no log entry containing reporter phone or report ID.
- Only Admin can view `reporter_phone`; broker/seller endpoints never select it.

---

## 11. Admin review workflows

| Workflow | Pending source | Approval effect | Rejection effect | Decision fields |
|---|---|---|---|---|
| Listing review | `nivas_listing` where `moderation_status='pending'` | `moderation_status='approved'`, `publication_status='published'`, `published_at=UTC`, `expires_at=+720h`, decision fields | `moderation_status='rejected'`, `moderation_rejection_reason`, stays `unpublished` | `moderation_decided_at`, `moderation_decided_by_user_id`, `moderation_rejection_reason` |
| Listing revision | `nivas_listing_revision` where `status='pending'` | Apply `revision_payload` to `nivas_listing` + `status='approved'`, `decided_at`, `decided_by_user_id` (one transaction) | `status='rejected'`, `rejection_reason`; `nivas_listing` untouched | `decided_at`, `decided_by_user_id`, `rejection_reason` |
| Broker sensitive profile change | `nivas_broker_profile_change_request` where `status='pending'` | Copy non-null `requested_*` to `nivas_broker_profile`, set `status='approved'`, `decided_at`, `effective_at`, `decided_by_user_id` (one transaction) | `status='rejected'`, `rejection_reason`; profile untouched | `decided_at`, `decided_by_user_id`, `rejection_reason`, `effective_at` |
| Buyer report | `nivas_buyer_report` where `status='pending'` | Single transaction: `status='approved'`, `decided_at`, `decided_by_user_id`, `decision_reason`, `delete_after=decided_at+720h` | Single transaction: `status='rejected'`, same decision fields + `decision_reason` | `decided_at`, `decided_by_user_id`, `decision_reason`, `delete_after` |

- Unified queue: `nivas_admin_review_queue_v` provides read-only prioritization by `submitted_at`; each approval/rejection writes only to the owning table with its own transaction and capability check.
- Admin role/capability mapping (`manage_options` vs `nivas_ops`/`nivas_manage_platform`) is **[Deferred]**; `nivas_access_admin_health` from Phase 26 is health-only and must not grant review rights.

---

## 12. Privacy and security considerations

- **Data minimisation:** No exact property address, no exact coordinates, no raw IP in marketplace tables, no duplicate passwords, no buyer account table, no report deletion audit.
- **PII columns:** `nivas_broker_profile.phone/email/office_address`, `nivas_broker_profile_change_request.requested_*`, `nivas_buyer_inquiry.buyer_name/buyer_phone`, `nivas_buyer_report.reporter_phone`. Access must be capability-gated per endpoint; broker/seller roles never receive `reporter_phone` or other brokers' inquiry data.
- **Hashing:** `buyer_phone_hash` and `reporter_phone_hash` use HMAC-SHA256 with a **dedicated secret separate from `AUTH_SALT`** and canonical phone normalisation; full strategy in §12.1 **[Proposed safeguard]**.
- **Consent:** Explicit opt-in with immutable policy version, text snapshot, and UTC timestamp; revocation immediately blocks contact visibility.
- **No secrets in schema or logs:** No credentials, API keys, or gateway secrets; `Security\Redactor` and `SafeError` remain in force; report deletion must not write reporter identifiers to logs.
- **Prepared SQL / identifier whitelist:** All queries through `Database\Repository` + `Security\PreparedSql` + `Security\Sanitizer::identifier()`.
- **Least privilege:** Dedicated `nivas_marketplace` DB user with CRUD on that database only, no access to `nivas` WP tables; coordinated backups covering both databases.
- **Cache control:** Private/REST responses set `Cache-Control: no-store`; Hostinger page cache must bypass `/wp-json/nivas/v1/*`.

### 12.1 HMAC phone hash strategy and rotation-safe uniqueness (inquiries and reports)

**[Approved]** `UNIQUE (listing_id, buyer_phone_hash)` and `UNIQUE (listing_id, reporter_phone_hash)` enforce one inquiry / one report per property per same phone number, while `reporter_phone` remains Admin-only. The following key management and concurrency coordination are **[Proposed safeguard]** unless labelled otherwise:

- **Dedicated secret (`NIVAS_PHONE_HASH_SECRET`, proposed config name):** generate a high-entropy HMAC-SHA256 secret (≥32 random bytes) used **solely** for phone hashing in `nivas_marketplace`. It must be **separate from WordPress `AUTH_SALT`** (and all other WP salts and `RateLimiter` transient key material); never derive it from `AUTH_SALT`.
- **Storage outside source control:** provide the secret via server-side `wp-config.php` (outside the Git repository) or a host environment variable / secrets manager; never commit it, expose it in Admin health pages, REST responses, logs, or error messages. Dedicated least-privilege DB user remains scoped to `nivas_marketplace` (§12).
- **Consistent normalisation and HMAC output format [Proposed safeguard]:** one shared, deterministic normalisation + hashing routine applies to both `nivas_buyer_inquiry.buyer_phone` and `nivas_buyer_report.reporter_phone` **before storing the canonical raw value and before hashing**: trim, strip separators/spaces/parentheses, add leading `+`, enforce E.164 with country code (+91 **[Assumption]**, §15 item 9), then compute **`hash_hmac('sha256', $normalizedPhone, $secret)`** (PHP default `$binary = false`), or equivalently `bin2hex(hash_hmac('sha256', $normalizedPhone, $secret, true))`. **Do not** pass `$binary = true` without `bin2hex()`: raw binary output is 32 bytes, not the required 64 characters. Output is **exactly 64 lowercase hexadecimal characters**, stored in `CHAR(64) CHARACTER SET ascii COLLATE ascii_bin` columns. Inquiry insertion, report insertion, deduplication lookups, dual-key rotation checks, and rotation backfill must all call this **same implementation** with the same canonical input; broker phone normalisation (§7.2) uses the identical canonicalisation routine so formatting differences cannot create duplicate inquiries or reports.
- **Key versioning:** `buyer_phone_hash_version` and `reporter_phone_hash_version` (`TINYINT UNSIGNED NOT NULL DEFAULT 1`) record which secret version produced each row's hash; the active key set (`current_version` plus `previous_version` during overlap) lives in server configuration, never in the database.

#### Why hash-only UNIQUE constraints are insufficient during rotation **[Conflict / Risk]**

With only `UNIQUE (listing_id, buyer_phone_hash)` / `UNIQUE (listing_id, reporter_phone_hash)`, two concurrent writes of the **same canonical phone** on the same listing can each pass a dual-key `SELECT` pre-check and then insert **different hash values** (one computed with `previous_version`, one with `current_version`). Both rows satisfy the hash unique index, so a duplicate inquiry or report is created. The same bypass occurs when a rotation backfill rehashes an existing row to the new key while a concurrent submission uses the old key. An application-level pre-check alone cannot close this race across concurrent PHP workers.

#### Required rotation-safe uniqueness anchor **[Proposed safeguard — owner approved]**

Add key-independent canonical unique constraints **on the existing six tables** (no new table):

- `UNIQUE KEY uq_inquiry_listing_phone (listing_id, buyer_phone)`
- `UNIQUE KEY uq_report_listing_phone (listing_id, reporter_phone)`

These store the already-required canonical E.164 phone value in a unique index that is **completely independent of the HMAC key version**. InnoDB therefore rejects any concurrent mixed-version duplicate with MySQL 1062, regardless of pre-check timing or backfill interleaving, while both approved hash unique constraints remain in place for privacy-preserving lookup. Index entries are never returned by any query, serializer, or `nivas_admin_review_queue_v`; `reporter_phone` stays Admin-only (§12.2); raw phone values remain protected by capability-gated access and `Cache-Control: no-store`.

**Alternative if owner later reverses approval of raw-phone unique indexes [Proposed schema change requiring owner approval — not added]:** a dedicated 7th table `nivas_phone_uniqueness_token` with `UNIQUE (listing_id, token_hash)` where `token_hash` is a deterministic, **key-independent** digest of the canonical phone (or HMAC under a separate non-rotating uniqueness secret). Because the canonical unique anchors above are **owner approved**, this alternative is **NOT included** in the six-table proposal; it would be needed only if the owner later withdraws approval of `uq_inquiry_listing_phone` / `uq_report_listing_phone`. Without either the canonical anchors or this approved token table, rotation-safe concurrent duplicate prevention cannot be guaranteed by the schema.

#### Concurrent-write coordination and rotation procedure **[Proposed safeguard]**

1. **Atomic key-set deployment:** deploy the new secret as `current_version` while retaining `previous_version` for the overlap window; all PHP workers read the same key set from server configuration so no write uses an unknown version. New inserts store the `current_version` hash and canonical raw phone.
2. **Dual-key + canonical pre-check:** before inserting an inquiry or report, compute the normalized phone's hashes under **both** current and previous secrets and check `listing_id` against `IN (current_hash, previous_hash)` on the respective hash unique column; also check the canonical phone. Reject duplicates found under either key or the canonical value.
3. **Concurrency-safe insert:** perform the insert on the dedicated Nivas connection in a short transaction and catch **MySQL 1062 / SQLSTATE 23000** from *either* the hash unique index or the canonical unique index, returning a generic duplicate-submission error (no phone/PII in response or logs). Optionally serialize same-listing submissions with a short MySQL `GET_LOCK('nivas_phone_<listing_id>')` (≤64 characters; host persistent-connection behaviour **[Hosting verification]**), but the canonical unique constraint is the final authority even without an advisory lock.
4. **Bounded, idempotent backfill:** take a verified backup first; rehash existing rows in batches ≤500 ordered by the `*_phone_hash_version` index, locking selected PKs with `SELECT ... FOR UPDATE` before updating `hash` + `version` atomically under the new secret. Re-hashing an already-migrated row is deterministic and safe to retry; checkpoint progress in a non-sensitive plugin option (never a report deletion audit table).
5. **Completion and recovery:** rotate only after zero rows remain on `previous_version`, then retire the previous secret after the agreed rollback/backup window. On any collision, batch failure, or missed key deployment: **abort rotation**, keep the previous secret active, keep both canonical and hash unique constraints intact, and retry idempotently. A failed rotation **never silently weakens uniqueness** and never alters `submitted_at`, `decided_at`, `delete_after`, or report retention records, and produces no report-specific deletion records. Loss of the previous secret before backfill completes makes old hashes unusable for deduplication recovery — a hosting/operations risk (§16.2 item 10).
6. **Broker phone independence [Approved / Proposed safeguard]:** broker login identity uniqueness is anchored to key-independent `UNIQUE KEY uq_broker_phone (phone)` (§7.2); rotating this secret cannot create duplicate broker phone identities.

### 12.2 Admin-only reporter information

**[Approved]** Only Admin can view `reporter_phone`; broker and seller roles must never access it. **[Proposed safeguard]** enforce this at four layers: (1) role-scoped repository methods for broker/seller that have no `reporter_phone` in their select lists (explicit column allowlists, never `SELECT *`); (2) strict DTO/serializer allowlists per role so an accidental wide row cannot leak `reporter_phone` or `reporter_phone_hash`; (3) mandatory `permission_callback` and capability checks on `/wp-json/nivas/v1/` report routes; (4) automated role-based tests asserting `reporter_phone` is absent from all broker/seller responses and logs. `nivas_admin_review_queue_v` exposes no PII columns (§3.7).

---

## 13. Query-performance considerations

- Public listing search uses `idx_listing_public (publication_status, moderation_status, expires_at)` plus `idx_listing_city_area` and broker active/verified check via PK lookup on `nivas_broker_profile`; no full table scans for the primary feed.
- Expired label is computed from `expires_at` in the same query — no background status-flip job, no N+1 updates.
- Admin queues filter `status='pending'` using `(status, submitted_at)` indexes on each source table; `nivas_admin_review_queue_v` is a convenience over those indexed tables, not an indexed materialized table.
- Broker inbox uses `idx_inquiry_broker_consent (broker_user_id, consent_revoked_at, created_at DESC)`.
- One-minute report cleanup uses `idx_report_delete_after (delete_after)` to select only `delete_after <= UTC_TIMESTAMP(6)` with `ORDER BY delete_after LIMIT 500` batches and a non-blocking run lock, bounding lock time on shared hosting.
- Pagination mandatory on all list endpoints; avoid `SELECT *` where PII columns can be excluded.
- `JSON` columns are not queried/filtered in SQL in Phase 27 (indexed fields remain scalar columns); if filtering on `details_json` becomes necessary, promote those keys to columns or add generated indexed columns in a later migration.

---

## 14. Scheduled cleanup requirements

**Approved policy (Option A): real server-level cron executing every minute.** `delete_after` is the exact 720-hour UTC eligibility threshold; physical deletion occurs on the next successful cron execution. Under normal scheduling the expected scheduling delay is ≤ approximately one minute, but OS or hosting delays can increase it. **Do not describe this as guaranteed exact-time deletion.**

- WP-Cron is traffic-triggered: with no visitors, delayed requests, or Hostinger page caching, deletion can be late by hours or days. **Do not rely exclusively on traffic-triggered WP-Cron.** Once real cron is configured, disable duplicate WP-Cron invocation of the same cleanup (or keep it only as a non-authoritative fallback behind the same non-blocking run lock).
- Required schedule: a **real server-level cron job every 1 minute** invoking a dedicated WP-loaded cleanup entry point that executes the §10 batched deletion using the dedicated Nivas `wpdb` connection only. The exact Hostinger cron command and entry-point wiring are **not invented in this design report**; they must be defined and verified at deployment time.
- **Hostinger support and actual configuration require deployment-time verification [Hosting verification]:** confirm whether the hosting plan supports real server cron jobs at one-minute intervals (hPanel cron frequency limits, minimum interval, PHP binary/version, WordPress bootstrap path, execution timeout, any host scheduler throttling, and PHP process/connection behaviour for locks). Do not assume one-minute support without verification. If the host cannot run one-minute real cron, escalate before launch rather than silently substituting WP-Cron.
- Cleanup invariants: **only** `delete_after <= UTC_TIMESTAMP(6)` is eligible; idempotent, bounded (batches of ≤500), UTC-only, concurrency-safe, no deletion audit table or report-specific deletion record.

### 14.1 Lock, transaction, and race safety **[Proposed safeguard]**

- **Non-blocking run lock with TTL:** acquire a single-flight lock via atomic WordPress transient/option creation (`add_transient`-style atomic insert) storing `owner_id` (random per-run token), `acquired_at` (UTC), and `expires_at` (UTC). Suggested TTL **55 seconds** (< 60-second cron interval; tunable at implementation). A second invocation that sees a live lock exits cleanly without processing; the next minute's run retries. Lock state holds **no PII**.
- **Owner-safe release and stale-lock recovery:** release only when the stored `owner_id` matches the running process (compare-and-release; never delete another run's lock). If `expires_at` is in the past, the lock is stale: a new run takes over with a fresh `owner_id` and increments an aggregate stale-lock-recovery counter. Protect the compare-and-release critical section with a short MySQL `GET_LOCK()` on the dedicated Nivas connection (MySQL 5.7-compatible, ≤64-character name) or an atomic option update; verify host persistent-connection behaviour **[Hosting verification]**.
- **Behaviour after process crash:** on PHP/host crash or timeout, the lock is not explicitly released, but its TTL expires automatically so the next cron run recovers without manual intervention. Any in-flight InnoDB transaction is rolled back by MySQL; no partially deleted or half-updated report rows persist.
- **Bounded batch deletion and row locking (MySQL 5.7.24-compatible):** each batch executes on the dedicated Nivas connection with `SET time_zone = '+00:00'` and a short `START TRANSACTION`:
  1. Select up to 500 eligible primary keys using `idx_report_delete_after`: `SELECT id FROM nivas_buyer_report WHERE delete_after <= UTC_TIMESTAMP(6) ORDER BY delete_after LIMIT 500 FOR UPDATE` (or select PKs first, then lock/delete by PK in small chunks with `READ COMMITTED` to reduce gap locking).
  2. Re-check the eligibility predicate on the locked rows and delete by primary key (`DELETE FROM nivas_buyer_report WHERE id IN (...) AND delete_after <= UTC_TIMESTAMP(6)`).
  3. `COMMIT`; loop until a batch affects zero rows or a bounded per-run time budget is reached (remaining rows are handled by the next minute's run).
  - `FOR UPDATE SKIP LOCKED` is **not** used because it requires MySQL 8.0.1+; instead use a short `innodb_lock_wait_timeout` so a blocked batch aborts cleanly and retries on the next tick.
- **Race with Admin decision:** Admin approval/rejection uses `SELECT ... FOR UPDATE` on the same report row before updating decision fields and `delete_after` atomically (§3.6, §10, §11). If cleanup holds the row lock first, it deletes only an already-eligible row and the Admin's subsequent decision sees no row (safe not-found/no-op). If Admin decides first and commits, `delete_after` becomes `decided_at + 720 HOUR` (future), so cleanup's re-check fails and the row is **not** deleted; a decision on an already-eligible row is rejected (§10). Neither order can produce a deleted-but-decided or decided-with-stale-`delete_after` state.
- **Idempotent execution:** deleting locked rows by PK with the `delete_after <= UTC_TIMESTAMP(6)` re-check makes repeated or overlapping invocations safe; interrupted runs simply leave remaining eligible rows for the next successful execution, with no audit record written.

### 14.2 Monitoring and privacy **[Proposed safeguard]**

- Aggregate operational health metadata is stored in a plugin option / generic operational log (**not** a marketplace table and **not** a deletion audit):
  - `last_success_at` (UTC `DATETIME(6)`), `last_failure_at`, `last_failure_status` (generic error code/class only);
  - `last_duration_ms` and `max_duration_ms` (execution duration);
  - `last_rows_deleted_count` and `total_rows_deleted_count` (aggregate counts only, never tied to individual reports);
  - `consecutive_failure_count`, `skipped_due_to_lock_count`, `stale_lock_recovery_count`.
- **Missed/stale cron detection:** compare `UTC now - last_success_at` against an agreed stale threshold (e.g., >180 seconds for a 60-second cadence; tunable). Flag stale execution, consecutive failures, or unexpected lock persistence in the Admin health area / `Admin\Notices` with an operational alert.
- **Privacy boundary:** alerts and logs must never expose report IDs, phone numbers, descriptions, categories tied to an individual, or any other report-specific PII. No report-specific deletion audit table or retained deletion record is created.
- **Operational verification:** on staging and after Hostinger deployment, test with synthetic rows whose `delete_after` is in the past that (a) one-minute cron actually fires at the host, (b) only eligible rows are removed in ≤500-row bounded batches, (c) concurrent/overlapping runs and crash/TTL recovery behave safely, (d) Admin decision vs cleanup races follow §14.1, (e) duration, counts, stale-detection, and alert metrics update with zero PII, (f) no audit table or deletion record remains, and (g) the dedicated Nivas connection is used while `nivas` / global `$wpdb` are untouched.

---

## 15. Unresolved business decisions

| # | Decision required | Why it matters | Status |
|---|---|---|---|
| 1 | Deployment-time verification of Hostinger one-minute real server cron support, actual cron command/configuration, and operational failure monitoring | Option A (1-minute real cron) is approved, but Hostinger support and actual configuration are unverified; OS/hosting delays can exceed the expected ≤~1 minute scheduling delay | **[Deferred — deployment verification]** |
| 2 | Subscription entitlement source & inactive-subscription renewal fee | Renewal is free when subscription active; inactive price undecided — no column/table/price proposed | **[Deferred]** |
| 3 | Whether unverified brokers may publish / be visible | Deactivation/reactivation listing visibility is **[Approved]** (§7); only unverified broker gating remains unresolved and affects public query predicates and inquiry gating | **[Assumption]** |
| 4 | Broker profile email vs WordPress `user_email` conflict policy and rollback after partial sync | §7.1 proposes two-phase best-effort idempotent sync; choice between rejecting email approval vs profile-only divergence on duplicate WP email, and rollback of approved profile email after partial failure, remain undecided | **[Deferred]** |
| 5 | Renewal extension base (`expires_at` vs renewal action `UTC_TIMESTAMP`), renewal while expired, max renewals, stacking, and whether per-renewal history is needed | Affects renewal calculation, `expires_at` invariants, and whether a history table is required (§8.1) | **[Deferred]** |
| 6 | Inquiry retention period, post-revocation PII erasure/anonymisation, and re-consent/re-submission after revocation | No retention or hard-delete rule approved for `nivas_buyer_inquiry`; unique key still blocks a second row for the same phone on the same listing (§9.1) | **[Deferred]** |
| 7 | Listing removal policy (withdraw vs hard delete) and cascade effects on inquiries/reports/revisions | `ON DELETE RESTRICT` on `nivas_buyer_report.listing_id` **[Approved / Proposed safeguard]** prevents hard deletion while reports remain within the approved 720-hour eligibility period; `nivas_buyer_inquiry.listing_id` and `nivas_listing_revision.listing_id` also use `RESTRICT` **[Proposed safeguard]**; listing hard-deletion policy itself is undecided and no new retention period is invented (§3.4, §3.5, §3.6, §5) | **[Deferred]** |
| 8 | Property field vocabulary (property types, sale/rent purpose, price mandatory?, approximate map cell format/precision) | Needed before listing validation and indexes are finalised | **[Assumption]** |
| 9 | Phone normalisation/country code (+91 E.164 assumption) and uniqueness scope for reports/inquiries | Affects canonical normalisation, HMAC determinism, and deduplication (§12.1) | **[Assumption]** |
| 10 | Admin reviewer role/capability for each review type | Phase 26 capabilities are foundation-only | **[Deferred]** |
| 11 | Consent revocation channel & authentication for guest buyers | Needed to bind revocation request to a specific inquiry | **[Deferred]** |
| 12 | Sensitive-change and revision history retention | No purge rule specified (only reports have approved 720-hour retention eligibility); revisions use `ON DELETE RESTRICT` to avoid silent purge until decided (§3.4) | **[Deferred]** |

**Resolved (removed from unresolved list):** Globally unique approved broker phone for email/phone login is **[Approved]** with `uq_broker_phone (phone)` and pre-approval uniqueness checking (§7.2). Rotation-safe canonical uniqueness anchors `uq_inquiry_listing_phone` / `uq_report_listing_phone` are included as **[Proposed safeguard — owner approved]** (§12.1); the alternative token table is not added.

---

## 16. Assumptions and risks

### 16.1 Decision and safeguard classification
- **[Approved]:** All requirements in Step 2 A–H and Step 4 constraints (isolation, no auth table, no invented prices/quotas/tax/refund rules, no triggers/migrations now, no report deletion audit); Option A retention execution policy (one-minute real server cron, `delete_after` as authoritative UTC `DATETIME(6)` threshold, atomic decision/`delete_after` update, eligible-only batched concurrency-safe cleanup on the dedicated Nivas connection, no deletion audit); broker deactivation/reactivation visibility (automatic hiding of all published listings, automatic restoration of previously approved listings to their prior eligible state, expired listings remain expired, no new Admin approval required); broker login supports registered email or phone, with **globally unique approved broker phone** (`uq_broker_phone`) and Admin approval for sensitive phone/email changes; Admin-only `reporter_phone`; immediate broker contact masking on consent revocation.
- **[Proposed safeguard]:** Dedicated rotatable HMAC secret with key versioning, dual-key deduplication, and key-independent canonical uniqueness anchors `uq_inquiry_listing_phone` / `uq_report_listing_phone` (**owner approved**; §12.1); pre-approval phone uniqueness and conflict handling (§7.2); explicit role-scoped query/serializer allowlists for `reporter_phone` (§12.2); two-phase best-effort idempotent email synchronisation with detectable failures, conflict checks, and aggregate retry state (§7.1); lock TTL/stale recovery/owner-safe release and `FOR UPDATE` bounded batch deletion (§14.1); aggregate non-PII cleanup health metrics (§14.2); current-state renewal counters with atomic update (§8.1); `ON DELETE RESTRICT` on all listing-related child FKs (§3.4, §3.5, §3.6, §5).
- **[Assumption]:** Concrete column types/lengths, enum labels, E.164 phone normalisation, `approx_map_cell` coarse granularity, `details_json`/`revision_payload` JSON usage, generated-column uniqueness technique, `ON DELETE` rules, `verified` gating of listings, `ascii_bin` HMAC hash columns, redacted-stub vs no-row broker view after revocation.
- **[Deferred]:** §15 items 1–12 (deferred decisions, assumptions, and deployment verification; no renewal formula, fee, inquiry retention period, email-conflict/rollback policy, or ownership-transfer/assignment rule silently decided).
- **[Hosting verification]:** Hostinger one-minute real server cron, MySQL version/generated columns/JSON, PHP binary/timeout/lock behaviour, UTC configuration, backups (§14, §15 item 1, §17 step 1).

### 16.2 Conflicts and risks (implementation risks)
1. **720-hour eligibility threshold vs physical deletion timing [Risk]:** `delete_after` is the exact eligibility threshold, but physical deletion occurs on the next successful one-minute cron execution. Expected scheduling delay is ≤~1 minute under normal scheduling; OS/hosting delays can increase it. This is not guaranteed exact-time deletion. Hostinger one-minute real cron support and actual configuration remain to be verified at deployment (§14, §15 item 1).
2. **WP-Cron unreliability [Risk]:** Must not be the sole mechanism for report deletion (§14).
3. **Frontend demo data conflicts [Conflict / Risk]:** `src/data/adminLeads.ts` contains an `"Unassigned"` broker and lead-reassignment concepts, and `src/data/revenueAnalytics.ts` contains illustrative commission metrics. These are demo-only and **must not** seed `nivas_marketplace` or drive schema design; approved rules state inquiries route exclusively to the listing broker with no reassignment.
4. **Broker email divergence [Risk]:** WP `user_email` (auth) vs `nivas_broker_profile.email` (approved contact) can drift after partial sync or duplicate-email conflicts; no cross-DB transaction is available (§7.1, §15 item 4).
5. **MySQL 5.7 `CHECK`, generated columns, and locking [Compatibility Risk]:** `CHECK` is ignored before 8.0.16 → application validation is mandatory; `FOR UPDATE SKIP LOCKED` requires 8.0.1+ → 5.7-compatible `FOR UPDATE` + short lock wait is required (§14.1); generated columns require 5.7+ (confirmed locally; confirm Hostinger version).
6. **Timezone drift [Risk]:** `CURRENT_TIMESTAMP` depends on MySQL session `time_zone`; explicit UTC writes + `SET time_zone = '+00:00'` on the dedicated connection are required.
7. **Cross-DB referential integrity [Risk]:** Logical FKs to `wp_users.ID` require application cleanup when WP users are deleted, without touching WP core tables.
8. **PII leakage in caches/logs [Risk]:** Broker and seller REST responses must explicitly exclude `reporter_phone`; private responses need `no-store`; cleanup monitoring must remain aggregate-only (§12.2, §14.2).
9. **No subscription/payment schema [Scope Risk]:** Renewal-free check has no data source until subscription entitlement is approved; an application-level provider contract must be defined later without inventing plans or prices.
10. **HMAC secret loss or rotation failure [Risk]:** Loss of the dedicated secret or previous key before backfill completes breaks deduplication across old hashes; hash-only unique constraints cannot prevent concurrent mixed-version duplicates without the canonical uniqueness anchors (§12.1).
11. **Cross-domain email sync partial failure [Risk]:** Approved profile email may diverge from WP auth email until retry/reconciliation; failure is detectable and retry is idempotent, login remains protected, and conflict/rollback resolution is **[Deferred]** (§7.1, §15 item 4).
12. **Canonical phone unique-index implementation [Conflict / Risk]:** `uq_inquiry_listing_phone` / `uq_report_listing_phone` are **[Proposed safeguard — owner approved]**; if implementation omits them without owner-approved replacement by the alternative token table, rotation-safe concurrent duplicate prevention is lost (§12.1). Canonical raw phone values appear in unique index entries (never returned by queries, serializers, or the Admin view), so capability-gated access remains mandatory (§12.2).

### 16.3 MySQL 5.7.24 and design verification checklist

| Area | Verification |
|---|---|
| Generated-column unique constraints | `GENERATED ALWAYS AS (IF(status='pending', <id>, NULL)) VIRTUAL` + `UNIQUE KEY` supported in 5.7.24; deterministic `IF()`, matching column types, `NULL` permitted for multiple non-pending rows. **Phase 30.2 deviation:** original STORED was MySQL 5.7.24-incompatible with FK on same referenced column; VIRTUAL validated on 5.7.24 (uniqueness/FK/cascade preserved). Confirm on Hostinger **[Hosting verification]** |
| JSON snapshot validation | MySQL 5.7.8+ `JSON` validates syntax only (no enforced `CHECK`); PHP must validate allowed keys, sizes, and exclusion of lifecycle columns (`published_at`, `expires_at`, `broker_user_id`, statuses) for `details_json` and `revision_payload`; no SQL filtering on JSON in Phase 27 |
| UTC handling | All `DATETIME(6)` values supplied explicitly in UTC by PHP; `SET time_zone = '+00:00'` on the dedicated connection; no `CURRENT_TIMESTAMP` defaults; `UTC_TIMESTAMP(6)` used for eligibility/expiry comparisons |
| Foreign-key constraints | InnoDB on all tables; real intra-DB FKs with declared `ON DELETE`/`ON UPDATE`; `ON DELETE RESTRICT` on `nivas_buyer_report.listing_id` (720-hour retention eligibility), `nivas_buyer_inquiry.listing_id`, and `nivas_listing_revision.listing_id`; `ON DELETE CASCADE` only on `nivas_broker_profile_change_request.broker_user_id`; no cross-DB FKs to `nivas.wp_users`; `wp_users.ID` type verified `bigint(20) unsigned` |
| Index coverage | `uq_broker_phone (phone)`, `uq_profile_change_one_pending` / `uq_listing_one_pending` (generated `pending_key`), `UNIQUE (listing_id, buyer_phone_hash)`, `UNIQUE (listing_id, reporter_phone_hash)`, canonical anchors `uq_inquiry_listing_phone` / `uq_report_listing_phone` **[Proposed safeguard — owner approved]**, `idx_report_delete_after`, `idx_listing_public`, `idx_inquiry_broker_consent`, `idx_*_phone_hash_version`, `idx_broker_email_sync` |
| HMAC output format | `hash_hmac('sha256', $normalizedPhone, $secret)` (or `bin2hex(hash_hmac(..., true))`) → exactly 64 lowercase hex chars in `CHAR(64) ascii_bin`; no raw binary output; one shared implementation for inquiries, reports, and rotation backfill (§12.1) |
| MySQL 5.7 DDL migration recovery | `CREATE TABLE` / `ALTER TABLE` cause implicit commits → no transactional DDL; idempotent, recoverable migrations with pre-retry schema-state checks, post-validation-only version/history updates, documented partial-DDL recovery, and never drop/overwrite `nivas` WP tables (§1.2) **[Conflict / Risk]** |
| Broker deactivation/reactivation | Status-based automatic hiding/restoration, no `expires_at` or `published_at` mutation, expired listings remain expired, no new Admin approval **[Approved]** |
| Admin-only reporter information | `reporter_phone` restricted to Admin; role-scoped queries/serializers, no `SELECT *`, no PII in view/logs **[Approved / Proposed safeguard]** |
| Report deletion timing | 720-hour `delete_after` exact eligibility threshold; deletion on next successful one-minute cron with expected ≤~1 minute normal delay; OS/hosting delays possible; **not guaranteed exact-time deletion** |
| WordPress user references | Logical `wp_users.ID` references validated via WP APIs; `nivas` tables and global `$wpdb` untouched; no cross-DB transaction assumed |

---

## 17. Recommended implementation order for the next phase

Only after owner review/approval of this report and confirmation of unresolved decisions:

1. **Confirm decisions & hosting prerequisites:** §15 items 1–5; owner-approved rotation-safe canonical uniqueness anchors `uq_inquiry_listing_phone` / `uq_report_listing_phone` are included (§12.1); Hostinger MySQL version (≥5.7.8 for JSON/generated columns, ≥8.0.16 for enforced CHECK), one-minute real server cron support and actual configuration (do not assume support or invent a cron command), PHP binary/timeout/lock behaviour, UTC/timezone configuration, backup coverage for `nivas_marketplace` and `nivas`, and provisioning of the dedicated HMAC secret outside source control (§12.1).
2. **Foundation hardening (no business tables yet):** set `SET time_zone = '+00:00'` on `DedicatedWpdb`; define 720-hour constants (`NIVAS_LISTING_ACTIVE_HOURS`, `NIVAS_REPORT_RETENTION_HOURS`) in plugin config; add PHP 8.2-compatible UTC timestamp helper, shared canonical phone normalisation + versioned HMAC helper returning **exactly 64 lowercase hex chars** (`hash_hmac('sha256', $normalizedPhone, $secret)`, never raw binary without `bin2hex()`), lock helper, and aggregate (non-PII) cleanup health metadata storage.
3. **Migration `0.1.0`:** create `nivas_broker_profile` (including `uq_broker_phone` and operational `wp_email_sync_*` columns) and `nivas_broker_profile_change_request` with FKs, generated `pending_key`, unique indexes, and application validation; apply idempotent/recoverable DDL rules (step 11).
4. **Migration `0.2.0`:** create `nivas_listing` and `nivas_listing_revision` with FKs (`nivas_listing_revision.listing_id ON DELETE RESTRICT`), generated `pending_key`, public/expiry indexes, and JSON validation; apply step 11.
5. **Migration `0.3.0`:** create `nivas_buyer_inquiry` with versioned 64-hex HMAC unique constraint, owner-approved canonical uniqueness anchor `uq_inquiry_listing_phone` (§12.1), `ON DELETE RESTRICT` on `listing_id`, and consent columns; wire `RateLimiter` throttling and role-scoped contact masking; apply step 11.
6. **Migration `0.4.0`:** create `nivas_buyer_report` with mandatory category enum, versioned 64-hex HMAC unique constraint, owner-approved canonical uniqueness anchor `uq_report_listing_phone` (§12.1), `ON DELETE RESTRICT` on `listing_id` (protects 720-hour retention eligibility), and `delete_after` index; create `nivas_admin_review_queue_v` view (no PII columns); apply step 11.
7. **Repositories & workflows:** implement transactional approval/rejection services for all 4 review types (including pre-approval broker phone uniqueness and 1062 conflict handling, §7.2), broker deactivation visibility filter, two-phase idempotent email synchronisation with detectable failures/retry (§7.1), renewal service (formula deferred; subscription entitlement check deferred), consent revocation masking, and Admin-only `reporter_phone` repository methods.
8. **REST controllers:** register routes under `/wp-json/nivas/v1/` with mandatory `permission_callback`, `X-WP-Nonce` verification, capability checks, `Cache-Control: no-store`, and role-specific DTO/serializer allowlists (Admin-only `reporter_phone`).
9. **Scheduled cleanup (Option A):** configure a real server-level cron job at one-minute cadence for eligibility-only (`delete_after <= UTC_TIMESTAMP(6)`) ≤500-row batched `FOR UPDATE` deletion on the dedicated Nivas connection, with 55s TTL owner-safe lock, stale-lock recovery, Admin-decision race handling, idempotency, aggregate non-PII failure monitoring, and no deletion audit record; verify Hostinger support/command at deployment.
10. **Verification on staging:** PHP 8.2 lint, migration up/down dry-run, MySQL 5.7.24 generated-column/FK/index checks, FK/unique-constraint tests (globally unique approved broker phone and concurrent approval conflicts, one inquiry per listing+phone, one report per listing+phone, one pending revision/change per entity, `ON DELETE RESTRICT` blocking listing hard-delete while reports remain within 720-hour eligibility), HMAC 64-lowercase-hex output format assertion across inquiry/report/backfill + rotation simulation (concurrent mixed-version writes, dual-key dedup, bounded backfill, failed-rotation recovery, no report retention change), email sync conflict/partial-failure/detectability/idempotent-retry tests, expired-label/inquiry-block and broker deactivation/reactivation visibility tests, 720-hour `delete_after` eligibility + one-minute cron cleanup simulation (atomic decision update, concurrent runs, crash/stale-lock recovery, metrics/privacy), role-based PII leakage tests, and confirmation that `wp_users` / global `$wpdb` are untouched.
11. **MySQL 5.7 DDL migration recovery requirements (§1.2):** do **not** assume transactional DDL — `CREATE TABLE`/`ALTER TABLE` cause implicit commits so `START TRANSACTION`/`ROLLBACK` cannot fully roll back schema changes. Implement idempotent migrations that inspect existing tables, indexes, and schema state before retrying; update `nivas_marketplace_db_version` / `nivas_marketplace_migrations` only after successful post-migration validation; document manual/automated recovery for partially applied DDL (including verified backup restore); never drop or overwrite existing WordPress tables in `nivas` or touch global `$wpdb`. This is a requirement for the next implementation phase only — do not modify `includes/Database/Migrations.php` now.

---

## 18. Validation cross-check

| Requirement | Covered by |
|---|---|
| A. Broker identity via WP auth (registered email or phone), globally unique approved broker phone (`uq_broker_phone`), no duplicate passwords, profile fields, verification, approved deactivation/reactivation listing visibility, no public phone exposure | §3.1, §6, §7, §7.2, §8 |
| B. Sensitive fields (phone, email, agency name, office address), admin approval, old values effective while pending, history hidden from broker, two-phase email sync strategy with detectable failures and idempotent retry | §3.1, §3.2, §7, §7.1 |
| C. Property info, type, city/locality, approximate map, broker ownership, status/publication, admin approval, expiration/renewal, no exact address/coordinates | §3.3, §3.4, §8, §8.1 |
| D. Edit review, approved info stays public, rejected edits do not replace, revision data | §3.4, §8, §11 |
| E. Guest inquiry, name+phone, one per property per phone, different phones allowed, explicit consent default unchecked, policy version/text/timestamp, exclusive broker routing, no reassignment, revocation blocks contact, IP rate limiting without storing unnecessary PII, undecided retention/erasure | §3.5, §9, §9.1, §12 |
| F. Report categories mandatory, description optional, `UNIQUE (listing_id, reporter_phone_hash)`, status + admin decision, admin-only `reporter_phone`, 720-hour pending/post-decision `delete_after` eligibility, `ON DELETE RESTRICT` on `listing_id` protecting reports from listing hard-delete, atomic decision update, Option A one-minute real-cron batched concurrency-safe cleanup on dedicated connection, no deletion audit | §3.6, §5, §10, §12.1, §12.2, §14 |
| G. 30-day active, Expired label while visible, inquiry disabled, 30-day renewal, original publication unchanged, track renewal/expiration, free with active subscription, undecided fee and calculation not hardcoded | §3.3, §8, §8.1, §15 item 2, §15 item 5 |
| H. Admin review workflows + decision timestamps + status + optional rejection reason | §3.7, §11 |
| Dedicated rotatable HMAC phone-hash secret, 64-lowercase-hex output (`hash_hmac('sha256', $normalizedPhone, $secret)`), one shared implementation for inquiries/reports/backfill, canonical normalisation, key versioning, rotation/backfill, dual-key pre-check plus owner-approved key-independent canonical unique anchors (`uq_inquiry_listing_phone`, `uq_report_listing_phone`) for concurrent-safe deduplication | §2, §3.5, §3.6, §6, §12.1 |
| Cron lock TTL/stale recovery/owner-safe release/crash handling, bounded `FOR UPDATE` deletion, Admin-decision race, idempotency, aggregate non-PII monitoring | §10, §14.1, §14.2 |
| Isolation, no WP core touch, no cross-DB FK/transaction, no auth table, no invented prices/quotas/payments/tax/refunds, no triggers/migrations now, MySQL 5.7.24 compatibility (incl. non-transactional DDL recovery warning), real-cron assessment | §1.2, §2, §5, §7.1, §14, §16, §16.3, §17 step 11 |

**No conflicts left silently resolved:** approved decisions, proposed safeguards, assumptions, deferred business decisions, hosting verifications, and implementation risks are labelled throughout and in §15, §16, §16.3.

---

**End of Phase 27 design report. Awaiting review and approval before any implementation begins.**
