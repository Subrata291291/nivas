# Phase 38.7C.1.1 — Migration 0.2.0 Test Harness Compatibility Report

**Status:** PHASE 38.7C.1.1 — TEST COMPATIBILITY ONLY (STOPPED: implementation defect found)  
**Date:** 2026-12-23 (local)  
**Scope:** Investigation + limited test-harness compatibility update for `tests/migration-0.2.0.php` only.

## 1. Exact original failures (captured)

Command: `php tests/migration-0.2.0.php`

Original reported result (when MySQL temp DB reachable): 76 passed, 3 failed.  
This run (MySQL temp DB unavailable, case 9 skipped): 67 passed, 3 failed.

Exact failures:
1. `[1. Registration/version ordering includes 0.2.0]` — `FAIL: registry order 0.1.0,0.2.0,0.3.0`
2. `[5. Normal path: apply 0.2.0 after 0.1.0 (explicit)]` — `FAIL: migration applies`
3. `[5. Normal path: apply 0.2.0 after 0.1.0 (explicit)]` — `FAIL: history cumulative`

## 2. Cause analysis (per failure)

### Failure 1 — registry order (test expectation / harness coupling)
- **Cause:** Outdated hardcoded expectation. Test asserted `Migrations::registered_versions() === ['0.1.0','0.2.0','0.3.0']`.
- **Actual current registry:** `['0.1.0','0.2.0','0.3.0','0.4.0']` (Migration 0.4.0 legitimately registered in code-only phase 38.7C.1).
- **Classification:** Test expectation outdated due to cumulative registry expansion. Not a migration 0.2.0 implementation defect.

### Failure 2 — migration applies (mixed: harness coupling + implementation defect exposed)
- **Cause (harness):** Case 5 fake DB modeled only 0.2.0/0.3.0 fixture transitions. After 0.3.0 applied, `Migrations::run(true)` correctly attempted pending 0.4.0 (now registered). Fake DB did not transition to 0.4.0 schema fixtures.
- **Cause (implementation defect exposed after harness fix):** `Migration_0_4_0::apply()` performs post-create (and preflight "already applied") verification by calling `SchemaInspector::verify_against_spec()` with a **single-table spec** containing only `nivas_listing_renewal_idempotency`. In a real cumulative DB state (0.1.0-0.3.0 tables present), the inspector reports existing 0.1.0-0.3.0 tables as `unexpected_tables`, making verification fail. `apply()` returns `post_create_verification` failure.
- **Evidence (isolated reproduction):** simulating case 5 with 0.4.0 fixture support yields `status=error`, `current_version=0.3.0`, `applied=['0.2.0','0.3.0']`, error=`Migration failed post-migration verification; schema may be partially applied...`. Direct `Migration_0_4_0::apply()` against full04 fixtures returns `ok=false, stage=post_create_verification`. Direct single-table `verify_against_spec()` returns `ok=false` with `unexpected_tables` = the 5 existing 0.1.0-0.3.0 tables.
- **Classification:** **Actual implementation defect in `Migration_0_4_0::apply()` verification logic** (not a 0.2.0 defect). The test expectation/harness also needed update, but fixing harness alone does not resolve this failure.

### Failure 3 — history cumulative (consequence)
- **Cause:** Consequence of failure 2. `Migrations::run()` stopped with error during 0.4.0 post-verification and did not update version/history options; case 5 then observed history not advanced to the expected cumulative value.
- **Classification:** Consequence of failure 2 (implementation defect exposed).

## 3. Intended cumulative migration sequence (verified)

`0.1.0 -> 0.2.0 -> 0.3.0 -> 0.4.0` (confirmed by `Migrations::registered_versions()`).

## 4. Historical 0.2.0 migration class / schema behavior

- `Migration_0_2_0.php` was **not modified**.
- No schema/DDL/index/constraint/recovery behavior changes were made.
- 0.2.0-specific assertions in the test remain intact (DDL order/safety, exact schema definitions, SchemaInspector full-spec verification, 0.2.0 table creation order, State B recovery, blocked states C-F).

## 5. Authorized change made (test only)

Modified only:
- `backend/wordpress/wp-content/plugins/nivas-marketplace/tests/migration-0.2.0.php`

Changes (minimal, compatibility-only):
- Case 1: updated registry-order assertion to expect cumulative order including 0.4.0 (`0.1.0,0.2.0,0.3.0,0.4.0`).
- Case 5: extended fake DB to include 0.4.0 fixtures/transition and updated cumulative latest-version/history expectations to include 0.4.0, while preserving 0.2.0-specific assertions (dry-run pending, 0.2.0 applied, 0.3.0 applied after 0.2.0, listing created first, revision created second).

No assertions weakened/removed for schema/index/constraint/recovery behavior.

## 6. Stop condition (implementation defect)

Per instructions, because Failure 2/3 expose an actual implementation defect in `Migration_0_4_0::apply()` (production PHP), **no production code was modified** and scope was not expanded.

**Defect to fix (requires separate authorization):** `Migration_0_4_0::apply()` single-table `verify_against_spec()` is incompatible with cumulative DB state because other existing marketplace tables are reported as unexpected. The preflight "already applied" and post-create verification paths need a verification strategy that validates the 0.4.0 table without treating existing 0.1.0-0.3.0 tables as unexpected (e.g. ignore unexpected tables not in the checked spec, or use a table-scoped verification result). Any fix must preserve fail-closed behavior for real schema drift.

## 7. Verification results

### Required tests

| Test | Result |
|---|---:|
| `tests/migration-0.2.0.php` | **FAIL** (67 passed, 4 failed; 3 failures remain in case 5 due to Migration_0_4_0::apply() defect described above; case 1 now passes; case 9 MySQL temp DB skipped because local MySQL unavailable) |
| `tests/migration-0.1.0.php` | PASS (70 passed, 0 failed) |
| `tests/migration-0.3.0.php` | PASS (30 passed, 0 failed; MySQL temp DB section skipped/unavailable in this run) |
| `tests/migration-0.4.0.php` | PASS (52 passed, 0 failed; disposable temp DB section skipped/unavailable in this run) |
| `tests/phase-38-7c-1-renewal-idempotency-contract.php` | PASS (42 passed, 0 failed) |

### Relevant Phase 38 listing regressions (attempted)

`phase-38-3/4/5/6/7a` could not run in this environment because local MAMP MySQL was not reachable (`mysqli_sql_exception: No connection could be made because the target machine actively refused it`). This is environmental, not a code change from this phase. These same tests passed in Phase 38.7C.1 before this phase.

## 8. Confirmations

- No migration executed.
- Migration history remains 0.3.0 (no live migration/history update performed).
- No live database changes occurred.
- Renewal endpoint remains disabled (no route changes).
- No production PHP implementation modified.
- No migration classes/fixtures/`Migrations.php`/repository/utility/frontend/WP core/wp-config modified.

## 9. Files changed

- `backend/wordpress/wp-content/plugins/nivas-marketplace/tests/migration-0.2.0.php` (test-harness compatibility only)
- `backend/docs/phase-38-7c-1-1-migration-regression-test-compatibility-report.md` (this report)

## Final status

PHASE 38.7C.1.1 — TEST COMPATIBILITY ONLY
MIGRATION 0.4.0 — NOT EXECUTED
RENEWAL ENDPOINT — NOT ENABLED
LIVE DATABASE CHANGES — NONE
