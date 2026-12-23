# Phase 30 — Local Migration 0.1.0 Execution Report

## Status
- Phase: 30 (Local migration execution)
- Result: **FAILED / PARTIAL DDL DETECTED — STOPPED (no retry, no drop, no manual history mark)**
- Date: 2026-03-17 (local)
- Environment: Local MAMP / MySQL 5.7.24 / PHP 8.2.14
- Target DB: `nivas_marketplace` (dedicated). WordPress DB: `nivas` (global `$wpdb`).

## 1. Backup filenames, sizes and verification results

Backups created before any migration attempt (outside Git repo, timestamped, no overwrite):

| Database | File | Size (bytes) | DB marker | Dump completed | Exists/non-empty |
|---|---|---:|---:|---:|---:|
| `nivas` | `C:\Users\ASUS\Desktop\nivas-backups\nivas-20261222-162943.sql` | 1,039,115 | Yes (`Current Database: \`nivas\`` / DB marker present) | Yes | Yes |
| `nivas_marketplace` | `C:\Users\ASUS\Desktop\nivas-backups\nivas_marketplace-20261222-162943.sql` | 1,494 | Yes (`Current Database: \`nivas_marketplace\`` / DB marker present) | Yes | Yes |

Verification:
- Both files existed and were non-empty.
- Both dumps contained expected DB markers and `Dump completed`.
- MySQL client connection verified with same local credentials (readability/tooling check) without restoring over either live database.
- No restore was performed over `nivas` or `nivas_marketplace`.
- No DB passwords exposed in console output or this report.

## 2. Database identity and MySQL version

Preflight (read-only, WP-loaded):
- MySQL version: `5.7.24`
- SQL mode: `NO_ZERO_IN_DATE,ERROR_FOR_DIVISION_BY_ZERO,NO_AUTO_CREATE_USER,NO_ENGINE_SUBSTITUTION`
- Dedicated connection DB: `nivas_marketplace`
- Dedicated session timezone: `+00:00`
- Global `$wpdb` DB: `nivas`
- Dedicated/global same instance: `false`

## 3. Pre-migration state

- `nivas_marketplace` tables: `[]` (count 0)
- Migration version option (`nivas_marketplace_db_version`): `0.0.0`
- Migration history option (`nivas_marketplace_migrations`): `[]`
- Migration status: `current_version=0.0.0, applied_count=0, registered_count=1, tables_created=0`
- SchemaInspector: connected, zero `nivas_` tables, no columns/indexes/FKs/generated columns
- Spec verification (0.1.0): not OK as expected (missing both tables, no unexpected tables, no mismatches)
- Unexpected marketplace tables/migration history: **none** (preflight gate passed)

## 4. Actual migration execution result

Execution method (explicit only, no bypass):
- Loaded WordPress (`C:/MAMP/htdocs/nivas/wp-load.php`).
- Confirmed dedicated DB=`nivas_marketplace`, global `$wpdb` DB=`nivas`, table count=0, version `0.0.0`, history `[]`.
- Called `Nivas\Marketplace\Database\Migrations::run(true)` (explicit pending-migration opt-in).

Result returned by runner:
- `status`: `error`
- `current_version`: `0.0.0`
- `applied`: `[]`
- `migration_count`: `1`
- `error`: `Migration failed post-migration verification; schema may be partially applied. Inspect schema and follow recovery runbook.`

Actual DDL outcome:
- Statement 1 (`CREATE TABLE nivas_broker_profile`) completed and was implicitly committed by MySQL 5.7.
- Statement 2 (`CREATE TABLE nivas_broker_profile_change_request`) failed. Real MySQL error (confirmed by isolated diagnostic): **`Cannot add foreign key constraint`**.
- Because `Migration_0_1_0::apply()` returns false on DDL failure, migration runner did not mark version/history applied.
- No second migration was executed. No retry was attempted.

## 5. Tables created

Actual `nivas_marketplace` tables after failed execution (count 1):
1. `nivas_broker_profile` — `InnoDB`, `utf8mb4_unicode_520_ci`

Missing (not created):
- `nivas_broker_profile_change_request`

No unexpected tables.

## 6. Exact schema verification results

### Post-failure SchemaInspector / state inspection (read-only)
- Dedicated DB: `nivas_marketplace`, TZ `+00:00`
- Global `$wpdb` DB: `nivas`
- Table count: `1`
- Migration version option: `0.0.0`
- Migration history option: `[]`
- Status: `current_version=0.0.0, applied_count=0, registered_count=1, tables_created=1`

### `nivas_broker_profile` (created table) — observed
- Engine/collation: InnoDB / utf8mb4_unicode_520_ci
- Columns/types/nullability/defaults/extra: match 0.1.0 definition (16 columns; DATETIME(6) columns present; ENUMs match; `wp_email_sync_attempts` INT UNSIGNED default `0`; timestamps NOT NULL no default).
- Primary key: `(broker_user_id)` OK.
- Unique index: `uq_broker_phone (phone)` OK.
- Ordinary indexes: `idx_broker_status (account_status, verification_status)`, `idx_broker_email_sync (wp_email_sync_status)` present.
- No FKs (as expected).
- No generated columns (as expected).

### `nivas_broker_profile_change_request` (missing)
- Table absent.
- Missing indexes reported by state: `PRIMARY`, `uq_profile_change_one_pending`, `idx_profile_change_broker_status`, `idx_profile_change_status_submitted`, `fk_nbpcr_broker_user_id`.

### Spec verification result
- `SchemaInspector::verify_against_spec(Migration_0_1_0 expected spec)` after failure: **NOT OK**.
- Missing tables: `nivas_broker_profile_change_request`
- Unexpected tables: none
- Mismatches reported: `nivas_broker_profile: ordinary indexes mismatch.`
  - Note: observed ordinary indexes are correct but map key order differs from spec (`idx_broker_email_sync` then `idx_broker_status` observed vs `idx_broker_status` then `idx_broker_email_sync` in spec). `SchemaInspector` comparison is currently strict/order-sensitive for index map keys. This is a verification-order sensitivity to review (not a real schema drift in the created table), but it would also block post-migration verification even if DDL succeeded.

## 7. Migration history and version

- Version option remains: `0.0.0`
- History option remains: `[]`
- No migration record was written.
- Re-run/status inspection was not used to execute DDL; only read-only inspection/status checks were performed after failure.

## 8. Regression test results

Run after failure (safe, non-DB-destructive tests only):

- PHP lint: `LINTED=34 FAILED=0`
- `tests/run.php`: `TOTAL: 135 assertions passed, 0 failed`
- `tests/schema-inspection.php`: `SCHEMA INSPECTION TOTAL: 72 assertions passed, 0 failed`
- `tests/migration-0.1.0.php`: `MIGRATION 0.1.0 TOTAL: 68 assertions passed, 0 failed`

Not run:
- `tests/wp-integration.php` — **not run after failure** because migration was not successful and the live marketplace DB is now in a partial state (1 table exists). This test contains assertions expecting the pre-migration 0-table/pending state and would fail against the partial state; it must not be used to drop/recreate tables. Running it now would be noisy and not evidence of success.

## 9. Global `$wpdb` isolation confirmation

- Global `$wpdb` remained connected to `nivas` (confirmed in preflight and post-failure inspection).
- Dedicated connection remained connected to `nivas_marketplace`.
- Dedicated session timezone remained `+00:00`.
- No WordPress core tables modified.
- No FK to `wp_users` created.
- No `wp-config.php` modified.

## 10. Git status

```text
 M backend/wordpress/wp-content/plugins/nivas-marketplace/includes/Database/DedicatedWpdb.php
 M backend/wordpress/wp-content/plugins/nivas-marketplace/includes/Database/Migrations.php
 M backend/wordpress/wp-content/plugins/nivas-marketplace/includes/Installer.php
?? backend/docs/
?? backend/wordpress/wp-content/plugins/nivas-marketplace/includes/Database/Migration_0_1_0.php
?? backend/wordpress/wp-content/plugins/nivas-marketplace/includes/Database/SchemaInspector.php
?? backend/wordpress/wp-content/plugins/nivas-marketplace/includes/Security/PhoneHashKeys.php
?? backend/wordpress/wp-content/plugins/nivas-marketplace/includes/Security/PhoneHasher.php
?? backend/wordpress/wp-content/plugins/nivas-marketplace/includes/Utils/
?? backend/wordpress/wp-content/plugins/nivas-marketplace/tests/
```

No commit/push performed.

## 11. Any warnings or remaining blockers

### Blocking failure (real)
- **Migration 0.1.0 DDL statement 2 failed on local MySQL 5.7.24** with `Cannot add foreign key constraint` when creating `nivas_broker_profile_change_request`.
- Isolated diagnostic (temp DB created and dropped; no nivas/nivas_marketplace data touched) showed:
  - base DDL (FK + generated STORED pending_key + unique on pending_key): **FAIL** (`Cannot add foreign key constraint`)
  - same without FK: **OK**
  - same without generated column (plain nullable column): **OK**
  - same with FK but without generated column: **OK**
- Root-cause candidate: MySQL 5.7.24 incompatibility/constraint interaction for this table shape (FK on `broker_user_id` plus generated STORED `pending_key` derived from `broker_user_id`/`status` plus unique index on generated column). This requires owner-approved schema/DDL adjustment or an equivalent MySQL-5.7-safe pattern before retry.

### Partial schema state (must be handled manually per runbook)
- `nivas_marketplace` currently contains **1 table**: `nivas_broker_profile` (created by implicit DDL commit). This is a partial 0.1.0 state.
- `nivas_broker_profile_change_request` is missing.
- Migration version/history were **not** updated (correct).
- **No retry performed. No tables/indexes dropped. No migration marked applied.**
- Before any retry, follow `backend/docs/phase-28-migration-recovery-runbook.md`: inspect actual schema, decide owner-approved reconciliation (repair/controlled rollback of partial objects in isolated DB only, or restore from backup), then re-run only after root cause is fixed and preflight is clean.

### Secondary issue to fix before retry
- `SchemaInspector::verify_against_spec()` compares ordinary/unique index maps with strict key-order-sensitive equality; observed index map order comes from information_schema ordering (alphabetical by index name). The 0.1.0 spec fixture lists `idx_broker_status` before `idx_broker_email_sync`, but MySQL reports them alphabetically. This produced an "ordinary indexes mismatch" for the existing `nivas_broker_profile` table even though columns/order inside indexes are correct. This can cause false verification failure and must be resolved before retry.

### Operational notes
- Because DB is in partial state, `Migrations::run()` should now block on partial/inconsistent detection (expected protective behavior).
- Backups are available for controlled restore if owner chooses rollback.

## Stop point
Phase 30 execution stopped after partial DDL failure. No retry, no drop, no manual migration-history update. Await owner review for recovery decision and DDL/spec-verifier fix.