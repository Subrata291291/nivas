# Phase 38.5 — Broker Listing Update & Revision API Report

**Status:** Complete for approved PATCH contract (local implementation + isolated tests). **No schema/DDL/migration changes.**  
**Date:** 2026-12-22 (local)  
**Environment:** Local MAMP / WordPress + PHP plugin / PHP 8.2.14 / MySQL 5.7.24  
**WordPress DB:** `nivas` (global `$wpdb`)  
**Marketplace DB:** `nivas_marketplace` (dedicated connection)  
**Current migration:** `0.3.0` (unchanged)

## 1. Executive summary

Implemented the approved Phase 38.5 broker listing update/revision mutation route using existing foundation services/repositories and the existing `BrokerListingController`/REST registration pattern.

Delivered:
- `PATCH /wp-json/nivas/v1/broker/listings/{id}` (owner-scoped, nonce-protected, strict mutation eligibility)

Behavior:
- **Pending/unpublished listing:** direct content update allowed (controlled editable fields only).
- **Approved/published listing:** revision submission only; live approved content remains unchanged; one pending revision enforced.
- **Other states:** rejected with controlled conflict.

**Contract ambiguity (stopped per instructions):** Phase 38.2 contract matrix does not define explicit routes for "listing revision history" or "current pending revision". Phase 38.5 prompt requested them, but also required stopping if route is not clearly specified. No revision-history/current-pending REST routes were invented.

## 2. Routes and methods implemented

| Method | Route | Handler | Permission callback |
|---|---|---|---|
| PATCH | `/nivas/v1/broker/listings/{id}` | `BrokerListingController::update_own()` | `auth_broker_mutation_permission()` (logged in + `nivas_manage_own_account` + REST nonce) |

Existing Phase 38.4 routes remain registered unchanged.

## 3. Pending listing update behavior

- Applies only when listing is `moderation_status='pending'` and `publication_status='unpublished'` (owner-scoped, locked row).
- Validates/normalizes allowed fields via `ListingService::normalize_listing_input()`.
- Updates only allowed content fields (`title,description,property_type,city,area_locality,approx_map_cell,price_minor_units,currency_code,details_json`).
- Does not accept/ apply owner ID, moderation fields, publication fields, published_at, expires_at, or internal metadata.
- Returns updated own-listing DTO.

## 4. Approved listing revision behavior

- Applies only when listing is `moderation_status='approved'` and `publication_status='published'`.
- Direct public-content mutation prohibited.
- Creates `nivas_listing_revision` row with normalized full snapshot payload (`revision_payload` JSON) and optional `revision_notes`.
- Existing live listing content remains unchanged until admin approval.
- One pending revision per listing enforced by existing `uq_listing_one_pending` + service precheck/conflict handling.
- Duplicate pending revision returns controlled 409.

## 5. Revision history behavior

**Not implemented as REST route (contract ambiguity).** No approved Phase 38.2 route was specified for revision history. Existing repository/service foundation can list revisions internally (`ListingRevisionRepository::list_for_listing()`), but no endpoint was exposed.

## 6. Current pending revision behavior

**Not implemented as dedicated REST route (contract ambiguity).** No approved Phase 38.2 route was specified. `ListingService::get_own_listing()` already includes `pending_revision` summary when present (existing Phase 38.3/38.4 behavior), which provides owner-scoped visibility without inventing a new route.

## 7. Authentication and authorization

- PATCH requires authenticated WP user, `nivas_manage_own_account`, and valid REST nonce.
- Service requires strict mutation eligibility: `email_verified_at IS NOT NULL` + `verification_status='verified'` + `account_status='active'`.
- Ownership resolved from authenticated WP user; cross-owner access denied (404).
- No client-supplied broker IDs trusted.

## 8. Ownership and concurrency controls

- Owner-scoped lookup/update (`find_by_id_for_broker`, owner-bound update WHERE clauses).
- `update_own_listing()` uses transaction + `SELECT ... FOR UPDATE` for pending direct updates.
- Revision submission uses existing revision repository insert and unique pending-key constraint; duplicate pending revision handled safely.
- No SQL exceptions exposed.

## 9. DTO/privacy controls

- Controller returns existing controlled service response/DTO shapes.
- No raw DB rows exposed.
- No private broker contact/token/sync fields exposed.
- Revision DTO returns limited fields (id, listing_id, status, submitted/decided timestamps, rejection_reason, revision_notes) for owner-scoped service responses.

## 10. Files created and modified

**Created:**
- `backend/wordpress/wp-content/plugins/nivas-marketplace/tests/phase-38-5-broker-listing-revision-routes.php`
- `backend/docs/phase-38-5-broker-listing-update-and-revision-api-report.md`

**Modified:**
- `backend/wordpress/wp-content/plugins/nivas-marketplace/includes/REST/BrokerListingController.php` (added PATCH route/handler)
- `backend/wordpress/wp-content/plugins/nivas-marketplace/includes/Services/ListingService.php` (added `update_own_listing()` orchestration)

**Not modified:** repositories (existing methods reused), schema/migrations, frontend, wp-config, core, unrelated broker-management endpoints.

## 11. Test results

**New test:** `backend/wordpress/wp-content/plugins/nivas-marketplace/tests/phase-38-5-broker-listing-revision-routes.php`  
**Result:** PASS — **28 passed, 0 failed**.

Covered:
- PATCH route registration.
- Eligible owner pending listing update success; protected fields (moderation/publication/published_at/expires_at/owner) unchanged.
- Cross-owner update denied (404); ineligible broker denied (403); invalid property type rejected (400); rejected-state direct update rejected (409) and content unchanged.
- Approved/published PATCH creates pending revision (201), preserves live content/published_at/expires_at.
- Duplicate pending revision rejected (409); cross-owner revision denied (404); invalid payload handled safely.
- Confirmed no invented revision-history/current-pending routes registered.

## 12. Regression results

Isolated temp-DB suites (no live DDL/migration):
- `tests/phase-38-4-broker-listing-routes.php`: **PASS — 40 passed, 0 failed**
- `tests/phase-38-3-listing-foundation.php`: **PASS — 75 passed, 0 failed**
- `tests/phase-37-3-account.php`: **PASS — 54 passed, 0 failed**
- `tests/phase-37-2-registration.php`: **PASS — 44 passed, 0 failed**
- `tests/migration-0.3.0.php`: **PASS — 40 passed, 0 failed**
- `tests/phase-37-1-recovery.php`: **PASS — 34 passed, 0 failed**

## 13. Schema impact

- **No schema change.**
- **No DDL.**
- **No migration created or executed.**
- No live database data modified.

## 14. Remaining blockers

- **Revision history / current pending revision REST routes not specified in Phase 38.2 matrix**; owner clarification required before exposing dedicated endpoints.
- Renewal API remains blocked until durable idempotency schema/contract is owner-approved.
- `transaction_type` deferred (no schema column/approved vocabulary).
- Withdraw/resubmit endpoints, admin listing review endpoints, and public listing endpoints remain out of scope for this phase.

## 15. Git worktree preservation

- Existing dirty worktree preserved.
- No git commit/push/reset/clean/stash/checkout performed.
- Pre-existing modified/untracked files not reverted.
- Only Phase 38.5 files were added/modified as reported.

## 16. Next-phase recommendation

Before Phase 38.6, owner should clarify the exact approved routes for revision history and current pending revision (or confirm they are intentionally deferred because `GET /broker/listings/{id}` already returns pending revision summary). Then proceed with Phase 38.6 only for approved admin/withdraw/resubmit scope per contract; keep renewal blocked until idempotency is owner-approved.
