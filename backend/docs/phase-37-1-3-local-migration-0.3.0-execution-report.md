# Phase 37.1.3 — Local Migration 0.3.0 Execution Report

**Status:** COMPLETE (authorized local MAMP execution).  
**Date:** 2026-12-22 (local)  
**Scope:** Local MAMP only. No Hostinger/remote.

## 1. Owner authorization confirmation
Owner explicitly authorized local-only execution of Migration 0.3.0: fresh DB backups, execution-time preflight, UTC session verification, Migration 0.3.0 execution, post-migration schema verification, migration history verification. No Hostinger/remote authorization.

## 2. Environment / database identity
- Project: `C:\Users\ASUS\Desktop\nivas`
- Plugin: `C:\Users\ASUS\Desktop\nivas\backend\wordpress\wp-content\plugins\nivas-marketplace\`
- WordPress: `C:\MAMP\htdocs\nivas` (WP 7.2, local bootstrap used for verification)
- WordPress DB (global): `nivas`
- Marketplace DB (dedicated): `nivas_marketplace`
- MySQL: **5.7.24**
- PHP CLI: `C:\MAMP\bin\php\php8.2.14\php.exe`
- Backup dir: `C:\Users\ASUS\Desktop\nivas-backups\`

## 3. Git status before and after
Before (captured) and after (unchanged):
```
 M backend/wordpress/wp-content/plugins/nivas-marketplace/includes/Config/Capabilities.php
 M backend/wordpress/wp-content/plugins/nivas-marketplace/includes/Database/DedicatedWpdb.php
 M backend/wordpress/wp-content/plugins/nivas-marketplace/includes/Database/Migrations.php
 M backend/wordpress/wp-content/plugins/nivas-marketplace/includes/Installer.php
?? backend/docs/
?? backend/wordpress/wp-content/plugins/nivas-marketplace/includes/Database/Migration_0_1_0.php
?? backend/wordpress/wp-content/plugins/nivas-marketplace/includes/Database/Migration_0_2_0.php
?? backend/wordpress/wp-content/plugins/nivas-marketplace/includes/Database/Migration_0_3_0.php
?? backend/wordpress/wp-content/plugins/nivas-marketplace/includes/Database/SchemaInspector.php
?? backend/wordpress/wp-content/plugins/nivas-marketplace/includes/Security/PhoneHashKeys.php
?? backend/wordpress/wp-content/plugins/nivas-marketplace/includes/Security/PhoneHasher.php
?? backend/wordpress/wp-content/plugins/nivas-marketplace/includes/Utils/
?? backend/wordpress/wp-content/plugins/nivas-marketplace/tests/
```
No commit/push/reset/clean/stash. No existing work overwritten/deleted.

## 4. Fresh backups (created before execution)
Local MAMP `mysqldump` (`--single-transaction --quick --routines --triggers --databases ...`). No existing backup overwritten.

| File | Size (bytes) | Exit code | Validation |
|---|---:|---:|---|
| `nivas-20261222-192056.sql` | 1,037,574 | 0 | Exists, non-zero, contains `Dump completed`, contains correct DB reference |
| `nivas_marketplace-20261222-192056.sql` | 9,479 | 0 | Exists, non-zero, contains `Dump completed`, contains correct DB reference |

(DB password not exposed.)

## 5. Execution-time preflight (passed)
- DB identity: MySQL 5.7.24; WP DB `nivas`; marketplace DB `nivas_marketplace`; dedicated marketplace connection ready to `nivas_marketplace` (real DedicatedWpdb via WP bootstrap); global `$wpdb` dbname `nivas`.
- Migration state (WP options): version `0.2.0`, history `["0.1.0","0.2.0"]`.
- Schema: 0.2.0 cumulative spec verification **OK** (`checked_tables=4`, no missing/unexpected/mismatches). 4 existing tables present only: `nivas_broker_profile`, `nivas_broker_profile_change_request`, `nivas_listing`, `nivas_listing_revision`. No unexpected tables, no drift.
- 0.3.0 objects absent (clean pending): no `nivas_broker_email_verification` table; no `email_verified_at`/`terms_accepted_at`/`terms_version`; no `uq_broker_email`.
- Row counts before migration: `broker_profile=0`, `broker_profile_change_request=0`, `listing=0`, `listing_revision=0`.

## 6. UTC session verification
On actual dedicated marketplace connection (real `DedicatedWpdb`): `SELECT @@session.time_zone` = **`+00:00`**. (Raw MySQL server default is SYSTEM/+05:30, but dedicated connection UTC was verified.)

## 7. Duplicate email check (read-only)
Query (same normalization as Migration 0.3.0):
`SELECT LOWER(TRIM(email)) AS normalized_email, COUNT(*) AS duplicate_count FROM nivas_marketplace.nivas_broker_profile GROUP BY LOWER(TRIM(email)) HAVING COUNT(*) > 1`
Result: **0 rows**.

## 8. Migration runner execution
- Method: existing runner, normal registered path: `Migrations::run(true)` (WP-bootstrapped). No manual `Migration_0_3_0::apply()`, no manual CREATE/ALTER.
- Result:
  - `status`: `ok`
  - `current_version`: `0.3.0`
  - `applied`: `["0.3.0"]`
  - `migration_count`: `3`
  - `error`: `null`

## 9. Migration version/history after execution
- `nivas_marketplace_db_version` = `0.3.0`
- `nivas_marketplace_migrations` = `["0.1.0","0.2.0","0.3.0"]`
- Dry-run verification (`Migrations::run(false)`) after execution: `status=ok`, `current_version=0.3.0`, `applied=[]`, `error=null` (no pending migration). `run(true)` was **not** executed a second time.

## 10. Full schema verification (post-migration)
`SchemaInspector::verify_against_spec(Migration_0_3_0::expected_schema())`:
- `ok=true`
- `checked_tables=5`
- `missing_tables=[]`
- `unexpected_tables=[]`
- `mismatches=[]`

Tables present (all InnoDB, `utf8mb4_unicode_520_ci`): `nivas_broker_email_verification`, `nivas_broker_profile`, `nivas_broker_profile_change_request`, `nivas_listing`, `nivas_listing_revision`.

### New table `nivas_broker_email_verification` (verified)
- Columns: `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT; `broker_user_id` BIGINT UNSIGNED NOT NULL; `email` VARCHAR(190) NOT NULL; `token_hash` CHAR(64) NOT NULL; `expires_at` DATETIME(6) NOT NULL; `used_at` DATETIME(6) NULL; `invalidated_at` DATETIME(6) NULL; `created_at` DATETIME(6) NOT NULL.
- PK: `PRIMARY (id)`.
- Unique: `uq_email_verification_token_hash (token_hash)`.
- Indexes: `idx_email_verification_broker_created (broker_user_id, created_at)`, `idx_email_verification_expires (expires_at)`.
- FK: `fk_nbev_broker_user_id (broker_user_id) -> nivas_broker_profile(broker_user_id)` ON DELETE CASCADE ON UPDATE CASCADE.

### Updated `nivas_broker_profile` (verified)
- Added: `email_verified_at` DATETIME(6) NULL; `terms_accepted_at` DATETIME(6) NULL; `terms_version` VARCHAR(64) NULL.
- Added unique index: `uq_broker_email (email)`.
- Existing broker_profile columns/indexes/FKs preserved (cumulative 0.3.0 spec OK).

## 11. Existing table preservation / row counts
All four original tables remain intact; 0.3.0 spec includes them and verifies OK. No business data inserted/updated/deleted by migration.

| Table | Row count (post-migration) |
|---|---:|
| `nivas_broker_profile` | 0 |
| `nivas_broker_profile_change_request` | 0 |
| `nivas_listing` | 0 |
| `nivas_listing_revision` | 0 |
| `nivas_broker_email_verification` | 0 (new, empty) |

## 12. Regression test results (isolated tests)
- `tests/run.php` — **136 passed, 0 failed** (EXIT=0)
- `tests/schema-inspection.php` — **78 passed, 0 failed** (EXIT=0)
- `tests/migration-0.1.0.php` — **70 passed, 0 failed** (EXIT=0)
- `tests/migration-0.2.0.php` — **79 passed, 0 failed** (EXIT=0)
- `tests/migration-0.3.0.php` — **40 passed, 0 failed** (EXIT=0)
- `tests/phase-30-1-recovery.php` — **21 passed, 0 failed** (EXIT=0)
- `tests/phase-30-2-recovery.php` — **37 passed, 0 failed** (EXIT=0)
- `tests/phase-32-recovery.php` — **21 passed, 0 failed** (EXIT=0)
- `tests/phase-35-cascade.php` — **25 passed, 0 failed** (EXIT=0)
- `tests/phase-37-1-recovery.php` — **34 passed, 0 failed** (EXIT=0)

## 13. Warnings / remaining risks
- 0.3.0 is now applied locally; do not rerun `run(true)`. `run(false)` confirms no pending migration.
- Live business data was empty (row counts 0); duplicate-email preflight passed. Future registrations must enforce normalized/lowercased email consistently; DB `uq_broker_email` + `utf8mb4_unicode_520_ci` enforces case-insensitive uniqueness.
- 0.3.0 schema is in place but Phase 37 broker-management endpoints/runtime are not implemented yet (by scope).
- MySQL server default timezone is SYSTEM/+05:30; plugin dedicated connection uses UTC (`+00:00`) as verified.

## 14. Explicit confirmations
- **No Hostinger access. No remote DB connection.**
- **No WordPress core/frontend/wp-config changes.**
- No git commit/push/reset/clean/stash.
- No destructive repair/drop/truncate/rename/recreate.
- No unrelated data modified.
- Migration executed only via existing `Migrations::run(true)` on local MAMP after fresh backups and preflight pass.