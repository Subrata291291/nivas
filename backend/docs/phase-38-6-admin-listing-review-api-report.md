# Phase 38.6 — Admin Listing Review & Approval API Report

**Date:** 2026-12-22 (local)  
**Status:** Phase 38.6 implementation + isolated tests complete (local scope). No deploy. Awaiting owner review before Phase 38.7/38.8.  
**Environment:** Local MAMP / WordPress + PHP plugin / PHP 8.2.14 / MySQL 5.7.24 (mysqli)  
**WP DB:** `nivas` | **Marketplace DB:** `nivas_marketplace` (dedicated connection) | **Migration:** `0.3.0` (not run/rerun) | **REST namespace:** `/wp-json/nivas/v1/`

## 1. Executive summary

Phase 38.6 implements admin listing review APIs only: review queue/list, owner-independent detail, initial pending-listing approve/reject, and pending-revision approve/reject for approved/published listings. Implementation reuses existing Phase 38.3 foundation (`ListingService`, `ListingRepository`, `ListingRevisionRepository`) and existing REST/capability/nonce patterns. No schema/DDL/migration changes were made. No broker withdrawal/resubmission/renewal/public search/frontend/transaction_type work was added.

One implementation defect was found during Phase 38.6 test execution (`mark_rejected` revision SQL placeholder/arg mismatch) and fixed; Phase 38.6 tests then passed. Required regressions passed.

## 2. Routes implemented

Registered in `includes/REST/RestRegistrar.php` via `AdminListingReviewController`:

| Method | Route | Purpose |
|---|---|---|
| GET | `/wp-json/nivas/v1/admin/listings` | Admin review queue/list (bounded pagination, whitelisted status filter) |
| GET | `/wp-json/nivas/v1/admin/listings/{id}` | Admin owner-independent listing detail + pending revision (if any) |
| POST | `/wp-json/nivas/v1/admin/listings/{id}/approve` | Approve initial pending listing OR approve pending revision (state-driven) |
| POST | `/wp-json/nivas/v1/admin/listings/{id}/reject` | Reject initial pending listing OR reject pending revision (state-driven; reason required) |

No extra routes invented. Revision history/current-pending dedicated broker/admin routes remain not implemented (Phase 38.5 ambiguity; blocked pending owner route clarification).

## 3. Capability and authorization

- Read permission (`list_listings`, `get_listing`): authenticated WP user + `current_user_can('nivas_review_listings')`; anonymous/unauthenticated denied; broker denied.
- Write permission (`approve`, `reject`): authenticated WP user + `current_user_can('nivas_review_listings')` + valid WP REST nonce (`X-WP-Nonce`, action `wp_rest`) via existing `Nonce::verify_rest_request()`.
- Dedicated capability used: `nivas_review_listings` (already present in `Config/Capabilities.php`; admin-only). `nivas_manage_platform` is **not** substituted.
- Unrelated existing capabilities/role mappings preserved (no capability removal/rename).

## 4. Review queue behavior

`GET /admin/listings` (`ListingService::admin_list_listings()` / `ListingRepository::list_for_admin_review()`):

- Default queue returns listings needing review: pending initial listings (`moderation_status='pending'` AND `publication_status='unpublished'`) OR listings with a pending revision (`EXISTS` pending row in `nivas_listing_revision`).
- Whitelisted `status` filter values: empty (default review queue), `pending_initial`, `pending_revision`, `approved`, `rejected`, `published`, `withdrawn`. Unknown status => 400.
- Pagination bounded: `page >= 1`, `per_page` default 20, max 50. Invalid pagination => 400.
- Unknown query params rejected (400).
- Stable ordering: `updated_at DESC, id DESC`.
- Uses dedicated marketplace DB connection/repository prepared SQL.
- Returns controlled admin DTO list items (no raw DB row exposure). Includes `pending_revision_count` when present.

## 5. Detail behavior

`GET /admin/listings/{id}` (`ListingService::admin_get_listing()`):

- Validates positive integer ID.
- Owner-independent lookup by listing ID (`find_by_id`).
- Returns 404 when not found.
- Returns controlled admin listing DTO (`admin_listing_dto`).
- Includes `pending_revision` summary/payload only when a pending revision exists (`admin_revision_dto(..., include_payload=true)`), for moderation review.
- No auth secrets/tokens/passwords/token hashes/internal DB credentials/raw DB objects exposed.

## 6. Initial approval workflow

`POST /admin/listings/{id}/approve` on pending initial listing (`moderation_status='pending'`, `publication_status='unpublished'`):

- Admin auth + `nivas_review_listings` + nonce required.
- Transaction started; listing row locked with `SELECT ... FOR UPDATE`.
- Validates listing is in approvable initial state.
- Re-validates stored listing payload through existing `normalize_listing_input()` before approval (rejects invalid state/content with 409).
- Sets `moderation_status='approved'`, `moderation_decided_at=now UTC`, `moderation_decided_by_user_id=admin`, clears rejection reason.
- Sets `publication_status='published'`, `published_at=now UTC`, `expires_at = published_at + 720 hours` (UTC `Y-m-d H:i:s.u` via existing `UtcTimestamp`/`DateInterval('PT720H')`).
- Preserves broker ownership/listing identity.
- Atomic guarded UPDATE (`WHERE moderation_status='pending' AND publication_status='unpublished'`) prevents duplicate/concurrent approval; duplicate/invalid transition returns 409.
- Commits only after successful state change.

## 7. Initial rejection workflow

`POST /admin/listings/{id}/reject` on pending initial listing:

- Admin auth + `nivas_review_listings` + nonce required.
- Requires non-empty `reason` (accepts `reason` or `rejection_reason` body key; sanitized/bounded to 500 chars). Missing reason => 400.
- Transaction + `SELECT ... FOR UPDATE` on listing.
- Verifies pending/unpublished initial state.
- Stores rejection decision using existing schema fields only: `moderation_status='rejected'`, `moderation_decided_at`, `moderation_decided_by_user_id`, `moderation_rejection_reason`; keeps `publication_status='unpublished'`.
- Preserves submitted listing content; does **not** set `published_at`/`expires_at`.
- Atomic guarded UPDATE prevents duplicate/invalid transition (409).

## 8. Revision approval workflow

`POST /admin/listings/{id}/approve` when listing is `approved/published` and has a pending revision:

- Transaction + lock listing row (`SELECT ... FOR UPDATE`), then lock pending revision row (`SELECT ... FOR UPDATE`) for same listing.
- Verifies parent listing is approved/published and pending revision exists; verifies revision belongs to listing.
- Decodes and validates revision payload via existing `normalize_listing_input()` (invalid payload => 409, no public content mutation).
- Applies revision payload to live listing content fields only (`title, description, property_type, city, area_locality, approx_map_cell, price_minor_units, currency_code, details_json`) and updates `updated_at`.
- Preserves listing identity/ownership/publication/moderation/publication timestamps (`published_at`, `expires_at`, `renewal_count`, `last_renewed_at` unchanged by this path).
- Marks revision `approved` with `decided_at`/`decided_by_user_id`; keeps revision history row.
- Commits only after both apply + revision status update succeed; on failure rolls back (no partial public-content mutation).
- Duplicate approval rejected (pending revision no longer found / guarded update affects 0 rows => 409).

## 9. Revision rejection workflow

`POST /admin/listings/{id}/reject` when listing is `approved/published` and has a pending revision:

- Transaction + lock listing row, then lock pending revision row.
- Requires rejection reason.
- Marks revision `rejected` using existing schema fields (`status`, `decided_at`, `decided_by_user_id`, `rejection_reason`).
- Preserves existing approved public listing content (no listing content update).
- Preserves revision history row.
- Duplicate/invalid rejection returns 409.

## 10. Transaction/concurrency handling

- Initial approve/reject: transaction + listing `SELECT ... FOR UPDATE` + guarded WHERE-state UPDATE.
- Revision approve: transaction + listing lock then pending-revision lock (consistent order: listing, then revision) + payload validation before apply + guarded revision status UPDATE.
- Revision reject: transaction + listing lock then pending-revision lock + guarded revision status UPDATE.
- Affected-row checks used for state transitions; failures return 409/500 as appropriate and roll back.
- No partial public-content mutation on revision approval failure (apply and revision mark both required before commit).
- No bypass of DB uniqueness constraints (`uq_listing_one_pending` remains intact; no schema change).

**Runtime limitation:** true concurrent race testing (parallel HTTP/process contention) was **not** executed. Tests are sequential isolated-temp-DB checks covering transaction/locking code paths and duplicate-decision protection, not real multi-process race timing.

## 11. DTO/privacy controls

- Admin DTOs are explicit (`ListingService::admin_listing_dto()`, `admin_revision_dto()`).
- Exposed moderation fields are limited to review-needed data: listing state/timestamps/ownership id, moderation decision metadata, rejection reason, pending revision count/summary, and revision payload only for admin detail/review responses where included.
- Not exposed: passwords, auth tokens, email verification token hashes, internal DB credentials, raw DB objects, unrelated sensitive broker account data.
- Broker/listing contact-private fields remain governed by existing listing DTO rules; no public endpoint added.

## 12. Files created/modified

**Phase 38.6 code (created/modified in this phase scope):**
- `backend/wordpress/wp-content/plugins/nivas-marketplace/includes/REST/AdminListingReviewController.php` *(new)* — admin listing queue/detail/approve/reject routes + capability/nonce/param validation.
- `backend/wordpress/wp-content/plugins/nivas-marketplace/includes/REST/RestRegistrar.php` *(modified, pre-existing dirty file)* — registered `AdminListingReviewController`.
- `backend/wordpress/wp-content/plugins/nivas-marketplace/includes/Services/ListingService.php` *(modified, pre-existing dirty file)* — admin list/detail/approve/reject service methods + admin DTO/helpers.
- `backend/wordpress/wp-content/plugins/nivas-marketplace/includes/Repositories/ListingRepository.php` *(modified, pre-existing dirty file)* — admin review queue query (`list_for_admin_review`).
- `backend/wordpress/wp-content/plugins/nivas-marketplace/includes/Repositories/ListingRevisionRepository.php` *(modified, pre-existing dirty file)* — `find_pending_for_listing_for_update()`; fixed missing `rejection_reason` arg in `mark_rejected()` discovered during 38.6 test.

**Phase 38.6 test/report (new):**
- `backend/wordpress/wp-content/plugins/nivas-marketplace/tests/phase-38-6-admin-listing-review-routes.php` *(new)*
- `backend/docs/phase-38-6-admin-listing-review-api-report.md` *(this report)*

**No unrelated files modified. No existing dirty/untracked worktree files removed/reverted.**

## 13. Tests and results

**Phase 38.6 test script:** `tests/phase-38-6-admin-listing-review-routes.php` (synthetic data only; temp MySQL DB created/dropped; WP REST stubs).

Covered:
- Authorization: admin with `nivas_review_listings` allowed; broker denied; anonymous denied; invalid nonce denied for write; capability presence check.
- Queue/detail: pending initial listing appears; pending revision discoverable; detail returns pending revision; no password/token_hash leakage in JSON.
- Initial approval: valid pending listing approved; moderation/publication states correct; `published_at` UTC set; `expires_at` exactly 720 hours after publish; ownership preserved; duplicate approval rejected.
- Initial rejection: valid pending listing rejected; rejection reason stored (existing schema field); listing remains unpublished; `published_at`/`expires_at` remain NULL; duplicate rejection rejected.
- Revision approval/rejection: pending revision rejected keeps live content unchanged and preserves history; new revision approved applies payload only after successful approval path; ownership preserved; still published; duplicate revision approval rejected.

**Result:** `RESULT passed=43 failed=0` (after one fix: missing rejection_reason arg in `ListingRevisionRepository::mark_rejected()`).

## 14. Regression results

All passed (isolated temp DB test scripts):

| Test | Result |
|---|---|
| `tests/phase-38-5-broker-listing-revision-routes.php` | PASS (28/0) |
| `tests/phase-38-4-broker-listing-routes.php` | PASS (40/0) |
| `tests/phase-38-3-listing-foundation.php` | PASS (75/0) |
| `tests/phase-37-3-account.php` | PASS (54/0) |
| `tests/phase-37-2-registration.php` | PASS (44/0) |
| `tests/migration-0.3.0.php` | PASS (40/0) |
| `tests/phase-37-1-recovery.php` | PASS (34/0) |

## 15. Schema impact

- **No schema changes.**
- **No DDL.**
- **No migration created/executed.**
- **No destructive DB operations.**
- Existing `nivas_listing` / `nivas_listing_revision` schema and constraints used as-is (including `uq_listing_one_pending`).

## 16. Remaining blockers

- **Renewal endpoint exposure/idempotency:** blocked until durable idempotency schema/contract is owner-approved (no in-memory-only claim; no DDL this phase).
- **`transaction_type`:** deferred (no schema column / approved vocabulary).
- **Revision history/current-pending dedicated REST routes:** not implemented; Phase 38.2 matrix ambiguous/not specified (owner clarification required before inventing routes).
- **Broker withdrawal/resubmission/renewal APIs:** out of scope for 38.6.
- **Public listing search/detail/frontend:** out of scope.

## 17. Runtime limitations

- No true parallel/concurrent race test was run; transaction/row-lock behavior is covered by sequential isolated-DB tests and guarded UPDATE checks only.
- No real HTTP WordPress runtime smoke for these new admin listing routes in this phase (isolated PHPUnit-less PHP harness with WP stubs).
- No production email/SMS/OTP/WhatsApp/voice OTP behavior involved.
- No live MAMP marketplace data modified by tests (temp DBs created/dropped).
- Existing Phase 37.4 runtime limitations remain (no real browser cookie-jar E2E, stale `tests/wp-integration.php`, no forced WP email-sync failure injection).

## 18. Git worktree preservation

- No `git commit`, `push`, `reset`, `clean`, `stash`, or `checkout` performed.
- All pre-existing dirty/untracked worktree files were preserved.
- Worktree remains dirty after Phase 38.6 changes (pre-existing modified tracked files plus pre-existing/new Phase 37/38 untracked files and this phase's code/test/report additions).

## 19. Next-phase recommendation

**Recommend owner review of Phase 38.6 before continuing.**

Next implementation candidate (only after review): **Phase 38.7** broker withdraw/rejected-resubmission flow *if* owner confirms the exact route/transition contract (Phase 38.2 has proposed mappings but resubmission/withdraw route details need confirmation where ambiguous). Do **not** start renewal endpoint exposure before durable idempotency is owner-approved; do **not** add `transaction_type` or schema changes.
