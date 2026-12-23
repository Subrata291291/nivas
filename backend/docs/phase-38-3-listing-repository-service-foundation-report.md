# Phase 38.3 — Listing Repository & Service Foundation Report

**Status:** Complete (local foundation only). **No REST endpoints implemented. No DDL/migrations executed on live DB. No schema changes.**  
**Date:** 2026-12-22 (local)  
**Environment:** Local MAMP / WordPress + PHP plugin / PHP 8.2.14 / MySQL 5.7.24  
**WordPress DB:** `nivas` (global `$wpdb`)  
**Marketplace DB:** `nivas_marketplace` (dedicated connection)  
**Current migration:** `0.3.0` (verified by existing tests/preflight context; no migration run)

## 1. Executive summary

Implemented the Phase 38.3 Listing Management backend foundation: dedicated listing and listing-revision repositories, a reusable listing service, eligibility/ownership/lifecycle/renewal helpers, public/own DTO mappers, search-input validation foundation, and the dedicated `nivas_review_listings` capability registration. The foundation follows the approved Phase 38.2 decisions and existing 0.2.0 schema.

No listing REST endpoints, no frontend changes, no wp-config/core changes, no DDL, and no live migration execution were performed.

## 2. Preflight and worktree state

- Project root confirmed: `C:\Users\ASUS\Desktop\nivas`.
- `git status --short` inspected before and after changes. Existing modified/untracked files were preserved.
- Pre-existing modified tracked files remained: `includes/Config/Capabilities.php`, `includes/Database/DedicatedWpdb.php`, `includes/Database/Migrations.php`, `includes/Database/Repository.php`, `includes/Installer.php`, `includes/REST/AbstractController.php`, `includes/REST/RestRegistrar.php`, `src/components/seller-dashboard/SellerBrokerOverview.tsx`, `src/components/seller-dashboard/SellerBrokerPanels.tsx`, `src/data/sellerBrokerDashboard.ts`.
- No git commit/push/reset/clean/stash/checkout performed.

## 3. Schema and vocabulary findings

### Schema (actual 0.2.0, migration 0.3.0 environment)
- `nivas_listing` exists with approved fields: owner FK `broker_user_id -> nivas_broker_profile.broker_user_id` (RESTRICT), `moderation_status` ENUM('pending','approved','rejected'), `publication_status` ENUM('unpublished','published','withdrawn'), `published_at`, `expires_at`, `renewal_count`, `last_renewed_at`, `details_json`, scalar location/content fields, timestamps.
- `nivas_listing_revision` exists with `listing_id` FK RESTRICT, `revision_payload` JSON, status ENUM('pending','approved','rejected'), `pending_key` generated virtual unique (`uq_listing_one_pending`), decision metadata.
- No `draft`, `suspended`, or `archived` status exists. No `transaction_type` column exists. No `bedrooms`/`carpet_area` scalar columns exist.

### Vocabulary / blocker (documented, no invented values)
- **Property type:** schema is `VARCHAR(60)`; Phase 27 marks controlled vocabulary as assumption/unresolved. No canonical allowlist implemented (constant left empty with explicit owner-approval note). Structural validation only (non-empty, max 60, no control chars).
- **Transaction type:** no schema column in `nivas_listing`; Phase 27 does not define a canonical listing transaction_type field. **Not implemented as a validated field**; requires owner-approved schema/contract decision before implementation.
- **Currency:** `INR` enforced (matches schema default / Phase 27 assumption).
- **Bedrooms/city/area/approx_map_cell/details_json keys:** no canonical schema-defined allowlist. `approx_map_cell` validated structurally (max 32, safe charset). `details_json` validated as JSON object/array encoded string with size bound; keys not whitelisted because canonical list not approved.

## 4. Files created

- `backend/wordpress/wp-content/plugins/nivas-marketplace/includes/Repositories/ListingRepository.php`
- `backend/wordpress/wp-content/plugins/nivas-marketplace/includes/Repositories/ListingRevisionRepository.php`
- `backend/wordpress/wp-content/plugins/nivas-marketplace/includes/Services/ListingService.php`
- `backend/wordpress/wp-content/plugins/nivas-marketplace/tests/phase-38-3-listing-foundation.php`
- `backend/docs/phase-38-3-listing-repository-service-foundation-report.md` (this report)

## 5. Files modified

- `backend/wordpress/wp-content/plugins/nivas-marketplace/includes/Config/Capabilities.php` — added `nivas_review_listings` capability assigned to `administrator` only (idempotent registration model preserved).

No other existing source files modified.

## 6. Listing Repository design

`ListingRepository` (dedicated marketplace DB, extends base `Repository`):
- Create listing (allowlisted columns only).
- Find by ID, find by ID for update (`FOR UPDATE`), find by ID+broker owner.
- List broker-owned listings (bounded limit/offset).
- Update pending/unpublished content (owner + pending/unpublished constrained).
- Controlled state transitions: mark approved (pending/unpublished only), mark rejected, mark withdrawn, mark resubmitted, apply revision payload (content fields only), mark renewed.
- `resubmit_with_content()` performs controlled rejected->pending transition with content update in one SQL statement.
- All SQL uses prepared statements / wpdb prepared updates. No global `$wpdb`. No arbitrary column updates.

## 7. Revision Repository design

`ListingRevisionRepository`:
- Create revision (allowlisted fields).
- Find by ID / find by ID for update.
- Find current pending revision for listing.
- List revisions for listing.
- Mark approved/rejected with pending-state guard.
- Relies on existing `uq_listing_one_pending` DB uniqueness; service also pre-checks for clear conflict response.

## 8. Listing Service design

`ListingService` orchestrates repos and enforces rules:
- `create_listing()`: requires eligible broker mutation gate; normalizes/validates input; creates pending/unpublished listing with null published_at/expires_at.
- `get_own_listing()` / `list_own_listings()`: ownership-scoped read access checks (separate from mutation; requires active account + email verified + existing profile ownership).
- `submit_revision()`: approved/published listings only; owner-only; no live content mutation; blocks when pending revision exists; stores full normalized snapshot payload JSON.
- `withdraw_listing()`: owner + eligible mutation; only unpublished/published -> withdrawn.
- `resubmit_rejected_listing()`: owner + eligible mutation; rejected/unpublished only; tx + row lock + controlled content+state update.
- `renew_listing()`: owner + eligible mutation; approved/published only; tx + row lock; computes new expiry; increments renewal_count; sets last_renewed_at; preserves published_at.
- Validation/DTO/search helpers included (see sections 11-13).

No REST controllers/endpoints added.

## 9. Eligibility and ownership checks

- Mutation eligibility (binding): profile exists, `email_verified_at` not empty, `verification_status === 'verified'`, `account_status === 'active'`. Otherwise 403 generic denial.
- Owner read access: authenticated id required, profile must exist and belong to owner (lookup by owner id), account must be active and email verified. Cross-owner reads return not-found/forbidden as appropriate (no cross-owner data leak; owner lookup uses broker_user_id constraint).
- Broker ID always from trusted argument (intended to be WP current user at controller layer); never client-supplied owner field accepted.

## 10. Lifecycle validation

Implemented/guarded by schema-compatible transitions:
- Create -> pending/unpublished.
- Pending/unpublished can be withdrawn.
- Approved/published can receive revision (pending revision row) but live content remains unchanged.
- Rejected/unpublished can be resubmitted -> pending/unpublished (controlled).
- Approved/published can be renewed (time extension only).
- Invalid transitions return 409.
- No draft/suspended/archived enum values introduced.
- Expiry is treated as time-derived (`is_expired` helper); no status mutation.

Not implemented (deferred to endpoint/admin phases): admin approve/reject service methods for listing/revision decisions, public listing query service, revision cancel workflow.

## 11. Renewal calculation

Pure static helpers:
- `calculate_initial_expires_at(published_at)` = published_at + 720 hours.
- `calculate_renewal_expires_at(current_expires_at, now_utc)`: if active (`expires_at > now`) extend from `expires_at`; if expired extend from `now`. Exactly 720 hours.
- `is_expired(expires_at, now_utc)`.
- `renew_listing()` updates `expires_at`, `renewal_count`, `last_renewed_at`, `updated_at`; preserves `published_at`.

## 12. Admin capability

- Added `nivas_review_listings` to `Capabilities::CAPABILITIES` assigned to `administrator` only.
- Broker roles not granted. Existing `nivas_review_broker_profile_changes` preserved.
- Registration remains idempotent through existing `Capabilities::register()` mechanism.
- Future admin listing review controllers should require logged-in admin + `current_user_can('nivas_review_listings')` + REST nonce for writes (same pattern as broker profile review controller).

## 13. Public DTO

`public_listing_dto()` returns allowlisted fields only: id, title, description, property_type, city, area_locality, approx_map_cell, price_minor_units, currency_code, details_json, published_at, expires_at, derived `expired`, `broker_display_name` (from agency_name/display name when provided).

Never exposed: broker_user_id, broker phone/email, exact address/coordinates, moderation rejection reason, internal revision payload/admin metadata.

`own_listing_dto()` includes owner-safe operational fields (including moderation/publication state and rejection reason for owner visibility) but no secrets/tokens.

## 14. Search/pagination foundation

`validate_public_search_input()` enforces:
- allowed keys only (`page,per_page,sort,city,area_locality,property_type,min_price,max_price,q,include_expired`)
- `per_page` max 50, page >=1
- sort whitelist (`published_at_desc`, `published_at_asc`, `price_asc`, `price_desc`)
- scalar-only filters; rejects unknown keys
- basic length/range checks
- no arbitrary SQL, no JSON filtering

No public search endpoint implemented.

## 15. Tests and results

New isolated test: `backend/wordpress/wp-content/plugins/nivas-marketplace/tests/phase-38-3-listing-foundation.php`

Cases covered:
1. Repository create/find/ownership (cross-owner hidden, not-found).
2. Service create listing sets pending/unpublished and null published_at/expires_at.
3. Eligibility matrix for mutation (verified+active+email verified allowed; unverified email, pending, rejected, suspended, deactivated denied).
4. Revision submission preserves approved content and enforces one pending revision.
5. Cross-owner access blocked (read/revision) and content unchanged.
6. Lifecycle: withdraw and rejected resubmission.
7. Renewal calculation/apply (active extends from expires_at; expired extends from now; +720h; published_at preserved; renewal_count increments).
8. DTO/search validation (no private fields leaked; expired derived; bad sort/per_page/unknown filter rejected; valid input accepted).
9. Capability registration shape (`nivas_review_listings` exists, admin only, broker not granted, existing broker-review cap preserved).

Result: **PASS — 52 assertions, 0 failed**.

## 16. Regression results

Required existing isolated suites (temp DBs only):
- `tests/phase-37-3-account.php`: **PASS — 54 passed, 0 failed**
- `tests/phase-37-2-registration.php`: **PASS — 44 passed, 0 failed**
- `tests/migration-0.3.0.php`: **PASS — 40 passed, 0 failed**
- `tests/phase-37-1-recovery.php`: **PASS — 34 passed, 0 failed**

## 17. Schema impact

- **No schema change.**
- **No migration created/executed.**
- **No DDL executed on live DB.** (Isolated tests created/dropped temporary MySQL databases only, consistent with existing test pattern.)
- Existing 0.2.0 listing/revision tables and 0.3.0 migration state treated as authoritative.

## 18. Blockers and limitations

- **Property type canonical allowlist not approved/defined** in schema or Phase 27; implementation enforces structural validation only (no invented values).
- **Transaction type has no schema column** and no approved vocabulary; not implemented.
- **Bedrooms/carpet/searchable details_json keys** not promoted to scalar indexed columns; JSON search not implemented (by design).
- Admin approve/reject listing/revision service methods and endpoints are deferred to Phase 38.4+.
- Public listing query endpoint/service (DB query with broker-eligibility join) deferred.
- Own-listing read access was implemented conservatively (active + email verified + ownership). Owner may confirm whether pending-verification brokers should have read-only own-listing access.
- Renewal cooldown/max-renewal/idempotency policy not enforced (no approved rule; current implementation allows valid renewal requests).
- No live WordPress runtime smoke executed in this phase (foundation-only; isolated tests used).

## 19. Git status preservation

- Existing dirty worktree preserved.
- No commit, push, reset, clean, stash, or checkout.
- New files were added only as requested Phase 38.3 deliverables/tests.

## 20. Next-phase recommendation

Proceed to **Phase 38.4** (broker listing create/list/get REST endpoints) only after owner confirms:
1. property_type canonical allowlist (or explicit "structural validation only" for MVP),
2. transaction_type handling (defer or schema decision),
3. own-listing read eligibility for pending-verification brokers,
4. renewal cooldown/idempotency rule.

Phase 38.4 should reuse this foundation, add controllers/routes with nonce/capability/eligibility checks, and keep public/admin endpoints separate per approved contract.
