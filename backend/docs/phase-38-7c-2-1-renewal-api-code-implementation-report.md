# Phase 38.7C.2.1 — Broker Listing Renewal API Code-Only Implementation Report

**Status:** CODE-ONLY implementation complete (local). **No live migration executed. No live endpoint enablement.**  
**Date:** 2026-12-23 (local)  
**Project root:** `C:\Users\ASUS\Desktop\nivas`  
**Plugin:** `backend/wordpress/wp-content/plugins/nivas-marketplace/`

## 1. Implementation summary

Implemented the broker listing renewal API with idempotency protection, guarded renewal update, transaction/rollback safety, rate limiting, and focused automated tests.

What was implemented:
- `POST /wp-json/nivas/v1/broker/listings/{id}/renew` route/controller handler (header-only `Idempotency-Key`, no body/query key, no unknown body params).
- `ListingService::renew_listing()` idempotent workflow (rate limit -> key validation -> eligibility gate -> tx + listing row lock -> ownership/state checks -> existing idempotency lookup/replay/conflict/in_progress -> claim insert -> guarded renewal update -> exact response snapshot store -> mark succeeded -> commit).
- Duplicate-key race handling: 1062 on claim insert => rollback tx, reread by scope, classify replay/conflict/in-progress/anomaly.
- Failure path: rollback tx on renewal/update/persistence/exception; no permanent in-progress row left after rollback.
- `ListingRepository::mark_renewed()` strengthened guarded WHERE (id + broker owner + approved/published + expected previous expires_at + expected previous renewal_count).
- Focused PHPUnit-free PHP test script for renewal API/idempotency/rate limit/rollback scenarios (disposable temp MySQL DB, created/dropped).

What was **not** done (by design/owner constraint):
- Migration 0.4.0 **NOT** executed against live `nivas` / `nivas_marketplace`.
- Endpoint **NOT** enabled against live marketplace DB.
- No migration code/registry changes.
- No frontend/wp-config/WP core/Hostinger changes.
- No Git destructive operations.

## 2. Modified and created file inventory

### Modified (code)
- `backend/wordpress/wp-content/plugins/nivas-marketplace/includes/Services/ListingService.php`
  - Added idempotent renewal workflow and legacy non-idempotent compatibility path (legacy signature only; endpoint uses key).
  - Added rate limit, key validation, idempotency repo integration, tx orchestration, audit-safe error log on exception (no raw key).
- `backend/wordpress/wp-content/plugins/nivas-marketplace/includes/Repositories/ListingRepository.php`
  - Strengthened `mark_renewed()` guarded WHERE/signature.
- `backend/wordpress/wp-content/plugins/nivas-marketplace/includes/REST/BrokerListingController.php`
  - Added `POST /broker/listings/{id}/renew` route and `renew()` handler.
- `backend/wordpress/wp-content/plugins/nivas-marketplace/includes/Repositories/ListingRenewalIdempotencyRepository.php`
  - Fixed outcome precedence: **fingerprint mismatch returns conflict (`nivas_idempotency_key_conflict`) regardless of status**; in-progress conflict applies only when fingerprint matches.

### Created (test/report)
- `backend/wordpress/wp-content/plugins/nivas-marketplace/tests/phase-38-7c-2-1-broker-listing-renewal-api.php`
- `backend/docs/phase-38-7c-2-1-renewal-api-code-implementation-report.md` (this report)

### Not modified
- Migration classes/registry (`Migration_0_4_0`, `Migrations`, schema inspector, etc.)
- Frontend, wp-config, WP core, unrelated controllers/services.

## 3. API route and contract

### Route
- `POST /wp-json/nivas/v1/broker/listings/{id}/renew`
- Registered in `BrokerListingController::register_routes()` (controller already registered by `RestRegistrar`).

### Auth/permission
- `permission_callback`: logged in + `current_user_can('nivas_manage_own_account')` + `Nonce::verify_rest_request($request)` (same mutation pattern).
- Service enforces eligible broker mutation gate: profile exists, `email_verified_at` non-empty, `verification_status='verified'`, `account_status='active'` (generic 403 on denial).

### Request
- Path param: `id` (positive int).
- Header required: `Idempotency-Key` (header only).
- Body: must be empty / no business fields. Unknown body params rejected.
- Rejects `idempotency-key` / `idempotency_key` if supplied in query or body (`400 nivas_invalid_input`).
- Owner identity comes from authenticated WP user (`get_current_user_id()`), never request body.

### Responses
- Success (first renewal): `200` with:
  - `code`: `nivas_listing_renewed`
  - `message`: `Listing renewed.`
  - `data.listing`: sanitized own-listing DTO (no broker PII beyond existing DTO fields)
- Replay (same key + same fingerprint + succeeded): returns stored original response status/code/message/data (decoded from stored JSON snapshot); no renewal mutation.
- Errors (controlled): `400 nivas_invalid_input` (missing/invalid key, invalid id, unknown params), `401 nivas_unauthorized`, `403 nivas_forbidden` / nonce errors via existing permission pattern, `404 nivas_listing_not_found` (not found/not owner), `409 nivas_listing_not_renewable` / `nivas_idempotency_key_conflict` / `nivas_renewal_in_progress`, `429 nivas_rate_limited`, `500 nivas_listing_renew_failed` / `nivas_listing_renewal_idempotency_anomaly`.
- `Cache-Control: no-store` via existing `service_response()`/`SafeError` behavior.

## 4. Idempotency workflow

- Key source: HTTP header `Idempotency-Key` only.
- Validation/normalization: `RenewalIdempotency::normalize_key()` (string, no surrounding whitespace, length 16-128, `[A-Za-z0-9._:-]`). Invalid/missing => `400 nivas_invalid_input`.
- Storage: SHA-256 hash only (`idempotency_key_hash`); raw key never stored.
- Fingerprint: SHA-256 over canonical JSON `{operation:"renew_listing", broker_user_id, listing_id}`.
- Operation: `renew_listing`.
- Scope uniqueness (DB): `(broker_user_id, listing_id, operation, idempotency_key_hash)`.
- Existing row handling (tx + row lock): same fingerprint + succeeded => replay stored response; fingerprint mismatch => 409 conflict; same fingerprint in_progress => 409 in_progress.
- Claim insert: in_progress row with request hashes/fingerprint/timestamps.
- Success persistence: store `response_http_status`, `response_code`, deterministic JSON `response_json` (code/message/data only), mark succeeded with `completed_at`.
- Failed renewal/persistence/exception: rollback tx (removes claim + listing mutation).
- 1062 duplicate-key race: rollback tx, reread scope row, classify via repository outcome mapping.

## 5. Transaction and concurrency design

Atomic service workflow:
1. Auth/nonce/capability checked by controller permission callback.
2. Rate limit (per broker per minute).
3. Validate/normalize idempotency key (header only).
4. Validate listing id and build fingerprint.
5. Broker eligibility gate (verified email/business, active account).
6. Begin tx.
7. Lock listing row (`SELECT ... FOR UPDATE`).
8. Recheck ownership/state (`approved` + `published`) and expires_at validity.
9. Lookup existing idempotency row by scope (`SELECT ... FOR UPDATE`).
10. Replay/conflict/in-progress decision (no mutation on conflict/replay).
11. Insert in-progress idempotency claim.
12. Compute renewal (+720h; active extends from existing expires_at, expired extends from now UTC) and increment renewal_count once.
13. Guarded UPDATE (see §6).
14. Build sanitized success response DTO snapshot.
15. Persist response JSON and mark idempotency row succeeded.
16. Commit and return original response.

Concurrency/race notes:
- Row lock serializes same-listing renewals.
- Unique key prevents duplicate claim rows.
- 1062 handled by rollback+reread (no commit of partial state).
- No `SKIP LOCKED`/`NOWAIT` used (MySQL 5.7.24 compatible).

## 6. Guarded repository update

`ListingRepository::mark_renewed()` now requires and enforces:
- `id = %d`
- `broker_user_id = %d`
- `moderation_status='approved'`
- `publication_status='published'`
- `expires_at = %s` (expected previous)
- `renewal_count = %d` (expected previous)

Also updates `expires_at`, `renewal_count`, `last_renewed_at`, `updated_at` with prepared SQL. Success requires affected row > 0.

## 7. Rate-limit implementation

- Existing infrastructure used: `Nivas\Marketplace\Security\RateLimiter` (WP transient counter).
- Policy: **10 requests per authenticated broker per minute**.
- Implementation in service before key/tx: action key `broker_listing_renew_{broker_user_id}`; `RateLimiter::check(action, 10, 60)` then `RateLimiter::hit(action, 60)`.
- Identity: broker-specific (server-resolved broker user id). No client-controlled identity accepted.
- Storage mechanism: WordPress transients via `RateLimiter` (`set_transient/get_transient`), keyed by action + current WP user + hashed IP/salt inside `RateLimiter`.
- Over-limit response: `429 nivas_rate_limited` (`Too many requests. Please try again later.`).
- No raw idempotency keys or secrets logged.

## 8. Security measures

- Auth + capability + REST nonce for mutation endpoint.
- Server-side broker identity only (`get_current_user_id()`).
- Eligibility and ownership enforced server-side; non-owner returns 404.
- Idempotency key header-only; raw key not stored/logged.
- Prepared SQL in repositories.
- Input validation for id/listing params/body shape.
- No-store responses.
- Exception logging redacted/minimal (`listing_id`, `broker_user_id` only; no key/token/SQL).
- Guarded UPDATE prevents wrong-owner/state/stale-row renewal.

## 9. Test results (exact counts)

Environment note: MAMP MySQL 5.7.24 was available for temp-DB tests; disposable temp DBs were created and dropped by test scripts.

| Test | Result |
|---|---:|
| `php -l` `includes/Services/ListingService.php` | PASS (no syntax errors) |
| `php -l` `includes/Repositories/ListingRepository.php` | PASS (no syntax errors) |
| `php -l` `includes/REST/BrokerListingController.php` | PASS (no syntax errors) |
| `php -l` `tests/phase-38-7c-2-1-broker-listing-renewal-api.php` | PASS (no syntax errors) |
| `tests/phase-38-7c-2-1-broker-listing-renewal-api.php` (new, temp MySQL DB) | **81 passed, 0 failed, 0 skipped** |
| `tests/phase-38-7c-1-renewal-idempotency-contract.php` | **42 passed, 0 failed** |
| `tests/migration-0.1.0.php` | **70 passed, 0 failed** |
| `tests/migration-0.2.0.php` | **80 passed, 0 failed** |
| `tests/migration-0.3.0.php` | **40 passed, 0 failed** |
| `tests/migration-0.4.0.php` | **96 passed, 0 failed** |
| `tests/phase-38-3-listing-foundation.php` | **75 passed, 0 failed** |
| `tests/phase-38-4-broker-listing-routes.php` | **40 passed, 0 failed** |
| `tests/phase-38-5-broker-listing-revision-routes.php` | **28 passed, 0 failed** |
| `tests/phase-38-6-admin-listing-review-routes.php` | **43 passed, 0 failed** |
| `tests/phase-38-7a-broker-listing-withdraw-resubmit-routes.php` | **66 passed, 0 failed** |
| `tests/run.php` (Phase 28.1 foundation) | **135 passed, 1 failed** (pre-existing baseline mismatch: expects 3 migrations but registry now contains 4 including 0.4.0; not caused by this change) |

**Focused new-test total:** 81 passed, 0 failed, 0 skipped.  
**Relevant regression suites listed above (excluding pre-existing run.php baseline mismatch):** 581 passed, 0 failed.

## 10. Known limitations

- No live runtime smoke against real WordPress REST stack was run in this phase; tests use isolated stubs + disposable MySQL DB.
- True multi-process concurrent HTTP race not reproduced; 1062 handling verified by real duplicate-key insert + repository outcome/reread path and service transaction structure.
- `run.php` has a pre-existing baseline expectation (3 migrations) now outdated by existing 0.4.0 registration.
- Renewal endpoint should remain unavailable on live marketplace until Migration 0.4.0 is separately approved/applied/verified on real marketplace DB.
- Rate limiter uses WP transient storage (suitable for existing project pattern; not a distributed atomic counter).
- Stale in-progress rows are intentionally not auto-reclaimed (per design); only expected in crash-between-commit anomalies.

## 11. Explicit confirmation — live migration 0.4.0 NOT executed

**Confirmed:** Migration 0.4.0 was **NOT** executed against live `nivas` or `nivas_marketplace`. No live migration runner was used. Tests used disposable temp databases only (created and dropped).

## 12. Explicit confirmation — endpoint NOT enabled against live marketplace database

**Confirmed:** The renewal endpoint was implemented in code only and was **NOT** enabled/validated against the live marketplace database. No live DB migration/application was performed.

## 13. Explicit confirmation — no Hostinger access / no Git destructive operations

**Confirmed:** No Hostinger access. No git commit/push/reset/clean/stash/checkout/discard operations were performed. Existing dirty/untracked worktree changes were preserved. No wp-config/WP core/frontend unrelated files modified.
