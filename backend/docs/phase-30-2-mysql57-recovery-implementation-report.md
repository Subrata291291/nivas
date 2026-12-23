# Phase 30.2 — MySQL 5.7.24 Compatibility Fix & Safe Partial Migration Recovery (Implementation Report)

**Status:** Implementation + isolated testing complete. **No live recovery executed. No live DDL executed.**  
**Date:** 2026-12-22 (local)  
**Environment:** Local MAMP / MySQL 5.7.24 / PHP 8.2.14 (`C:\MAMP\bin\php\php8.2.14\php.exe`)  
**Migration:** `0.1.0` (`nivas_broker_profile` + `nivas_broker_profile_change_request`)

## 1. Owner-approved schema deviation (recorded)

**Deviation (owner-approved):** `nivas_broker_profile_change_request.pending_key` changed from **STORED** generated column to **VIRTUAL** generated column.

- **Expression unchanged:** `IF(status = 'pending', broker_user_id, NULL)`
- **Unique index unchanged:** `uq_profile_change_one_pending (pending_key)`
- **Foreign key unchanged:** `fk_nbpcr_broker_user_id` on `broker_user_id` → `nivas_broker_profile.broker_user_id` (`ON DELETE CASCADE`, `ON UPDATE CASCADE`)
- **Business behavior unchanged:** one pending profile-change request per broker remains enforced; non-pending rows resolve to `NULL` and do not conflict; deletes/updates cascade as approved.

**Why:** Real MySQL 5.7.24 DDL testing (Phase 30 / 30.1) proved the original STORED definition is incompatible with the FK on the same referenced column (`broker_user_id`) on MySQL 5.7.24: `Cannot add foreign key constraint` (errno 1215 / SQLSTATE HY000). The failure reproduced for both a combined CREATE TABLE and split CREATE + ALTER TABLE ADD CONSTRAINT. VIRTUAL + unique + FK + CASCADE was validated on MySQL 5.7.24 and preserves the required behavior.

**Documentation updated:** `backend/docs/phase-27-database-schema-design.md` (section 3.2 table, generated-column checklist/rationale updated to VIRTUAL; Phase 30.2 deviation note added) and `backend/docs/phase-28-migration-0.1.0-expected-schema.md` (pending_key definition/generation/explanation updated).

## 2. Files modified / created

### Modified (Phase 30.2 code/docs/tests)
- `backend/wordpress/wp-content/plugins/nivas-marketplace/includes/Database/Migration_0_1_0.php`
- `backend/wordpress/wp-content/plugins/nivas-marketplace/includes/Database/Migrations.php`
- `backend/wordpress/wp-content/plugins/nivas-marketplace/tests/fixtures/expected-schema-0.1.0.php`
- `backend/wordpress/wp-content/plugins/nivas-marketplace/tests/migration-0.1.0.php`
- `backend/wordpress/wp-content/plugins/nivas-marketplace/tests/schema-inspection.php`
- `backend/wordpress/wp-content/plugins/nivas-marketplace/tests/phase-30-1-recovery.php` (made fixture builder storage-aware for VIRTUAL spec; updated partial-state blocking case to an ineligible drift case so recovery-eligible case is covered by Phase 30.2 tests)
- `backend/docs/phase-27-database-schema-design.md`
- `backend/docs/phase-28-migration-0.1.0-expected-schema.md`

### Created (Phase 30.2)
- `backend/wordpress/wp-content/plugins/nivas-marketplace/tests/phase-30-2-recovery.php` (isolated recovery tests)
- `backend/docs/phase-30-2-mysql57-recovery-implementation-report.md` (this report)

### Not modified (safety)
- No WordPress core files, no `wp-config.php`, no frontend files, no WP DB tables.
- No live migration execution.

## 3. Updated table definitions (0.1.0)

### `nivas_broker_profile` (unchanged business schema)
- PK `broker_user_id` (BIGINT UNSIGNED)
- Unique `uq_broker_phone (phone)`
- Indexes `idx_broker_status (account_status, verification_status)`, `idx_broker_email_sync (wp_email_sync_status)`
- Approved columns/types/defaults/enums as before; InnoDB; `utf8mb4` / `utf8mb4_unicode_520_ci`.

### `nivas_broker_profile_change_request` (Phase 30.2 VIRTUAL deviation)
- PK `id` AUTO_INCREMENT
- FK `fk_nbpcr_broker_user_id` (`broker_user_id`) → `nivas_broker_profile`(`broker_user_id`) `ON DELETE CASCADE ON UPDATE CASCADE`
- Unique `uq_profile_change_one_pending (pending_key)`
- Indexes `idx_profile_change_broker_status (broker_user_id, status)`, `idx_profile_change_status_submitted (status, submitted_at)`
- `pending_key` = `BIGINT UNSIGNED GENERATED ALWAYS AS (IF(status = 'pending', broker_user_id, NULL)) VIRTUAL` (NULLable as generated)
- Approved columns/types/defaults/enums otherwise unchanged; InnoDB; `utf8mb4` / `utf8mb4_unicode_520_ci`.

**Implementation note (correctness):** `Migration_0_1_0::indexes()` no longer lists the FK constraint name as a required *index name*. Real MySQL 5.7.24 uses the existing composite index `idx_profile_change_broker_status (broker_user_id, status)` to satisfy the FK and does not create a separate index named `fk_nbpcr_broker_user_id` (confirmed on local MySQL 5.7.24). The FK constraint itself remains required and is verified by SchemaInspector FK verification (KEY_COLUMN_USAGE/REFERENTIAL_CONSTRAINTS + rules/order/name when specified) and by the expected schema spec.

## 4. MySQL 5.7.24 compatibility test results (isolated temp DB)

Isolated real-DB test in `tests/phase-30-1-recovery.php` (temporary DB only; creates/drops only its own `nivas_tmp_phase301_*` DB; no `nivas`, no `nivas_marketplace`):

- `create_both_virtual = OK` (both tables created with VIRTUAL pending_key + unique + FK)
- first pending insert: OK
- second pending for same broker (duplicate pending): blocked (errno 1062)
- non-pending row for same broker: OK
- pending row for different broker: OK
- invalid broker FK reference: blocked (errno 1452)
- update referenced broker key (CASCADE): OK
- delete broker profile (CASCADE): OK, child rows removed
- Repro (STORED): `create_stored_with_fk` failed as expected on MySQL 5.7.24 (`errno 1215`); split `ADD CONSTRAINT` also failed (`errno 1215`); STORED+unique without FK created (control)

This confirms the owner-approved VIRTUAL deviation is MySQL 5.7.24-compatible and preserves the required behavior.

## 5. Recovery implementation architecture

### Safe execution path (explicit only)
- `Migrations::run(bool $apply_pending = false)` remains the only runner. It **never** runs during activation/bootstrap.
- Default call / `false` executes no DDL.
- Before any DDL it inspects schema state via `SchemaInspector` (information_schema on dedicated connection only).

### Partial-state detection
- `schema_state()` reports existing/missing/unexpected tables and missing index names for the expected 0.1.0 table set.
- Any unexpected table, missing table, or missing index on an expected table is treated as partial/inconsistent.

### Narrow recovery eligibility (0.1.0 only)
`recovery_plan()` allows automatic recovery **only** when all are true:
- Pending migration set is exactly `['0.1.0']`
- Stored version is `0.0.0` and history is empty (no inconsistent history)
- Expected table set is exactly the 0.1.0 tables
- No unexpected tables exist
- Existing tables are exactly `['nivas_broker_profile']`
- Missing table is exactly `['nivas_broker_profile_change_request']`
- Existing `nivas_broker_profile` has no missing expected indexes
- `SchemaInspector::verify_against_spec()` passes for the **existing first table only** (engine/columns/types/nullability/defaults/PK/unique/ordinary indexes/generated-column rules as applicable/FKs/collation evidence by spec)
- Second table is confirmed absent
- Explicit opt-in (`$apply_pending === true`) is required

If any check fails, recovery is blocked with an explicit error and **no DDL is executed**.

### Recovery DDL path
- `Migration_0_1_0::apply_missing($db, $missing_tables)` executes CREATE TABLE only for allowed missing 0.1.0 tables (currently only `nivas_broker_profile_change_request`).
- It validates table names and only runs statements from the migration's own table statement map.
- It does **not** drop, truncate, alter, or recreate existing tables.

### Post-verification / version-history rule
After DDL:
- Re-inspects schema state.
- Requires `verify_expected()` (no missing/unexpected tables/indexes) AND `verify_migration_spec('0.1.0')` (full SchemaInspector spec verification) to pass.
- Only then writes migration version/history to `0.1.0`.
- On any failure: returns error, does not mark applied, leaves version/history unchanged.

### Safety properties
- No automatic DROP/TRUNCATE/cleanup.
- No blind full rerun.
- No reconciliation when schema exists but history is missing.
- No recovery when existing table drifts, unexpected tables exist, second table exists unexpectedly, or history is inconsistent.
- MySQL 5.7 DDL is non-transactional; no fake transactional wrapper.

## 6. Existing-table preservation evidence

- Recovery plan verifies `nivas_broker_profile` against expected spec before any DDL; drift/missing index/wrong state blocks.
- `apply_missing()` only executes DDL for allowed missing tables; existing `nivas_broker_profile` has no statement executed.
- Isolated test B (valid existing first table + missing second table): recovery executes **exactly 1** CREATE TABLE statement for `nivas_broker_profile_change_request`; asserts no CREATE for `nivas_broker_profile`; post-verification passes; version/history written only after success.
- Isolated tests C/D/E/G/I: drift/missing unique index/unexpected table/post-verification failure paths execute no destructive DDL and do not write version/history.
- Live DB inspection (read-only): only `nivas_broker_profile` exists, row count 0, spec verification OK for existing table, change-request table absent, version `0.0.0`, history `[]`.

## 7. Test results / exact assertion counts

All commands run with `C:\MAMP\bin\php\php8.2.14\php.exe` (no live migration execution).

| Check | Result |
|---|---:|
| PHP lint (`php -l` on plugin PHP files, excluding vendor) | **36 files linted, 0 failed** |
| `tests/run.php` | **135 passed, 0 failed** |
| `tests/schema-inspection.php` | **78 passed, 0 failed** |
| `tests/migration-0.1.0.php` | **68 passed, 0 failed** |
| `tests/phase-30-1-recovery.php` | **21 passed, 0 failed** (includes real MySQL 5.7.24 isolated temp-DB DDL matrix; temp DB created/dropped only) |
| `tests/phase-30-2-recovery.php` | **36 passed, 0 failed** |

**Phase 30.2 test coverage (isolated):** clean full migration (explicit opt-in); existing valid first table + missing second table (eligible recovery, no opt-in => pending_recovery/no DDL, opt-in => creates missing table only + post-verify + history write); existing first table column drift blocks; missing unique index blocks; unexpected extra table blocks; full schema but missing history blocks auto-reconcile; failed post-verification leaves history/version unchanged; VIRTUAL-vs-STORED mismatch detected; no DROP/TRUNCATE/ALTER-DROP in recovery path.

## 8. Live DB state (read-only inspection, unchanged)

Inspected via WP-loaded read-only script (information_schema SELECTs + SchemaInspector/spec verification only; no migration run):

- Global WP DB (`$wpdb->dbname` / `DB_NAME`): `nivas` (unchanged)
- Dedicated marketplace DB: `nivas_marketplace`
- Dedicated session timezone: `+00:00`
- `nivas_marketplace` table count: **1**
- Tables present: `nivas_broker_profile` only (`ENGINE=InnoDB`, `COLLATION=utf8mb4_unicode_520_ci`)
- `nivas_broker_profile_change_request`: **absent**
- `nivas_broker_profile` rows: `0`
- Existing `nivas_broker_profile` spec verification: **OK** (no mismatches against 0.1.0 broker-profile spec)
- Migration version option: `0.0.0`
- Migration history option: `[]`
- No DDL executed during inspection; no migration/recovery executed.

## 9. Migration version / history

- Live stored version: `0.0.0`
- Live stored history: `[]`
- Version/history were **not** updated because full schema is not applied/verified in live DB.

## 10. Git status

```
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

Worktree is dirty/uncommitted (includes prior phase artifacts). No commit/push performed.

## 11. Remaining blockers / owner review required

- **Live recovery not executed (intentional).** The missing `nivas_broker_profile_change_request` table still does not exist in live `nivas_marketplace`.
- Owner review/approval is required before any live recovery run.
- When approved, run only the explicit recovery path (`Migrations::run(true)` with the preconditions satisfied) against the live dedicated DB; do not manually mark migration applied.
- After live recovery, verify both tables exist, spec verification passes, and only then confirm version/history becomes `0.1.0`. Follow `backend/docs/phase-28-migration-recovery-runbook.md` for any partial-failure handling.
- `tests/wp-integration.php` was not run (it is not a safe/read-only isolated test for the current partial live DB state; instructions limited live checks to read-only inspection).
- Real FK constraint remains in DDL/spec and is verified; MySQL 5.7.24 uses the existing `idx_profile_change_broker_status` to support it (no separate FK-named index), which is now reflected in expected index-name checks.
