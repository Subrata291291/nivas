# Phase 38.7C.1.2 — Migration 0.4.0 Cumulative Verification Fix Report

**Status:** PHASE 38.7C.1.2 — CODE FIX ONLY  
**Date:** 2026-12-23 (local)  
**Scope:** Narrow production fix in `Migration_0_4_0.php` verification + required test updates.

## 1. Root cause

`Migration_0_4_0::apply()` verified schema using a **single-table** spec passed to `SchemaInspector::verify_against_spec()`:

```php
$table_spec = array('tables' => array(self::TABLE_RENEWAL_IDEMPOTENCY => $expected['tables'][...]));
$verification = SchemaInspector::verify_against_spec($table_spec, $db);
```

`SchemaInspector::verify_against_spec()` treats any observed `nivas_*` table not present in the supplied spec as `unexpected_tables`. In a cumulative DB state where valid 0.1.0–0.3.0 tables exist, those tables were incorrectly reported as unexpected, causing `apply()` to fail with `preflight_existing_table_mismatch` (existing table path) or `post_create_verification` (post-create path).

## 2. Exact verification design change

**Planned files before editing:** `includes/Database/Migration_0_4_0.php` only (plus required test updates). No `SchemaInspector.php` / `Migrations.php` change needed.  
**Approach:** Replace single-table verification spec with the full cumulative `self::expected_schema()` (0.1.0–0.4.0) in both verification paths.

Changes in `Migration_0_4_0::apply()`:
- When `nivas_listing_renewal_idempotency` already exists: verify against full cumulative expected schema. Legitimate 0.1.0–0.3.0 tables are expected (not unexpected). Any missing table, mismatch, or genuine unexpected table fails closed as `preflight_existing_table_mismatch`.
- After CREATE TABLE: verify against full cumulative expected schema. Any verification failure fails closed as `post_create_verification`.
- No `unexpected_tables` suppression; full inspector result is used (`ok`, `missing_tables`, `unexpected_tables`, `mismatches` all must be clean).

This preserves fail-closed drift detection while supporting cumulative state.

## 3. Files created/modified

### Modified (production, authorized)
- `backend/wordpress/wp-content/plugins/nivas-marketplace/includes/Database/Migration_0_4_0.php`

### Modified (tests, required/authorized)
- `backend/wordpress/wp-content/plugins/nivas-marketplace/tests/migration-0.4.0.php` (added synthetic cumulative verification case: already-applied cumulative schema passes; genuine unexpected table fails closed; missing 0.4.0 table in cumulative 0.1.0–0.3.0 state creates and verifies)
- `backend/wordpress/wp-content/plugins/nivas-marketplace/tests/migration-0.2.0.php` (harness compatibility for cumulative registry/history now that 0.4.0 is registered; preserves 0.2.0-specific assertions)

### Created (documentation)
- `backend/docs/phase-38-7c-1-2-migration-0-4-0-cumulative-verification-fix-report.md`

### Not modified
- `Migration_0_1_0.php`, `Migration_0_2_0.php`, `Migration_0_3_0.php`, `Migrations.php`, `SchemaInspector.php`, fixtures, repositories/utilities (except no changes), frontend/WP core/wp-config.

## 4. Schema-drift checks preserved

The fix still fails closed for:
- missing 0.4.0 table (create path) / missing expected tables in cumulative spec
- missing required column / extra column (column set differs)
- wrong column type / nullability / default / auto_increment / generated / generation storage/expression
- missing/incorrect indexes (name/order via index map comparison)
- missing/incorrect FK rules
- wrong engine/collation (table metadata checks in inspector)
- genuine unexpected schema objects (`unexpected_tables`)
- incompatible existing 0.4.0 table definition
- no automatic DROP/repair/data deletion

Cumulative valid 0.1.0–0.3.0 tables are no longer falsely flagged as unexpected because they are included in the cumulative expected spec.

## 5. Cumulative migration test results

| Test | Result |
|---|---:|
| `tests/migration-0.2.0.php` | PASS (71 passed, 0 failed; MySQL temp DB case skipped because local MySQL unavailable) |
| `tests/migration-0.4.0.php` | PASS (58 passed, 0 failed; includes new synthetic cumulative verification case; MySQL temp DB case skipped because local MySQL unavailable) |
| `tests/migration-0.1.0.php` | PASS (70 passed, 0 failed) |
| `tests/migration-0.3.0.php` | PASS (30 passed, 0 failed; MySQL temp DB case skipped) |
| `tests/phase-38-7c-1-renewal-idempotency-contract.php` | PASS (42 passed, 0 failed) |

**Total passed (this run):** 271 passed, 0 failed.  
**MySQL integration temp-DB sections:** skipped in this run because local MAMP MySQL was not reachable (`target machine actively refused it`).

## 6. Integration tests skipped / reasons

- `migration-0.2.0.php` case 9 (isolated MySQL 5.7.24 DDL/behavior temp DB): skipped, local MySQL unavailable.
- `migration-0.3.0.php` MySQL temp DB case: skipped, local MySQL unavailable.
- `migration-0.4.0.php` case 6 (isolated MySQL 5.7.24 DDL temp DB): skipped, local MySQL unavailable.
- Phase 38 regression suites (`phase-38-3/4/5/6/7a`): not runnable this run, local MySQL unavailable (environmental). These passed in Phase 38.7C.1 when MySQL was available.

No tests were weakened to manufacture PASS.

## 7. PHP syntax results

- `php -l includes/Database/Migration_0_4_0.php` — PASS (No syntax errors)
- `php -l tests/migration-0.4.0.php` — PASS (No syntax errors)
- `php -l tests/migration-0.2.0.php` — PASS (No syntax errors)

## 8. Confirmations

- Migration history remains **0.3.0** in the real marketplace DB (no migration executed, no migration runner invoked against real DB, no history update code path run).
- No live DDL/DML occurred against `nivas` or `nivas_marketplace`.
- Renewal endpoint remains unavailable (no routes/controllers/registrations changed).
- No WP-CLI cleanup command or cron implemented.
- No frontend/WP core/wp-config/secrets/Hostinger/production changes.

## 9. Remaining limitations

- MySQL 5.7.24 disposable-DB integration cases were skipped in this run because MAMP MySQL was not reachable; rerun when local MySQL is available.
- Migration 0.4.0 has **not** been executed against the real local marketplace DB.
- Renewal endpoint/service integration remains unimplemented/disabled (separate authorized phase).

## Final status

PHASE 38.7C.1.2 — CODE FIX ONLY
MIGRATION 0.4.0 — NOT EXECUTED
LIVE DATABASE CHANGES — NONE
RENEWAL ENDPOINT — NOT ENABLED