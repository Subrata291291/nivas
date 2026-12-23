# Phase 30.1 — Partial Migration Recovery and MySQL 5.7 Compatibility Investigation Report

## Status
- Phase: 30.1 (investigation/recovery design only)
- Result: **BLOCKED FOR RETRY — partial state confirmed; root cause identified; no retry/drop/history update performed**
- Date: 2026-03-17 (local)
- Environment: Local MAMP / MySQL 5.7.24 / PHP 8.2.14
- Live target DB: `nivas_marketplace` (dedicated). WP DB: `nivas`.

## 1. Actual partial schema inspection

### Live state (read-only, WP-loaded SchemaInspector/Migrations)
- Dedicated DB: `nivas_marketplace`
- Dedicated session timezone: `+00:00`
- Global `$wpdb` DB: `nivas`
- `nivas_marketplace` table count: **1**
- Tables present: `nivas_broker_profile` only (InnoDB, `utf8mb4_unicode_520_ci`)
- Missing table: `nivas_broker_profile_change_request`
- Migration version option: `0.0.0`
- Migration history option: `[]`
- Migration status: `current_version=0.0.0, applied_count=0, registered_count=1, tables_created=1`

### `nivas_broker_profile` verification against approved Phase 27 / 0.1.0 spec
Observed (SchemaInspector): columns/types/nullability/defaults/extra/PK/unique/indexes/engine match expected 0.1.0 definition.
- Columns (16): `broker_user_id` BIGINT UNSIGNED NOT NULL; `phone` VARCHAR(20) NOT NULL; `email` VARCHAR(190) NOT NULL; `agency_name` VARCHAR(190) NOT NULL; `office_address` VARCHAR(500) NOT NULL; `verification_status` ENUM('pending','verified','rejected','suspended') NOT NULL DEFAULT 'pending'; `verified_at` DATETIME(6) NULL; `verified_by_user_id` BIGINT UNSIGNED NULL; `account_status` ENUM('active','deactivated') NOT NULL DEFAULT 'active'; `deactivated_at` DATETIME(6) NULL; `reactivated_at` DATETIME(6) NULL; `wp_email_sync_status` ENUM('not_required','pending','synced','failed','conflict') NOT NULL DEFAULT 'not_required'; `wp_email_sync_attempts` INT UNSIGNED NOT NULL DEFAULT '0'; `wp_email_sync_last_attempt_at` DATETIME(6) NULL; `created_at` DATETIME(6) NOT NULL; `updated_at` DATETIME(6) NOT NULL.
- PK: `(broker_user_id)`.
- Unique: `uq_broker_phone (phone)`.
- Ordinary indexes: `idx_broker_status (account_status, verification_status)`, `idx_broker_email_sync (wp_email_sync_status)`.
- FKs: none. Generated columns: none.
- Engine/collation: InnoDB / utf8mb4_unicode_520_ci.

Differences found: **none in actual schema**. (Earlier Phase 30 report showed an "ordinary indexes mismatch" from SchemaInspector; root cause was index-map key-order-sensitive comparison in verifier, not schema drift. After the verifier fix, spec verification reports no mismatches for the existing table; only the missing second table remains.)

### Backups (pre-existing, verified in Phase 30)
- `C:\Users\ASUS\Desktop\nivas-backups\nivas-20261222-162943.sql` (1,039,115 bytes)
- `C:\Users\ASUS\Desktop\nivas-backups\nivas_marketplace-20261222-162943.sql` (1,494 bytes)

## 2. Exact MySQL failure and reproduction

### Original failure (Phase 30, live migration attempt)
- DDL statement 1: `CREATE TABLE nivas_broker_profile` — succeeded (implicitly committed by MySQL 5.7).
- DDL statement 2: `CREATE TABLE nivas_broker_profile_change_request` — failed.
- MySQL error: **`Cannot add foreign key constraint`** (errno 1215 / FK incorrectly formed class).
- Runner did not update version/history.

### Isolated reproduction (temp DB only; created and dropped; no nivas/nivas_marketplace touched)
MySQL 5.7.24 / same server.

| Case | Result |
|---|---|
| A. Original combined CREATE TABLE (STORED generated `pending_key` + unique on it + FK on `broker_user_id`) | **FAIL**: `Cannot add foreign key constraint` |
| B. CREATE TABLE without FK (same generated+unique) then ALTER TABLE ADD FK | CREATE OK, ALTER ADD FK **FAIL**: `Cannot add foreign key constraint` |
| C. CREATE TABLE with FK, no generated column; then ADD STORED generated column | CREATE OK, ADD COLUMN **FAIL**: `Error on rename ... errno: 150 - Foreign key constraint is incorrectly formed` |
| D. CREATE TABLE without FK, with generated+unique; then ADD FK | CREATE OK, ADD FK **FAIL** |
| E. VIRTUAL generated column + unique + FK (same expression) | **OK** |
| F. STORED generated column + FK, no unique index | **FAIL** |
| G. STORED generated + no unique then add unique | CREATE **FAIL** (STORED+FK already fails) |
| H. Same as B (confirmed) | ADD FK **FAIL** |
| J. VIRTUAL generated + FK, no unique | **OK** |

Functional check on VIRTUAL alternative (temp DB): first pending insert OK; second pending same broker blocked by unique (`Duplicate entry '1' for key 'uq_profile_change_one_pending'`); approved same broker OK; pending different broker OK; invalid FK broker_user_id blocked; ON DELETE CASCADE removed child row. All functional constraints preserved except storage mode.

## 3. Tested DDL alternatives

Tested (all isolated temp DB):
- Combined CREATE (original): fails.
- Separate ALTER TABLE ADD FK after create: fails.
- Add generated column after table with FK: fails.
- VIRTUAL generated column (instead of STORED) with same expression + unique + FK + CASCADE/CASCADE: passes and preserves functional behavior.
- Plain column (no generated) + unique + FK: would pass (FK alone passes; not fully re-tested because it removes generated guarantee).

No alternative was applied to live DB. No approved constraint was removed.

## 4. Compatibility verdict

**The approved 0.1.0 DDL shape is NOT compatible with local MySQL 5.7.24 as written.**

Exact limitation: on MySQL 5.7.24/InnoDB, a STORED generated column that references `broker_user_id` cannot coexist with a foreign key on `broker_user_id` in the same table (fails on CREATE and fails on ALTER in either direction). The unique index on the generated column is not the sole cause (failure also occurs without unique index).

This means at least one approved schema property must be changed by owner decision before retry:
- keep STORED generated column but lose real FK (NOT approved) — **not acceptable without owner approval**.
- keep FK + unique + cascade but change `pending_key` from STORED generated to VIRTUAL generated (same expression/uniqueness/cascade behavior) — **requires owner approval (Phase 27 currently specifies STORED)**.
- keep FK + unique + cascade but make `pending_key` a plain nullable column maintained by application logic — **requires owner approval (loses DB-generated guarantee)**.
- upgrade MySQL to 8.0.x (where supported) and revalidate — environment/hosting decision.

No silent workaround applied.

## 5. SchemaInspector correction

Fixed (code): `SchemaInspector::verify_against_spec()` index comparison is now order-independent for index-map keys while preserving index names, uniqueness/type (unique vs ordinary map), and exact column order within each index.
- Added `SchemaInspector::index_maps_match()` (sorts keys for comparison; compares column arrays by value/order).
- Applied to both unique and ordinary index maps.

Regression tests added:
- `tests/schema-inspection.php`: "Index map key-order independence" (reordered ordinary map passes; reordered unique passes; real column-order difference still fails; wrong index name still fails). Schema-inspection total now 78 assertions passed.
- `tests/phase-30-1-recovery.php`: includes index-order fixture regression.

## 6. Recovery design (no destructive recovery implemented/executed)

### Current partial state
- `nivas_broker_profile` exists and matches 0.1.0 spec.
- `nivas_broker_profile_change_request` missing.
- Version/history not updated.

### Required recovery rules
1. **Do not auto-drop** `nivas_broker_profile`. Do not truncate/overwrite data.
2. **Do not blindly rerun** full migration.
3. **Blocker first:** owner approves MySQL 5.7-compatible DDL/schema decision for the second table (see §4). Update Phase 27/spec/migration code/tests only by explicit owner-approved change.
4. **Pre-resume verification:** re-inspect live schema; confirm only `nivas_broker_profile` exists and exactly matches approved (possibly revised) spec; confirm version `0.0.0`/history empty; confirm no unexpected `nivas_` tables.
5. **Resume strategy (after approval):** apply only the missing second-table DDL (and any required approved adjustment) via explicit migration path; do not recreate first table. Prefer a dedicated recovery/repair step that is idempotent and guarded, or a controlled manual SQL step documented in runbook, then run SchemaInspector full verification.
6. **History/version:** update only after full spec verification passes for both tables and no unexpected tables exist.
7. **If first table is not valid:** stop; restore from backup or owner-approved manual reconciliation. No destructive auto-fix.
8. **Migrations::run() protection:** currently blocks on partial/inconsistent state (confirmed). This block must remain until an explicit, reviewed recovery path exists.

### Recommended owner decision path
- Decide VIRTUAL vs STORED vs plain-column approach (VIRTUAL is the minimal functional deviation; STORED+FK is not achievable on MySQL 5.7.24).
- If schema is changed, update Phase 27/28.2 spec, fixture, migration DDL, tests, and recovery runbook before retry.
- Then perform controlled recovery: either create missing second table only after approved DDL is validated on temp MySQL 5.7.24, or restore marketplace DB to empty baseline from backup and rerun full 0.1.0 after fix (owner choice; both require explicit approval).

## 7. Test results

Safe tests run (no wp-integration):
- PHP lint (plugin PHP files): **LINTED=35 FAILED=0** (includes new test file)
- `tests/run.php`: **135 passed, 0 failed**
- `tests/schema-inspection.php`: **78 passed, 0 failed** (includes new index-order regression)
- `tests/migration-0.1.0.php`: **68 passed, 0 failed**
- `tests/phase-30-1-recovery.php`: **21 passed, 0 failed** (partial-state blocking, index-order, real MySQL 5.7 temp-DB DDL matrix; temp DB created/dropped)

Not run:
- `tests/wp-integration.php` — intentionally not run (current live DB is in partial state; suite assumptions are unsafe/noisy for this state).

## 8. Live database state

Unchanged from after Phase 30 failure:
- `nivas_marketplace`: 1 table (`nivas_broker_profile`), no unexpected tables.
- `nivas_broker_profile_change_request`: missing.
- Migration version: `0.0.0`.
- Migration history: `[]`.
- Dedicated TZ: `+00:00`.
- Global `$wpdb`: `nivas`.
- No retry, no drop, no alter, no history/version update.

## 9. Remaining owner decisions

1. **Approve schema compatibility change** for `pending_key`: VIRTUAL generated (recommended minimal functional deviation) vs plain app-managed nullable column vs other approved design. STORED+FK is not MySQL 5.7.24-compatible in this shape.
2. **Approve recovery method** for partial local state: (A) keep valid `nivas_broker_profile` and create only missing second table after approved fix; or (B) restore empty `nivas_marketplace` baseline from backup and rerun fixed 0.1.0 cleanly.
3. **Approve corresponding spec updates** (Phase 27/28.2 expected schema, fixture, migration DDL, tests, runbook) before any retry.
4. After approval/fix, rerun Phase 30-style local execution with full verification.

## Stop point
Investigation/recovery design complete. No migration retry. No drop/alter/truncate. No version/history update. Await owner review.