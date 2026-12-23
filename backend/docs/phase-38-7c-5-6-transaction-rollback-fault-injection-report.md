# Phase 38.7C.5.6 — Transaction Rollback Fault-Injection Report

**Status:** DISPOSABLE-DB-ONLY test completed (PASS).  
**No live DB modified. No production code modified. No migration executed on live DBs.**

## 1. Objective

Prove renewal transaction rollback when a controlled failure occurs after idempotency claim insertion but before transaction commit.

## 2. Strict DB isolation

- Disposable DB name: `nivas_tmp_rollback_*` (random suffix, created at runtime).
- Assertions before use: name not `nivas`, not `nivas_marketplace`, prefix `nivas_tmp_rollback_`.
- Connected only to disposable DB (`SELECT DATABASE()` verified).
- No connection fallback to live WP DB; no live DB names used.
- All objects created only in disposable DB; DB dropped during cleanup and again in finally.

## 3. Schema setup (disposable only)

Applied via migration DDL statements on disposable DB only:
- `Migration_0_1_0` table statements
- `Migration_0_2_0` table statements
- `Migration_0_3_0` statements
- `Migration_0_4_0::create_renewal_idempotency_statement()`
- `Migration_0_5_0::add_response_body_statement()`

Schema verified with `SchemaInspector::verify_against_spec(Migration_0_5_0::expected_schema())` before tests (PASS).

## 4. Synthetic test data

- Synthetic broker profile: `broker_user_id=101` (verified/active/email_verified_at set).
- Synthetic listing: `id=5001`, approved/published, `expires_at=2026-12-31 00:00:00.000000`, `renewal_count=0`, `last_renewed_at=NULL`, `published_at=2026-01-01 00:00:00.000000`.
- Synthetic idempotency key: `rollback-key-00000001` (hash computed by RenewalIdempotency).

Baseline captured: expires_at, renewal_count, last_renewed_at, published_at, idempotency row count.

## 5. Fault-injection mechanism

**Type:** test-only wpdb adapter (extends `wpdb`) used only in disposable test; no production PHP modified.

**Injection point:** `ListingRenewalIdempotencyRepository::mark_succeeded()` UPDATE (`UPDATE nivas_listing_renewal_idempotency ... SET status='succeeded' ... WHERE id=? AND status='in_progress'`), which occurs after:
1. tx begin
2. listing row lock
3. eligibility/state validation
4. existing idempotency row check
5. **in-progress idempotency claim INSERT** (committed in-tx only)
6. guarded listing renewal UPDATE
7. response build/serialization
8. claim row re-read
9. **mark_succeeded() UPDATE** (injection point)

**What the adapter did at injection point:**
- detected the mark_succeeded UPDATE (disposable DB only)
- ran `SELECT COUNT(*)/SUM(status='in_progress')` on same connection/tx to capture evidence claim existed
- executed a forced failing SQL on same connection and returned `false` from `query()`
- `mark_succeeded()` returned false (no 1054 fallback path)
- `ListingService` rolled back and returned `nivas_listing_renew_failed` (500)

No trigger used. No production code seam added.

## 6. Evidence

**Claim inserted before failure (same tx):**
- adapter evidence: `claim_visible_in_tx=1`
- adapter evidence: `in_progress_visible_in_tx=1`
- intercepted mark_succeeded UPDATE = true

**Failure after claim insertion:**
- service result: `ok=false`, `status=500`, `code=nivas_listing_renew_failed`
- controlled failure returned after intercepted mark_succeeded

**Rollback executed / no partial commit:**
- idempotency row count after failure: `0` (baseline `0`)
- in_progress rows: `0`
- succeeded rows: `0`
- listing `expires_at`: unchanged (`2026-12-31 00:00:00.000000`)
- listing `renewal_count`: unchanged (`0`)
- listing `last_renewed_at`: unchanged (`NULL`)
- listing `published_at`: unchanged (`2026-01-01 00:00:00.000000`)

## 7. Retry / control

**Retry after rollback (same key, no injection):** PASS
- same idempotency key succeeded (`200 nivas_listing_renewed`)
- listing renewed once (`expires_at=2027-01-30 00:00:00.000000`, `renewal_count=1`, `last_renewed_at=2026-12-23 00:00:00.000000`)
- exactly 1 idempotency row for scope/key; status `succeeded`; `response_body` populated (0.5.0 schema)

**Control replay:** PASS
- replay returned success with `raw_body`
- listing fields unchanged on replay
- still 1 idempotency row

## 8. Cleanup verification

- Disposable DB dropped (`DROP DATABASE IF EXISTS ...`)
- verified absent via `information_schema.SCHEMATA` lookup
- finally block also attempts drop/close
- no temp triggers created
- no test process left running

## 9. Exact PASS / FAIL / BLOCKED counts

| Suite | Passed | Failed | Blocked/Skipped |
|---|---:|---:|---:|
| `tests/phase-38-7c-5-6-rollback-fault-injection.php` | 39 | 0 | 0 |
| `tests/run.php` | 137 | 0 | 0 |
| `tests/migration-0.4.0.php` | 96 | 0 | 0 |
| `tests/migration-0.5.0.php` | 58 | 0 | 0 |
| `tests/phase-38-7c-2-1-broker-listing-renewal-api.php` | 81 | 0 | 0 |
| `tests/phase-38-7c-5-4-exact-replay-contract.php` | 30 | 0 | 0 |
| `tests/phase-38-7c-1-renewal-idempotency-contract.php` | 42 | 0 | 0 |

**Total (listed suites): 483 PASS / 0 FAIL / 0 BLOCKED.**

## 10. Files changed

- Added test: `backend/wordpress/wp-content/plugins/nivas-marketplace/tests/phase-38-7c-5-6-rollback-fault-injection.php`
- Added report: `backend/docs/phase-38-7c-5-6-transaction-rollback-fault-injection-report.md`

No production source files modified. No migration files modified.

## 11. Confirmations

- Production source unchanged.
- Live databases `nivas` / `nivas_marketplace` untouched.
- No live renewal endpoint invoked.
- No live test users/listings created.
- No wp-config/core/frontend/Hostinger/git destructive actions.
- Existing dirty/untracked worktree preserved.

## 12. Limitations

- Injection targets mark_succeeded failure path (post-claim, post-listing-update, pre-commit). This proves rollback for that failure point; it does not simulate every possible mid-transaction fault.
- Test uses real MySQL transaction/rollback on disposable DB via wpdb-style adapter (not live WordPress runtime).
- Live Migration 0.5.0 and live REST runtime acceptance remain separate authorized phases.