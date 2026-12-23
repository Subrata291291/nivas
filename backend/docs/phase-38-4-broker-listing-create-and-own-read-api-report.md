# Phase 38.4 — Broker Listing Creation & Own Listing Read API Report

**Status:** Complete (local implementation + isolated tests). **No schema/DDL/migration changes.**  
**Date:** 2026-12-22 (local)  
**Environment:** Local MAMP / WordPress + PHP plugin / PHP 8.2.14 / MySQL 5.7.24  
**WordPress DB:** `nivas` (global `$wpdb`)  
**Marketplace DB:** `nivas_marketplace` (dedicated connection)  
**Current migration:** `0.3.0` (unchanged)

## 1. Executive summary

Implemented the three Phase 38.4 broker listing REST endpoints using the existing Phase 38.3 foundation (`ListingService`, `ListingRepository`, `ListingRevisionRepository`) without rebuilding foundation logic.

Delivered:
- `POST /wp-json/nivas/v1/broker/listings` (create + immediate submit for review)
- `GET /wp-json/nivas/v1/broker/listings` (own listings list)
- `GET /wp-json/nivas/v1/broker/listings/{id}` (own listing detail)

Routes are registered through the existing `RestRegistrar`/`AbstractController` pattern. Controller is thin; business rules remain in `ListingService`.

## 2. Routes implemented

| Method | Route | Handler | Permission callback |
|---|---|---|---|
| POST | `/nivas/v1/broker/listings` | `BrokerListingController::create()` | `auth_broker_mutation_permission()` (logged in + `nivas_manage_own_account` + REST nonce) |
| GET | `/nivas/v1/broker/listings` | `BrokerListingController::list_own()` | `auth_broker_read_permission()` (logged in + `nivas_view_own_account`) |
| GET | `/nivas/v1/broker/listings/{id}` | `BrokerListingController::get_own()` | `auth_broker_read_permission()` (logged in + `nivas_view_own_account`) |

## 3. Authentication and authorization

### Create (mutation)
- Requires authenticated WP user.
- Requires `nivas_manage_own_account` capability.
- Requires valid WP REST nonce for cookie-authenticated request (`Nonce::verify_rest_request()`).
- Service enforces strict broker mutation eligibility: `email_verified_at IS NOT NULL` AND `verification_status='verified'` AND `account_status='active'`.
- Broker owner resolved from `get_current_user_id()` only.

### List/get own (read)
- Requires authenticated WP user.
- Requires `nivas_view_own_account` capability.
- Service enforces own-listing read policy (Phase 38.3.2 Decision 1): active account + existing broker profile + server-side ownership scoping. Email verification and business verification are not required for own-listing reads.
- Deactivated accounts denied.
- Cross-owner access denied.

## 4. Creation behavior

- Uses `ListingService::create_listing()` (no duplicated business rules in controller).
- Immediate submission (no draft-first behavior).
- Initial state: `moderation_status='pending'`, `publication_status='unpublished'`.
- `published_at = null`, `expires_at = null`.
- No automatic publish.
- No `transaction_type` field accepted/exposed.
- Request body does not accept authority fields: `broker_id`, `broker_user_id`, `published_at`, `expires_at`, moderation/publication status, internal revision fields are ignored/not used.
- Canonical property_type enforced (exact case-sensitive): `apartment`, `independent_house`, `villa`, `plot`, `commercial`.
- Controlled validation errors; no raw SQL/exception leakage.

## 5. Own-listing read behavior

- `GET /broker/listings` returns only listings owned by authenticated broker via `ListingService::list_own_listings()`.
- `GET /broker/listings/{id}` uses owner-scoped lookup via `ListingService::get_own_listing()` / repository owner-bound query.
- Cross-owner ID returns controlled not-found (404) to avoid existence disclosure.
- Invalid/non-positive IDs rejected (400/route validation).
- Active unverified-email / active business-pending brokers can read own listings (per Decision 1). Deactivated brokers denied.

## 6. DTO and privacy controls

- Responses use service DTOs (`own_listing_dto` / revision summary DTO) wrapped in existing `{code,message,data}` envelope.
- No raw DB rows returned by controller.
- No broker phone/email/office address/token/sync private profile fields exposed by listing DTO.
- Public DTO method exists in service for future public endpoints; not used by these broker routes.

## 7. Pagination validation

- `GET /broker/listings` accepts only `page` and `per_page`.
- Defaults: page 1, per_page 20.
- Bounds: page >=1, per_page 1..50.
- Unknown query params rejected (400).
- No arbitrary sort/filter/SQL fields.

## 8. Files created and modified

**Created:**
- `backend/wordpress/wp-content/plugins/nivas-marketplace/includes/REST/BrokerListingController.php`
- `backend/wordpress/wp-content/plugins/nivas-marketplace/tests/phase-38-4-broker-listing-routes.php`
- `backend/docs/phase-38-4-broker-listing-create-and-own-read-api-report.md`

**Modified:**
- `backend/wordpress/wp-content/plugins/nivas-marketplace/includes/REST/RestRegistrar.php` (registered `BrokerListingController` only)

**Not modified:** ListingService/Repository foundation logic (except prior 38.3.2 already completed), broker auth/account controllers, admin controllers, frontend, wp-config, core, migrations.

## 9. Tests and results

**New test:** `backend/wordpress/wp-content/plugins/nivas-marketplace/tests/phase-38-4-broker-listing-routes.php`  
**Result:** PASS — **40 passed, 0 failed**.

Covered:
- Route registration for POST/GET/GET-by-id.
- Valid eligible create => 201, pending/unpublished, null published_at/expires_at, owner server-side.
- Anonymous/non-broker capability rejected; invalid/missing nonce rejected; ineligible broker create denied.
- Invalid property type rejected; missing required field rejected.
- Broker owner ID/status/published_at spoofing ignored.
- List own returns only owned listings; active unverified and active business-pending can read own list; deactivated denied; per_page max/unknown params rejected.
- Get own: owner can read; cross-owner returns 404; active unverified can read own; deactivated denied; nonexistent 404; invalid id 400.
- Private fields not leaked in response.

## 10. Regression results

Isolated temp-DB suites (no live DDL/migration):
- `tests/phase-38-3-listing-foundation.php`: **PASS — 75 passed, 0 failed**
- `tests/phase-37-3-account.php`: **PASS — 54 passed, 0 failed**
- `tests/phase-37-2-registration.php`: **PASS — 44 passed, 0 failed**
- `tests/migration-0.3.0.php`: **PASS — 40 passed, 0 failed**
- `tests/phase-37-1-recovery.php`: **PASS — 34 passed, 0 failed**

## 11. Schema impact

- **No schema change.**
- **No DDL.**
- **No migration created or executed.**
- No live database data modified.

## 12. Security findings

- Owner identity comes from authenticated WP user (`get_current_user_id()`), not request body.
- Create requires capability + nonce + service-side strict broker eligibility.
- Read requires capability + service-side active-account/ownership checks.
- Cross-owner reads return 404 (no existence disclosure).
- Unknown list params rejected; per_page bounded to 50.
- Property type canonical allowlist enforced; invalid inputs rejected.
- No raw DB rows / SQL errors / private broker profile fields leaked.

Residual notes (not new): isolated tests stub WP REST classes; full WP HTTP runtime smoke (real REST dispatch/cookie nonce) remains recommended before production exposure.

## 13. Remaining blockers

- Renewal endpoint blocked until durable idempotency schema/contract is owner-approved (Phase 38.3.1).
- `transaction_type` deferred (no schema column/approved vocabulary).
- Listing update/revision/withdraw/resubmit/admin/public endpoints not implemented (out of scope).
- No live WordPress REST runtime smoke in this phase.

## 14. Git worktree preservation

- Existing dirty worktree preserved.
- No git commit/push/reset/clean/stash/checkout performed.
- Pre-existing modified/untracked files were not reverted.
- Only Phase 38.4 files were added/modified as reported.

## 15. Next-phase recommendation

Proceed to **Phase 38.5** (broker listing update/revision/withdraw/resubmit flows as approved) only after owner review, using existing service/repo foundation and same auth/nonce/ownership/eligibility patterns. Do not implement renewal API until durable idempotency is owner-approved and migrated.
