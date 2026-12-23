# Phase 29 — Migration 0.1.0 Implementation Report

## Status
- Phase: 29 (Migration 0.1.0 implementation + tests only)
- Result: **PASS (implementation/tests complete; migration NOT executed)**
- Date: 2026-03-17 (local)
- Scope: Code/tests/docs only. No live migration execution. No business tables created.

## 1. Files created and modified

### Created (Phase 29)
- `backend/wordpress/wp-content/plugins/nivas-marketplace/includes/Database/Migration_0_1_0.php` — dedicated Migration 0.1.0 definition (DDL, table/index declarations, expected-schema loader, apply()).
- `backend/wordpress/wp-content/plugins/nivas-marketplace/tests/migration-0.1.0.php` — Phase 29 unit/fixture tests (no live DB DDL).
- `backend/docs/phase-29-migration-0.1.0-implementation-report.md` — this report.

### Modified (Phase 29)
- `backend/wordpress/wp-content/plugins/nivas-marketplace/includes/Database/Migrations.php` — registered 0.1.0, added explicit-execution guard (`run(bool $apply_pending = false)`), pending-migration no-DDL path, schema-present/history-missing guard, 0.1.0 spec verification hook, clean-unmigrated vs partial/inconsistent detection adjustment.
- `backend/wordpress/wp-content/plugins/nivas-marketplace/includes/Installer.php` — removed automatic migration execution on activation; activation now records connection status only.
- `backend/wordpress/wp-content/plugins/nivas-marketplace/tests/run.php` — updated case 9 for 0.1.0 registration + explicit-execution guard semantics.
- `backend/wordpress/wp-content/plugins/nivas-marketplace/tests/wp-integration.php` — made live regression safe for Phase 29 (no migration execution; confirms pending guard, 0 tables, version/history unchanged).

### Pre-existing/uncommitted worktree items (not Phase 29 implementation scope)
- Modified: `backend/wordpress/wp-content/plugins/nivas-marketplace/includes/Database/DedicatedWpdb.php`
- Untracked: `backend/docs/` (contains prior Phase 27/28 docs), `backend/wordpress/wp-content/plugins/nivas-marketplace/includes/Database/SchemaInspector.php`, `backend/wordpress/wp-content/plugins/nivas-marketplace/includes/Security/PhoneHashKeys.php`, `backend/wordpress/wp-content/plugins/nivas-marketplace/includes/Security/PhoneHasher.php`, `backend/wordpress/wp-content/plugins/nivas-marketplace/includes/Utils/`, `backend/wordpress/wp-content/plugins/nivas-marketplace/tests/` (contains prior/new test files)
- These were preserved; no commit/push.

## 2. Migration architecture

- **Migration class:** `Nivas\Marketplace\Database\Migration_0_1_0` (version `0.1.0`).
- **Registry:** `Migrations::registry()` registers `0.1.0 => Migration_0_1_0::apply($db)['ok']`. Registration only; no execution.
- **Explicit execution only:** `Migrations::run(bool $apply_pending = false)`.
  - If pending migrations exist and `$apply_pending` is not `true`, returns `status=pending`, no DDL, no version/history writes.
  - If `$apply_pending` is `true`, runs pending migrations in order.
- **No auto-run:** removed `Migrations::run()` from `Installer::activate()`. No `Migrations::run()` call in `Bootstrap.php` or plugin bootstrap file (covered by tests).
- **Version/history writes:** only after successful post-migration verification (`verify_expected()` + `SchemaInspector::verify_against_spec(Migration_0_1_0::expected_schema())`). No version/history update on registration, no pre-DDL/mid-DDL update.
- **Idempotency/preflight posture:** DDL uses `CREATE TABLE IF NOT EXISTS` for shape, but execution is guarded by schema-state inspection. `IF NOT EXISTS` is not treated as a repair mechanism.
- **Partial/inconsistent state detection:** `detect_partial_failure()` blocks disconnected state, unexpected `nivas_` tables, mixed present/missing expected table sets, and missing required indexes when expected tables are present. Clean unmigrated state (no expected tables present, all expected missing) is not treated as partial failure.
- **Unsafe reconciliation blocked:** if expected schema already fully matches but migration history is missing/inconsistent, run() returns error requiring manual reconciliation (no auto history/version reconciliation).
- **No destructive repair:** no `DROP TABLE`, no overwrite, no WP table mutation. Failed verification/partial state returns error and instructs inspection/recovery runbook.

## 3. Exact table definitions implemented

Source of truth used: `backend/docs/phase-27-database-schema-design.md` §3.1/§3.2 and `backend/docs/phase-28-migration-0.1.0-expected-schema.md` / `tests/fixtures/expected-schema-0.1.0.php`.

### 3.1 `nivas_broker_profile`
- Columns (exact): `broker_user_id` BIGINT UNSIGNED NOT NULL (PK, logical WP user ref only); `phone` VARCHAR(20) NOT NULL; `email` VARCHAR(190) NOT NULL; `agency_name` VARCHAR(190) NOT NULL; `office_address` VARCHAR(500) NOT NULL; `verification_status` ENUM('pending','verified','rejected','suspended') NOT NULL DEFAULT 'pending'; `verified_at` DATETIME(6) NULL; `verified_by_user_id` BIGINT UNSIGNED NULL; `account_status` ENUM('active','deactivated') NOT NULL DEFAULT 'active'; `deactivated_at` DATETIME(6) NULL; `reactivated_at` DATETIME(6) NULL; `wp_email_sync_status` ENUM('not_required','pending','synced','failed','conflict') NOT NULL DEFAULT 'not_required'; `wp_email_sync_attempts` INT UNSIGNED NOT NULL DEFAULT 0; `wp_email_sync_last_attempt_at` DATETIME(6) NULL; `created_at` DATETIME(6) NOT NULL; `updated_at` DATETIME(6) NOT NULL.
- PK: `PRIMARY KEY (broker_user_id)`.
- Unique: `UNIQUE KEY uq_broker_phone (phone)`.
- Indexes: `KEY idx_broker_status (account_status, verification_status)`, `KEY idx_broker_email_sync (wp_email_sync_status)`.
- FKs: none (no cross-DB FK to WordPress tables).
- Engine/charset: `InnoDB`, `utf8mb4`, `utf8mb4_unicode_520_ci`.

### 3.2 `nivas_broker_profile_change_request`
- Columns (exact): `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT; `broker_user_id` BIGINT UNSIGNED NOT NULL; `requested_phone` VARCHAR(20) NULL; `requested_email` VARCHAR(190) NULL; `requested_agency_name` VARCHAR(190) NULL; `requested_office_address` VARCHAR(500) NULL; `status` ENUM('pending','approved','rejected') NOT NULL DEFAULT 'pending'; `submitted_at` DATETIME(6) NOT NULL; `decided_at` DATETIME(6) NULL; `decided_by_user_id` BIGINT UNSIGNED NULL; `rejection_reason` VARCHAR(500) NULL; `effective_at` DATETIME(6) NULL; `pending_key` BIGINT UNSIGNED GENERATED ALWAYS AS (IF(`status` = 'pending', `broker_user_id`, NULL)) STORED NULL.
- PK: `PRIMARY KEY (id)`.
- Unique: `UNIQUE KEY uq_profile_change_one_pending (pending_key)`.
- Indexes: `KEY idx_profile_change_broker_status (broker_user_id, status)`, `KEY idx_profile_change_status_submitted (status, submitted_at)`.
- FK: `CONSTRAINT fk_nbpcr_broker_user_id FOREIGN KEY (broker_user_id) REFERENCES nivas_broker_profile (broker_user_id) ON DELETE CASCADE ON UPDATE CASCADE`.
- Engine/charset: `InnoDB`, `utf8mb4`, `utf8mb4_unicode_520_ci`.

### Explicit constraints honored
- No cross-database FK to WordPress tables.
- No WordPress table modifications.
- No business APIs/workflows.
- MySQL 5.7.24-compatible SQL shape (DATETIME(6), generated STORED column, InnoDB, utf8mb4).

## 4. Schema verification strategy

- **Post-migration verification (when explicitly executed):** `Migrations::run(true)` requires both:
  1. `verify_expected()` (connected, no missing expected tables, no unexpected `nivas_` tables, no missing required indexes), and
  2. `verify_migration_spec('0.1.0')` which runs `SchemaInspector::verify_against_spec(Migration_0_1_0::expected_schema(), $db)`.
- **SchemaInspector verification covers:** exact table names/allowlist, table engine, columns present/exact types, nullability, defaults, extra, primary key columns/order, unique/ordinary index columns/order, FK local/ref table/ref columns/order, ON DELETE/ON UPDATE rules, generated column expression + storage mode + type/nullability (per hardened inspector), and unexpected/missing table/column/index/FK drift.
- **Expected schema source for 0.1.0:** `tests/fixtures/expected-schema-0.1.0.php` loaded by `Migration_0_1_0::expected_schema()` (matches Phase 27/28.2 spec).
- **No table-existence-only pass:** verification fails on drift/missing index/missing FK/definition mismatch.

## 5. Recovery strategy

- Follows `backend/docs/phase-28-migration-recovery-runbook.md` and MySQL 5.7 implicit-DDL-commit rules.
- Migration runner does **not** wrap DDL in transactions.
- On DDL/verification failure, run() returns error, does not update version/history, and reports that schema may be partially applied / recovery required.
- Partial/inconsistent schema states are detected and block retry (`detect_partial_failure()`), including unexpected `nivas_` tables, missing expected tables in a mixed set, and missing indexes on present expected tables.
- No automatic drop/overwrite/cleanup. Manual inspection/reconciliation/restore per runbook is required before retry.
- Schema-present/history-missing state is blocked as manual reconciliation (no automatic history repair).

## 6. Test cases and exact assertion counts

### New Phase 29 test (`tests/migration-0.1.0.php`) — 68 assertions passed, 0 failed
1. Migration registration and version ordering — 5 assertions.
2. SQL generation and safe table-name handling — 16 assertions.
3. Exact schema definition: columns, keys, enums, generated column, FK — 26 assertions.
4. SchemaInspector verification against 0.1.0 spec — 6 assertions.
5. Partial migration failure handling and safe retry blocking — 10 assertions.
6. No automatic execution on plugin activation/bootstrap — 4 assertions.
7. No live DB DDL in this test run — 1 assertion.

### Existing unit tests (`tests/run.php`) — 135 assertions passed, 0 failed
- Includes updated case 9: registered 0.1.0 declared, clean-unmigrated vs partial detection, explicit run() opt-in guard (no DDL), explicit opt-in fail-closed on verification failure, no version/history writes.

### Existing schema inspection tests (`tests/schema-inspection.php`) — 72 assertions passed, 0 failed
- Covers SchemaInspector/fixture/spec verification, D1-D4 hardening cases.

### Existing WP integration tests (`tests/wp-integration.php`) — 38 assertions passed, 0 failed
- Live WP/MAMP checks; confirms no migration execution (run() without opt-in returns pending), 0 tables before/after, version/history unchanged, global `$wpdb` untouched, dedicated TZ `+00:00`, health REST/admin regressions pass.

## 7. PHP lint results

Command (PowerShell): linted all `*.php` under `backend/wordpress/wp-content/plugins/nivas-marketplace` (excluding vendor path filter) with `C:\MAMP\bin\php\php8.2.14\php.exe -l`.

Result:
- `LINTED=34 FAILED=0`

## 8. Database table count

- `nivas_marketplace` table count (live): **0** (confirmed by `tests/wp-integration.php` and read-only inspect script).
- Read-only inspect (`C:\Users\ASUS\AppData\Local\Temp\opencode\phase27_inspect.php`): `nivas_marketplace_table_count=0`.

## 9. Migration version/history

- Live WP options (read-only check): `nivas_marketplace_db_version = '0.0.0'`; `nivas_marketplace_migrations = []` (empty array).
- `Migrations::status()` (live): `{"current_version":"0.0.0","applied_count":0,"registered_count":1,"tables_created":0}`.
- Dedicated DB: `nivas_marketplace` (tz `+00:00`).
- Global `$wpdb` DB: `nivas` (untouched).
- No migration DDL executed against live marketplace DB.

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

## 11. Known limitations and blockers

- **Migration 0.1.0 not executed** (by design/owner instruction). Live `nivas_marketplace` remains empty.
- **No production apply performed.** Any execution requires explicit owner-authorized run path with preflight backup/inspection and post-verification.
- **Run guard is code-level:** `Migrations::run(true)` is the explicit opt-in; there is still no dedicated operator CLI/WP-CLI command in this phase (execution surface remains programmatic/internal). This is acceptable for Phase 29 scope but should be controlled operationally.
- **SchemaInspector/Migrations verify schema structure, not data semantics.** Application-level CHECK-style invariants remain application-enforced per Phase 27/MySQL 5.7.
- **`wpdb::get_results()` error handling is limited in stub/live paths:** code relies on connection/schema checks and returns safe states; low risk but worth noting.
- **Pre-existing dirty worktree** contains prior Phase 28 artifacts; Phase 29 changes are uncommitted and not pushed.
- **HMAC secret provisioning** is handled separately (Phase 28.2 readiness artifacts); no secrets exposed.

## Stop point
Phase 29 implementation and tests are complete. **No migration was executed.** Await owner review before any migration execution.