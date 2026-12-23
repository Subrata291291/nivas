# Phase 38.7C.5.4 — Exact Renewal Replay Contract Implementation Report

**Status:** CODE-ONLY implementation + isolated tests completed.  
**No live DB modified. No migration executed. No live renewal endpoint invoked.**

## 1. Scope / authorization

Implemented under explicit owner authorization: Option C/A hybrid replay architecture, code-only + isolated tests.  
Not authorized/performed: Migration 0.5.0 execution, live DB DDL/DML, live runtime acceptance, frontend/rollout.

## 2. Exact production files changed

- `backend/wordpress/wp-content/plugins/nivas-marketplace/includes/Utils/RenewalIdempotency.php`
- `backend/wordpress/wp-content/plugins/nivas-marketplace/includes/Repositories/ListingRenewalIdempotencyRepository.php`
- `backend/wordpress/wp-content/plugins/nivas-marketplace/includes/Services/ListingService.php`
- `backend/wordpress/wp-content/plugins/nivas-marketplace/includes/REST/BrokerListingController.php`

## 3. Exact test files changed/added

- Added: `backend/wordpress/wp-content/plugins/nivas-marketplace/tests/phase-38-7c-5-4-exact-replay-contract.php`

No existing tests modified.

## 4. Serialization implementation

- Reused deterministic JSON body serialization (`RenewalIdempotency::response_json_for_storage()` / canonical JSON flags `JSON_UNESCAPED_SLASHES|JSON_UNESCAPED_UNICODE`) as the single response-body source.
- Added `RenewalIdempotency::response_body_for_storage()` (returns exact serialized body string once) and `is_valid_stored_response_body()`.
- First successful renewal: service builds response DTO, serializes body once, persists metadata + `response_body`, commits, returns `raw_body` alongside normal result. Initial response and stored bytes are the same serialized string.
- Replay (new rows with valid `response_body`): repo returns `replay_raw` with stored `raw_body`; service passes it through; no JSON decode/re-encode of stored body for emission.
- Legacy rows (`response_body` NULL, valid `response_json`): semantic fallback replay (existing behavior); byte-identical not claimed.
- Malformed/missing succeeded payload: returns safe anomaly (`nivas_listing_renewal_idempotency_anomaly`, 500), no second renewal.

## 5. Raw-body REST emission design

- `BrokerListingController::service_response()` keeps normal `WP_REST_Response` (status/code/message/data + `Cache-Control: no-store`).
- When result is successful and contains `raw_body`, it attaches a narrowly scoped `rest_pre_serve_request` filter (priority 10).
- Filter serves only when `$served` is false and the served response object is the exact same `$response` instance.
- On match it removes itself, sends `Content-Type: application/json; charset=<blog_charset>` and `Cache-Control: no-store, private` (if headers not sent), echoes the stored raw body once, returns `true`.
- Unmarked responses and normal error responses are unaffected.
- No global mutable request state; no duplicate body; no raw key exposure.

## 6. Legacy/schema compatibility

- `mark_succeeded()` now attempts to store `response_body` (0.5.0 schema contract). If MySQL reports missing `response_body` column (errno 1054 / unknown column), it safely falls back to legacy 0.4.0 update (stores `response_json` metadata only).
- This preserves 0.4.0 runtime compatibility for isolated tests/existing schema, but **exact byte-identical replay persistence requires Migration 0.5.0** (`response_body` column). On 0.4.0 schema, initial response still emits the exact serialized bytes; replay falls back to semantic JSON replay because body cannot be persisted.
- No Migration_0_4_0.php changes. No Migrations.php / schema inspector / 0.5.0 migration implementation.

## 7. Fingerprint contract

Unchanged: `SHA-256({operation,broker_user_id,listing_id})`, scope `(broker_user_id,listing_id,operation,idempotency_key_hash)`. Different-fingerprint conflict remains defensive-only for parameterless renewal contract.

## 8. Test commands executed

```powershell
& "C:\MAMP\bin\php\php8.2.14\php.exe" backend\wordpress\wp-content\plugins\nivas-marketplace\tests\phase-38-7c-5-4-exact-replay-contract.php
& "C:\MAMP\bin\php\php8.2.14\php.exe" backend\wordpress\wp-content\plugins\nivas-marketplace\tests\run.php
& "C:\MAMP\bin\php\php8.2.14\php.exe" backend\wordpress\wp-content\plugins\nivas-marketplace\tests\phase-38-7c-1-renewal-idempotency-contract.php
& "C:\MAMP\bin\php\php8.2.14\php.exe" backend\wordpress\wp-content\plugins\nivas-marketplace\tests\phase-38-7c-2-1-broker-listing-renewal-api.php
& "C:\MAMP\bin\php\php8.2.14\php.exe" backend\wordpress\wp-content\plugins\nivas-marketplace\tests\phase-38-4-broker-listing-routes.php
& "C:\MAMP\bin\php\php8.2.14\php.exe" backend\wordpress\wp-content\plugins\nivas-marketplace\tests\phase-38-5-broker-listing-revision-routes.php
& "C:\MAMP\bin\php\php8.2.14\php.exe" backend\wordpress\wp-content\plugins\nivas-marketplace\tests\phase-38-7a-broker-listing-withdraw-resubmit-routes.php
& "C:\MAMP\bin\php\php8.2.14\php.exe" backend\wordpress\wp-content\plugins\nivas-marketplace\tests\migration-0.4.0.php
```

## 9. Exact PASS / FAIL / BLOCKED counts

| Suite | Passed | Failed | Blocked/Skipped |
|---|---:|---:|---:|
| `tests/phase-38-7c-5-4-exact-replay-contract.php` | 30 | 0 | 0 |
| `tests/run.php` | 137 | 0 | 0 |
| `tests/phase-38-7c-1-renewal-idempotency-contract.php` | 42 | 0 | 0 |
| `tests/phase-38-7c-2-1-broker-listing-renewal-api.php` | 81 | 0 | 0 |
| `tests/phase-38-4-broker-listing-routes.php` | 40 | 0 | 0 |
| `tests/phase-38-5-broker-listing-revision-routes.php` | 28 | 0 | 0 |
| `tests/phase-38-7a-broker-listing-withdraw-resubmit-routes.php` | 66 | 0 | 0 |
| `tests/migration-0.4.0.php` | 96 | 0 | 0 |

**Total (listed suites): 520 PASS / 0 FAIL / 0 BLOCKED.**

## 10. Known limitations / deployment dependency

- **Migration 0.5.0 not implemented/applied.** Live `nivas_marketplace` does not have `response_body`; exact byte-identical replay persistence is blocked until 0.5.0 is separately authorized and applied.
- Current code is 0.4.0-compatible by fallback (semantic replay remains on old schema), but true exact-replay contract requires 0.5.0 column.
- Live WordPress REST runtime acceptance not performed.
- Disposable temp DBs with random names were created/dropped by isolated tests (not `nivas` / `nivas_marketplace`).
- Raw-body hook is narrowly scoped; normal `rest_do_request()` tests still see normal response data. Full HTTP byte-emission proof requires runtime acceptance after migration.

## 11. Confirmations

- No live DB modified (`nivas` / `nivas_marketplace` untouched).
- Migration 0.5.0 not executed/implemented.
- No live renewal endpoint invoked.
- No wp-config/core/frontend/Hostinger/git destructive actions.
- Existing dirty/untracked worktree changes preserved (no stash/reset/clean/checkout/revert).

## 12. State

- Code implementation: **complete (scoped)**
- Isolated tests: **passed**
- Live runtime acceptance: **not yet performed**
- Migration 0.5.0: **not yet applied/implemented** (required for production exact-replay persistence)