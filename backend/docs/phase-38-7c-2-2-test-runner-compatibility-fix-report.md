# Phase 38.7C.2.2 — Test Runner Migration Registry Compatibility Fix Report

**Status:** Test-only compatibility fix complete (local).  
**Date:** 2026-12-23 (local)  
**Project root:** `C:\Users\ASUS\Desktop\nivas`

## 1. Root cause

`tests/run.php` (Phase 28.1 foundation runner) contained an outdated hardcoded assertion:

- `three registered migrations (0.1.0, 0.2.0, 0.3.0)` expecting `registered_count === 3`.

After Phase 38.7C.1, the migration registry correctly includes `Migration_0_4_0`, so `Migrations::status()['registered_count']` is now `4` and `Migrations::registered_versions()` is `['0.1.0','0.2.0','0.3.0','0.4.0']`. The failure was a stale test expectation, not a migration/registry defect.

Investigation checked `run.php`, migration registry usage, and migration-related tests for similar outdated hardcoded migration-count/history expectations causing the reported failure. No other failing hardcoded count expectation was identified in the requested suites.

## 2. Changed test files

- `backend/wordpress/wp-content/plugins/nivas-marketplace/tests/run.php`

No production PHP files changed. No migration files/registry changed.

## 3. Exact changes

In `run.php` (migration recovery safeguards case), replaced:

- `same(3, $status['registered_count'], 'three registered migrations (0.1.0, 0.2.0, 0.3.0)')`

with:

- `same(4, $status['registered_count'], 'four registered migrations (0.1.0, 0.2.0, 0.3.0, 0.4.0)')`
- `same(array('0.1.0','0.2.0','0.3.0','0.4.0'), Migrations::registered_versions(), 'registered migration versions in order')`

This preserves the existing assertion intent and strengthens it by verifying exact ordered registered versions.

## 4. Before and after test results

### Before (reported / reproduced baseline)
- `tests/run.php`: **135 passed, 1 failed**
  - Failure: `three registered migrations (0.1.0, 0.2.0, 0.3.0) (expected 3, got 4)`

### After
- `tests/run.php`: **137 passed, 0 failed**

## 5. Regression results (exact counts)

| Test | Result |
|---|---:|
| `php -l tests/run.php` | PASS (no syntax errors) |
| `tests/run.php` | **137 passed, 0 failed** |
| `tests/migration-0.1.0.php` | **70 passed, 0 failed** |
| `tests/migration-0.2.0.php` | **80 passed, 0 failed** |
| `tests/migration-0.3.0.php` | **40 passed, 0 failed** |
| `tests/migration-0.4.0.php` | **96 passed, 0 failed** |
| `tests/phase-38-7c-1-renewal-idempotency-contract.php` | **42 passed, 0 failed** |
| `tests/phase-38-7c-2-1-broker-listing-renewal-api.php` | **81 passed, 0 failed, 0 skipped** |
| `tests/phase-38-3-listing-foundation.php` | **75 passed, 0 failed** |
| `tests/phase-38-4-broker-listing-routes.php` | **40 passed, 0 failed** |
| `tests/phase-38-5-broker-listing-revision-routes.php` | **28 passed, 0 failed** |
| `tests/phase-38-6-admin-listing-review-routes.php` | **43 passed, 0 failed** |
| `tests/phase-38-7a-broker-listing-withdraw-resubmit-routes.php` | **66 passed, 0 failed** |

## 6. Remaining failures

- None in the requested suites.

## 7. Explicit live database safety confirmation

**Confirmed:** No live migration was executed. No DDL/DML was run against live `nivas` or `nivas_marketplace`. Migration 0.4.0 remains unexecuted on live marketplace DB. Disposable temp DB tests created/dropped only their own temp databases.

## 8. Explicit Git safety confirmation

**Confirmed:** No git commit, push, reset, clean, stash, checkout, or discard operations were performed. No Hostinger access. Existing dirty/untracked worktree changes were preserved. No production PHP/migration/schema/frontend/wp-config/core changes were made.
