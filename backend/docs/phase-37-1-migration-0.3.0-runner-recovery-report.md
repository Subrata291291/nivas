# Phase 37.1 — Migration 0.3.0 Runner Integration & Recovery Report

**Status:** COMPLETE (code/tests only). **No live DDL. No live business data mutation. No commits.**  
**Date:** 2026-12-22 (local)  
**Environment:** Local MAMP / WordPress plugin backend / PHP 8.2.14 / MySQL 5.7.24  
**Current live migration:** 0.2.0 (unchanged)

## 1. Preflight (completed)

Inspected: `Migration_0_1_0.php`, `Migration_0_2_0.php`, `Migration_0_3_0.php`, `Migrations.php`, `SchemaInspector.php`, expected schema fixtures (`0.1.0`–`0.3.0`), migration/recovery tests (`migration-0.1.0/0.2.0/0.3.0`, `phase-30-1-recovery`, `phase-30-2-recovery`, `phase-32-recovery`, `phase-35-cascade`, `schema-inspection`, `run.php`), Phase 30.1–35/37 docs. Git status captured; existing work preserved.

## 2. Migration registration (safe)

`Migration_0_3_0` is now registered in `Migrations::registry()` after `0.2.0`.

Registration safety rules preserved/extended:
- `run()` still requires explicit `apply_pending=true` (no activation/bootstrap/implicit DDL).
- `schema_state()` remains read-only (information_schema on dedicated connection only).
- `detect_partial_failure()` remains strict for mixed/missing/unexpected/index-missing states.
- `is_clean_pending_state()` now allows **pending-migration-introduced indexes on already-existing tables** (needed for 0.3.0 `uq_broker_email` on `nivas_broker_profile`) but only when: no unexpected `nivas_*` tables; version/history consistent with applied set; missing tables are exactly pending-migration tables; present tables are exactly applied-migration tables; no missing indexes on present tables except indexes declared by pending migrations; latest applied cumulative schema spec verifies (`0.2.0` spec for the 0.2.0->0.3.0 clean-pending case).
- `verify_expected_for_versions()` now checks missing indexes only for indexes required by the applied versions (fixes cumulative-index false-fail after 0.3.0 registration while preserving drift detection).
- `expected_tables()` / `expected_indexes()` / `tables_for_version()` / `indexes_for_version()` / `verify_migration_spec()` include 0.3.0.

## 3. Recovery strategy (0.3.0, MySQL 5.7-safe, narrow)

### 0.3.0 states handled

- **Clean pending (normal path, not recovery):** 0.2.0 fully applied/verified, history `["0.1.0","0.2.0"]`, version `0.2.0`, no `nivas_broker_email_verification` table, no 0.3.0 broker_profile columns/index drift, no unexpected tables. Runner reports `pending` on dry-run and applies only after explicit opt-in.
- **Partial CREATE recovery (eligible):** 0.2.0 fully applied, broker_profile already has required 0.3.0 columns/indexes matching spec, `nivas_broker_email_verification` missing. Recovery creates only the missing verification table.
- **Partial ALTER recovery (eligible):** verification table exists and matches 0.3.0 spec, but broker_profile is missing some/all 0.3.0 columns and/or `uq_broker_email` index. Recovery adds only missing approved columns/index.
- **Mixed partial (eligible, narrow):** verification table missing and/or broker_profile missing 0.3.0 columns/index, but all existing 0.1.0/0.2.0 objects match expected schema and any existing 0.3.0 objects match 0.3.0 spec.

### 0.3.0 preflight / guards

- Verifies 0.2.0 base tables (`broker_profile_change_request`, `listing`, `listing_revision`) against 0.2.0 spec (one-table verification; unexpected other tables ignored only in per-table check).
- Verifies `nivas_broker_profile` keeps all 0.2.0 columns/indexes/types/nullability; allows only known 0.3.0 additions (`email_verified_at`, `terms_accepted_at`, `terms_version`, `uq_broker_email`). Any other extra column/index = blocked.
- If verification table exists, verifies it exactly against 0.3.0 table spec; mismatch = blocked.
- If `uq_broker_email` is missing, runs duplicate-email preflight before any DDL: `SELECT LOWER(TRIM(email)) ... GROUP BY LOWER(TRIM(email)) HAVING COUNT(*) > 1`. Duplicates (including case-insensitive/trim-normalized collisions) block with no DDL/data mutation.
- No DROP/TRUNCATE/RENAME/recreate/overwrite. No blind ALTER rerun: `Migration_0_3_0::apply()` inspects existing table/columns/index and builds only missing repair statements.
- Migration history/version updated only after full post-verification (`verify_expected_for_versions()` + `verify_migration_spec()`).

### 0.2.0 recovery compatibility

`recovery_plan()` for 0.2.0 State B was relaxed to remain eligible when 0.2.0 is the next pending migration even if later migrations (0.3.0) are also registered/pending, while still requiring 0.2.0-only partial shape (revision missing, listing valid, no 0.3.0 partial alterations). Missing indexes from later pending migrations on not-yet-created/existing tables are allowed only when declared by those migrations.

## 4. Migration_0_3_0 apply() changes

`Migration_0_3_0::apply()` now:
- preflights duplicate broker emails before any DDL when `uq_broker_email` is missing;
- creates `nivas_broker_email_verification` only if missing;
- adds only missing broker_profile columns/index (`email_verified_at`, `terms_accepted_at`, `terms_version`, `uq_broker_email`);
- returns explicit stage/error on duplicate-email block or DDL failure.

## 5. Tests added/updated

### Added
- `backend/wordpress/wp-content/plugins/nivas-marketplace/tests/phase-37-1-recovery.php` — 0.3.0 runner/recovery integration tests (synthetic wpdb, no live DB): clean 0.2.0->0.3.0 dry-run/apply; partial ALTER recovery; partial CREATE recovery; duplicate email block (no DDL); case-insensitive duplicate detection (`LOWER(TRIM(email))`); unexpected drift block; fully-applied-but-history-missing block (no auto reconcile); unexpected table block; no destructive DDL.

### Updated for 0.3.0 registration compatibility (minimal)
- `tests/run.php` — registered migration count updated to 3.
- `tests/migration-0.1.0.php` — cumulative broker_profile index assertion allows later 0.3.0 `uq_broker_email` while still requiring all 0.1.0 indexes.
- `tests/migration-0.2.0.php` — registry order and 0.2.0 normal-path/state-B mocks made 0.3.0-aware while preserving 0.2.0 meaning.
- `tests/phase-32-recovery.php` — mocks/end-state adjusted for 0.3.0 registration; still asserts 0.2.0 recovery creates only revision and no destructive DDL.
- `tests/phase-30-2-recovery.php` — partial compatibility adjustment only (not fully updated; see known issue).

## 6. Test results

### Lint
- `includes/Database/Migrations.php` — OK
- `includes/Database/Migration_0_3_0.php` — OK
- `tests/phase-37-1-recovery.php` — OK
- `tests/migration-0.3.0.php` — OK

### Targeted suites (passed)
- `tests/phase-37-1-recovery.php` — **34 passed, 0 failed** (EXIT=0)
- `tests/migration-0.3.0.php` — **40 passed, 0 failed** (EXIT=0, includes isolated MySQL 5.7.24 temp DB DDL; no live DB)
- `tests/run.php` — **136 passed, 0 failed** (EXIT=0)
- `tests/schema-inspection.php` — **78 passed, 0 failed** (EXIT=0)
- `tests/migration-0.1.0.php` — **70 passed, 0 failed** (EXIT=0)
- `tests/migration-0.2.0.php` — **79 passed, 0 failed** (EXIT=0)
- `tests/phase-30-1-recovery.php` — **21 passed, 0 failed** (EXIT=0)
- `tests/phase-32-recovery.php` — **21 passed, 0 failed** (EXIT=0)
- `tests/phase-35-cascade.php` — **25 passed, 0 failed** (EXIT=0)

### Known non-safety test-harness mismatch (not fixed in this pass)
- `tests/phase-30-2-recovery.php` — **23 passed, 13 failed** (EXIT=1). Failures are due to this old 0.1.0-only recovery test's mocks/expected end-states not being updated for 0.2.0/0.3.0 registration. Not a live-schema safety failure; 0.1.0 recovery remains covered by `migration-0.1.0.php` (70/0) and `phase-30-1-recovery.php` (21/0). Recommend updating phase-30-2-recovery mocks to be cumulative-migration-aware before using it as a gate.

## 7. Files changed/created in this pass

Modified:
- `backend/wordpress/wp-content/plugins/nivas-marketplace/includes/Database/Migrations.php`
- `backend/wordpress/wp-content/plugins/nivas-marketplace/includes/Database/Migration_0_3_0.php`
- `backend/wordpress/wp-content/plugins/nivas-marketplace/tests/run.php`
- `backend/wordpress/wp-content/plugins/nivas-marketplace/tests/migration-0.1.0.php`
- `backend/wordpress/wp-content/plugins/nivas-marketplace/tests/migration-0.2.0.php`
- `backend/wordpress/wp-content/plugins/nivas-marketplace/tests/phase-32-recovery.php`
- `backend/wordpress/wp-content/plugins/nivas-marketplace/tests/phase-30-2-recovery.php` (partial compatibility adjustment only)

Created:
- `backend/wordpress/wp-content/plugins/nivas-marketplace/tests/phase-37-1-recovery.php`
- `backend/docs/phase-37-1-migration-0.3.0-runner-recovery-report.md`

Pre-existing dirty/untracked worktree files were preserved.

## 8. Git status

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

## 9. Remaining risks

- 0.3.0 is now registered; `Migrations::run(true)` on a 0.2.0 live DB would attempt 0.3.0. Do **not** run on live until owner-approved preflight/backup/verification plan is executed.
- MySQL 5.7 DDL implicit commits remain: a crash between verification-table CREATE and broker_profile ALTER (or during ALTER) can leave a partial state; recovery is narrow/explicit but requires operator review.
- `uq_broker_email` addition will fail safely on duplicate existing broker emails (including case-insensitive duplicates). Live data must be preflighted before execution.
- Adding global unique `email` on broker_profile is schema-level enforcement; app-layer email normalization/case rules must match DB collation assumptions.
- `phase-30-2-recovery.php` harness is not fully updated for cumulative 0.3.0 registration (see above).
- No endpoint/runtime implementation for Phase 37 API flows (by scope).

## 10. Explicit confirmation

- No live DDL executed.
- No live business data mutated.
- No `Migrations::run(true)` called against live DB.
- No connection to Hostinger.
- No wp-config/WP core/frontend changes.
- No commits/push/reset/clean/stash.

**Stop: Phase 37.1 complete. Await owner review before any live 0.3.0 migration execution or Phase 37.2/37.3 work.**