# Phase 32 — Migration 0.2.0 Implementation & Isolated Testing Report

**Status:** Implementation + isolated testing complete. **No live 0.2.0 execution. No live DDL.**  
**Date:** 2026-12-22 (local)  
**Environment:** Local MAMP / MySQL 5.7.24 / PHP 8.2.14  
**Migration:** `0.2.0` (implemented, not executed on live DB)  
**Current live DB:** remains `0.1.0` (verified read-only)

## 1. Implementation summary

Implemented Migration 0.2.0 (listing schema) as code + isolated tests only:

- Added `Migration_0_2_0` class with explicit DDL for `nivas_listing` and `nivas_listing_revision`.
- Registered 0.2.0 in `Migrations` (after 0.1.0). Registration does not execute DDL.
- Added cumulative expected schema fixture `expected-schema-0.2.0.php` (includes 0.1.0 + 0.2.0 tables).
- Extended `Migrations` for cumulative schema state/verification and narrow 0.2.0 recovery (State B), while preserving 0.1.0 recovery (partial-state) behavior.
- Added isolated migration tests and isolated recovery tests.
- Updated Phase 31 planning doc with owner-approved technical decisions.

## 2. Exact files created / modified

### Created
- `backend/wordpress/wp-content/plugins/nivas-marketplace/includes/Database/Migration_0_2_0.php`
- `backend/wordpress/wp-content/plugins/nivas-marketplace/tests/fixtures/expected-schema-0.2.0.php`
- `backend/wordpress/wp-content/plugins/nivas-marketplace/tests/migration-0.2.0.php`
- `backend/wordpress/wp-content/plugins/nivas-marketplace/tests/phase-32-recovery.php`
- `backend/docs/phase-32-migration-0.2.0-implementation-report.md`

### Modified
- `backend/wordpress/wp-content/plugins/nivas-marketplace/includes/Database/Migrations.php`
- `backend/docs/phase-31-migration-0.2.0-listing-schema-plan.md` (added approved technical decisions section)
- `backend/wordpress/wp-content/plugins/nivas-marketplace/tests/run.php` (updated registry-count assertions to reflect cumulative registered migrations)
- `backend/wordpress/wp-content/plugins/nivas-marketplace/tests/migration-0.1.0.php` (updated registration assertions to preserve 0.1.0 meaning in cumulative registry)
- `backend/wordpress/wp-content/plugins/nivas-marketplace/tests/phase-30-2-recovery.php` (updated to remain valid under cumulative registry; preserved 0.1.0 recovery intent)

### Not modified (safety)
- No live DB changes. No `wp-config.php`. No WordPress core. No frontend. No Hostinger.
- No 0.1.0 DDL/schema definitions changed.

## 3. Migration class / registry changes

### `Migration_0_2_0`
- Version: `0.2.0`
- Tables (order): `nivas_listing`, `nivas_listing_revision`
- DDL: explicit `CREATE TABLE IF NOT EXISTS` in dependency order.
- Exposes `tables()`, `indexes()`, `table_statements()`, `statements()`, `expected_schema()`, `apply()`, `apply_missing()`.
- `apply_missing()` only creates allowed missing 0.2.0 tables (narrow recovery).

### `Migrations`
- Registry now includes 0.1.0 then 0.2.0.
- `expected_tables()` / `expected_indexes()` are cumulative.
- `verify_migration_spec()` supports 0.2.0 (cumulative fixture).
- Added `tables_for_version()` and `verify_expected_for_versions()` (post-verification checks for applied versions, preventing false failure when later migrations are pending).
- `run()` keeps explicit opt-in guard, no activation DDL, preflight checks, post-verification-before-history.
- Clean "next migration pending" state (State A) is treated as normal pending (not partial failure), so 0.2.0 can apply after 0.1.0 without false blocking.
- `recovery_plan()` / `run_recovery()` support:
  - 0.1.0 partial state (broker_profile exists, change_request missing) — preserved.
  - 0.2.0 State B (0.1.0 verified/applied, listing exists and valid, revision missing) — eligible.
- Blocked: schema drift, unexpected tables, inconsistent history/version, State C/D/E/F conditions, invalid existing tables. No DDL on blocked states.

## 4. Complete table schema summary (0.2.0)

### `nivas_listing` (22 columns)
- `id` BIGINT UNSIGNED PK AUTO_INCREMENT
- `broker_user_id` BIGINT UNSIGNED NOT NULL FK -> `nivas_broker_profile.broker_user_id` ON DELETE RESTRICT ON UPDATE CASCADE
- `title` VARCHAR(190) NOT NULL
- `description` TEXT NOT NULL
- `property_type` VARCHAR(60) NOT NULL
- `city` VARCHAR(100) NOT NULL
- `area_locality` VARCHAR(150) NOT NULL
- `approx_map_cell` VARCHAR(32) NOT NULL
- `price_minor_units` BIGINT UNSIGNED NULL DEFAULT NULL
- `currency_code` CHAR(3) NOT NULL DEFAULT 'INR'
- `details_json` JSON NULL DEFAULT NULL
- `moderation_status` ENUM('pending','approved','rejected') NOT NULL DEFAULT 'pending'
- `moderation_decided_at` DATETIME(6) NULL
- `moderation_decided_by_user_id` BIGINT UNSIGNED NULL (logical WP user ref)
- `moderation_rejection_reason` VARCHAR(500) NULL
- `publication_status` ENUM('unpublished','published','withdrawn') NOT NULL DEFAULT 'unpublished'
- `published_at` DATETIME(6) NULL
- `expires_at` DATETIME(6) NULL
- `renewal_count` INT UNSIGNED NOT NULL DEFAULT 0
- `last_renewed_at` DATETIME(6) NULL
- `created_at` DATETIME(6) NOT NULL
- `updated_at` DATETIME(6) NOT NULL
- Indexes: `idx_listing_broker` (broker_user_id), `idx_listing_public` (publication_status, moderation_status, expires_at), `idx_listing_city_area` (city, area_locality), `idx_listing_property_type` (property_type), `idx_listing_published_at` (published_at)
- Engine InnoDB, charset utf8mb4, collation utf8mb4_unicode_520_ci

### `nivas_listing_revision` (11 columns)
- `id` BIGINT UNSIGNED PK AUTO_INCREMENT
- `listing_id` BIGINT UNSIGNED NOT NULL FK -> `nivas_listing.id` ON DELETE RESTRICT ON UPDATE CASCADE
- `submitted_by_user_id` BIGINT UNSIGNED NOT NULL (logical WP user ref)
- `revision_payload` JSON NOT NULL
- `revision_notes` VARCHAR(500) NULL
- `status` ENUM('pending','approved','rejected') NOT NULL DEFAULT 'pending'
- `submitted_at` DATETIME(6) NOT NULL
- `decided_at` DATETIME(6) NULL
- `decided_by_user_id` BIGINT UNSIGNED NULL (logical WP user ref)
- `rejection_reason` VARCHAR(500) NULL
- `pending_key` BIGINT UNSIGNED GENERATED ALWAYS AS (IF(`status` = 'pending', `listing_id`, NULL)) VIRTUAL NULL
- Unique: `uq_listing_one_pending` (pending_key)
- Indexes: `idx_revision_listing` (listing_id, submitted_at), `idx_revision_status_submitted` (status, submitted_at)
- Engine InnoDB, charset utf8mb4, collation utf8mb4_unicode_520_ci

## 5. Approved technical decisions implemented

1. **Decision A (pending_key):** `BIGINT UNSIGNED` VIRTUAL generated column; expression `IF(status = 'pending', listing_id, NULL)` preserved; unique `uq_listing_one_pending` preserved.
2. **Decision B (index):** `idx_revision_listing (listing_id, submitted_at)` ascending only; no `DESC` in DDL (MySQL 5.7.24 InnoDB limitation). Newest-first ordering is a query concern (`ORDER BY submitted_at DESC`).
3. **0.2.0 safety/architecture:** explicit-only execution, no activation DDL, dedicated DB only, no global `$wpdb` DDL, no cross-DB FKs, no destructive rollback/recreate.

## 6. SchemaInspector changes

No SchemaInspector validation weakening. Existing Phase 28.4 hardening preserved (type normalization, generated expression/storage verification, FK grouping/ordinal handling, optional FK-name validation only when specified, index-map key-order independence with name/uniqueness/column-order checks).

Integration was handled by fixture/migration/Migrations updates; no SchemaInspector code change required.

## 7. Recovery eligibility rules (0.2.0)

### State A — eligible (normal explicit migration path)
- 0.1.0 applied/verified (`version=0.1.0`, `history=["0.1.0"]`).
- No 0.2.0 tables exist yet.
- No unexpected tables, no drift, no missing indexes on applied tables.
- Explicit `run(true)` applies 0.2.0 only after preflight; version/history updated only after full post-verification.

### State B — eligible (narrow recovery)
- 0.1.0 applied/verified.
- `nivas_listing` exists and verifies exactly against 0.2.0 listing spec.
- `nivas_listing_revision` missing.
- No unexpected tables, no drift, no missing indexes on existing applied/present tables.
- Version/history consistent (`0.1.0` / `["0.1.0"]`).
- Only `nivas_listing_revision` created.

### Blocked
- State C: both 0.2.0 tables exist but history missing/inconsistent (no auto-reconcile).
- State D: schema drift in existing listing/revision/0.1.0 tables.
- State E: unexpected marketplace tables.
- State F: inconsistent version/history vs physical schema.
- Any invalid existing table / missing indexes / unexpected state.

No drop/truncate/alter/recreate/auto-cleanup. No history update on failure.

## 8. Test counts and failures

| Suite | Result |
|---|---:|
| PHP lint (`php -l`, plugin PHP files excluding vendor) | 40 files, 0 failures |
| `tests/run.php` | 136 passed, 0 failed |
| `tests/schema-inspection.php` | 78 passed, 0 failed |
| `tests/migration-0.1.0.php` | 70 passed, 0 failed |
| `tests/phase-30-1-recovery.php` | 21 passed, 0 failed |
| `tests/phase-30-2-recovery.php` | 36 passed, 0 failed |
| `tests/migration-0.2.0.php` | 78 passed, 0 failed |
| `tests/phase-32-recovery.php` | 21 passed, 0 failed |

**Total assertions passed (listed suites): 440, failures: 0.**

## 9. MySQL 5.7.24 isolated DDL results

`tests/migration-0.2.0.php` case 9 (isolated temp DB only, name `nivas_tmp_phase32_*`, created/dropped during test; not `nivas`, not `nivas_marketplace`):

- MySQL `5.7.24` confirmed.
- 0.1.0 tables created in temp DB: OK.
- `nivas_listing` created: OK.
- `nivas_listing_revision` created (VIRTUAL BIGINT pending_key): OK.
- First pending revision insert: OK.
- Second pending revision for same listing: blocked (unique pending_key).
- Non-pending revision for same listing: OK.
- Delete listing with existing revision: blocked by FK RESTRICT.
- Delete broker profile with existing listing: blocked by FK RESTRICT.

## 10. Regression / safety confirmations

- 0.1.0 schema/DDL/migration definition unchanged.
- 0.1.0 regression suites pass.
- `run(false)` remains non-executing.
- Activation path not used for DDL (test confirms no DDL during activation).

## 11. Live database verification (read-only, post-implementation)

- Global `$wpdb`: `nivas`
- Dedicated DB: `nivas_marketplace`
- TZ: `+00:00`
- Tables (2): `nivas_broker_profile`, `nivas_broker_profile_change_request`
- Version: `"0.1.0"`
- History: `["0.1.0"]`

**Confirmation:** no migration was executed against `nivas_marketplace`. No live DDL executed. No existing live marketplace tables modified.

## 12. Git status

```
 M backend/wordpress/wp-content/plugins/nivas-marketplace/includes/Database/DedicatedWpdb.php
 M backend/wordpress/wp-content/plugins/nivas-marketplace/includes/Database/Migrations.php
 M backend/wordpress/wp-content/plugins/nivas-marketplace/includes/Installer.php
?? backend/docs/
?? backend/wordpress/wp-content/plugins/nivas-marketplace/includes/Database/Migration_0_1_0.php
?? backend/wordpress/wp-content/plugins/nivas-marketplace/includes/Database/Migration_0_2_0.php
?? backend/wordpress/wp-content/plugins/nivas-marketplace/includes/Database/SchemaInspector.php
?? backend/wordpress/wp-content/plugins/nivas-marketplace/includes/Security/PhoneHashKeys.php
?? backend/wordpress/wp-content/plugins/nivas-marketplace/includes/Security/PhoneHasher.php
?? backend/wordpress/wp-content/plugins/nivas-marketplace/includes/Utils/
?? backend/wordpress/wp-content/plugins/nivas-marketplace/tests/
```

No commit/push. No stash/reset/clean.

## 13. Known limitations / remaining blockers

- Migration 0.2.0 is **not executed** on live `nivas_marketplace` (owner review/approval required).
- `wp-integration.php` is stale for migrated-state assertions and was not run (it does not request migration DDL, but would false-fail on old expectations).
- Cumulative migration execution is now supported by code path, but only 0.1.0 is live-applied. A live 0.2.0 run will require the same backup/preflight/explicit-run/post-verify discipline.
- Business rules deferred by Phase 27 remain deferred (property type vocabulary, approx map-cell format, price nullability/currency finalization, details_json keys, renewal extension base/limits, listing hard-delete/retention policy, revision retention, unverified-broker publish/visibility, reviewer capability).
- JSON content validation and revision/listing lifecycle invariants are application-layer responsibilities (not DB constraints beyond types/FKs/unique pending key).
