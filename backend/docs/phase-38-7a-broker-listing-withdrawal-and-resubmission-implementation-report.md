# Phase 38.7A — Broker Listing Withdrawal & Rejected Listing Resubmission Implementation Report

**Date:** 2026-12-22 (local)  
**Status:** Phase 38.7A implemented and locally verified (isolated tests + local WP runtime smoke). No renewal/idempotency work. Awaiting owner review.  
**Environment:** Local MAMP / WordPress + PHP plugin / PHP 8.2.14 / MySQL 5.7.24  
**WP root:** `C:\MAMP\htdocs\nivas` | **Project root:** `C:\Users\ASUS\Desktop\nivas`  
**WP DB:** `nivas` | **Marketplace DB:** `nivas_marketplace` (dedicated connection) | **Migration:** `0.3.0` (unchanged) | **REST namespace:** `/wp-json/nivas/v1/`

## 1. Executive summary

Implemented Phase 38.7A only: broker listing withdrawal and rejected-listing resubmission REST endpoints, with transaction/row-lock hardening and binding Phase 38.7.1 rule alignment. Also added an admin-review guard so pending revision approve/reject is blocked when the parent listing is withdrawn (revision preserved unchanged).

No renewal endpoint, no durable idempotency table/claim logic, no schema/DDL/migration changes.

## 2. Files changed

**Code (Phase 38.7A scope):**
- `backend/wordpress/wp-content/plugins/nivas-marketplace/includes/REST/BrokerListingController.php` — added `POST /broker/listings/{id}/withdraw` and `POST /broker/listings/{id}/submit` routes/handlers.
- `backend/wordpress/wp-content/plugins/nivas-marketplace/includes/Services/ListingService.php` — hardened `withdraw_listing()` (tx + `SELECT ... FOR UPDATE`, exact allowed-state check, binding 409s); added explicit withdrawn-parent guard in admin approve/reject revision paths.
- `backend/wordpress/wp-content/plugins/nivas-marketplace/includes/Repositories/ListingRepository.php` — tightened `mark_withdrawn()` guarded WHERE to allowed states only (`pending/unpublished` or `approved/published`).

**Tests/report:**
- `backend/wordpress/wp-content/plugins/nivas-marketplace/tests/phase-38-7a-broker-listing-withdraw-resubmit-routes.php` (new)
- `backend/docs/phase-38-7a-broker-listing-withdrawal-and-resubmission-implementation-report.md` (this report)

**No unrelated files modified. Existing dirty/untracked worktree files preserved.**

## 3. New/updated REST routes

| Method | Route | Auth | Purpose |
|---|---|---|---|
| POST | `/wp-json/nivas/v1/broker/listings/{id}/withdraw` | logged-in broker + `nivas_manage_own_account` + WP REST nonce + server-side eligible-broker mutation gate | Withdraw own listing (allowed states only) |
| POST | `/wp-json/nivas/v1/broker/listings/{id}/submit` | logged-in broker + `nivas_manage_own_account` + WP REST nonce + server-side eligible-broker mutation gate | Resubmit rejected/unpublished listing with full validated payload |

Existing routes unchanged.

## 4. Authorization and eligibility behavior

- Broker identity resolved from authenticated WP user (`get_current_user_id()`); no client broker/listing owner ID trusted.
- Permission callbacks: `nivas_view_own_account` for reads (existing), `nivas_manage_own_account` + valid WP REST nonce for mutations.
- Service enforces eligible broker mutation gate: broker profile exists, `email_verified_at IS NOT NULL`, `verification_status='verified'`, `account_status='active'` (generic 403 `nivas_forbidden`).
- Non-owner listing access/mutation returns 404 `nivas_listing_not_found` (no existence leak).
- Admin revision review endpoints keep existing `nivas_review_listings` + nonce enforcement.

## 5. Withdrawal state handling

Binding rules implemented:
- Allowed only: `moderation_status='pending' AND publication_status='unpublished'` OR `moderation_status='approved' AND publication_status='published'`.
- Disallowed (409 `nivas_listing_invalid_transition`): `rejected/unpublished`, already withdrawn, unsupported/invalid state combinations.
- On success: sets `publication_status='withdrawn'`, updates `updated_at` (UTC). Preserves moderation status/decision fields, content, ownership, `published_at`, `expires_at`, `renewal_count`, `last_renewed_at`, `created_at`.
- No row deletion.

This aligns the prior foundation behavior (which previously allowed unpublished generically) with Phase 38.7.1 Decision 1.

## 6. Pending revision preservation and Admin blocking

- Withdrawal does **not** modify/delete/approve/reject pending revision rows; pending revision remains preserved with existing status/history.
- `ListingService::admin_approve_listing()` and `admin_reject_listing()` now explicitly block when parent listing `publication_status='withdrawn'` (after tx + listing row lock): returns 409 `nivas_listing_invalid_transition`, rolls back, no revision/listing mutation.
- Existing normal admin review for non-withdrawn listings remains intact (regression test PASS).

## 7. Resubmission behavior

- Endpoint: `POST /broker/listings/{id}/submit` (binding path).
- Allowed only for `moderation_status='rejected' AND publication_status='unpublished'`. Withdrawn/pending/approved-published/unsupported => 409.
- Request payload validated with existing `normalize_listing_input()` (full editable payload).
- Tx + `SELECT ... FOR UPDATE`; ownership/state rechecked after lock; guarded update.
- Success sets: `moderation_status='pending'`, `publication_status='unpublished'`, clears `moderation_decided_at`, `moderation_decided_by_user_id`, `moderation_rejection_reason`, updates `updated_at` UTC. Updates editable content fields only.
- Preserves listing ID, broker ownership, `created_at`, `published_at`, `expires_at`, `renewal_count`, `last_renewed_at`.
- No new listing row; no revision row. Listing returns to normal admin initial-review queue.

## 8. Transaction and row-lock implementation

- `withdraw_listing()`: begin tx -> lock listing row `FOR UPDATE` -> verify owner + exact allowed state -> guarded `mark_withdrawn()` update -> commit/rollback.
- `resubmit_rejected_listing()`: existing tx + `FOR UPDATE` retained; ownership/state rechecked under lock; guarded `resubmit_with_content()` update.
- `mark_withdrawn()`: guarded WHERE includes owner + exact allowed state combinations.
- Admin approve/reject: existing tx/locks retained; withdrawn-parent guard added inside tx before revision mutation.
- Duplicate/concurrent-safe behavior (sequentially verified): second withdraw/resubmit after state change returns 409; no second mutation/partial apply.

## 9. Test results (exact counts)

**Phase 38.7A new test:** `tests/phase-38-7a-broker-listing-withdraw-resubmit-routes.php`  
- `RESULT passed=66 failed=0`

Coverage includes: route registration; withdraw pending/approved; pending revision preserved on withdraw; rejected withdraw disallowed; already withdrawn 409; unsupported state 409; non-owner 404; ineligible broker 403; invalid nonce denied; admin approve/reject blocked for withdrawn parent and revision/listing unchanged; resubmission happy path (fields cleared, ID/ownership/timestamps/counters preserved, no revision row); invalid payload rejected; withdrawn/pending/approved resubmission disallowed; non-owner/ineligible resubmit denied; duplicate resubmit/withdraw rejected; guarded failure/state-race safety.

**Regressions (all PASS):**

| Test | Result |
|---|---|
| `tests/phase-38-6-admin-listing-review-routes.php` | PASS (43/0) |
| `tests/phase-38-5-broker-listing-revision-routes.php` | PASS (28/0) |
| `tests/phase-38-4-broker-listing-routes.php` | PASS (40/0) |
| `tests/phase-38-3-listing-foundation.php` | PASS (75/0) |
| `tests/phase-37-3-account.php` | PASS (54/0) |
| `tests/phase-37-2-registration.php` | PASS (44/0) |
| `tests/migration-0.3.0.php` | PASS (40/0) |
| `tests/phase-37-1-recovery.php` | PASS (34/0) |

## 10. Runtime smoke results and limitations

Local MAMP/WP runtime smoke executed via WP bootstrap + REST dispatch (synthetic data only): **PASS (12/0)**.

Verified:
- Routes registered: `/broker/listings/{id}/withdraw`, `/broker/listings/{id}/submit`.
- Pending listing withdraw returned 200 and moved to withdrawn.
- Rejected listing resubmit returned 200, moved to pending/unpublished, cleared rejection decision fields, updated content.
- Withdrawn listing resubmission returned 409.
- Rejected listing withdrawal returned 409.

Cleanup: synthetic WP users/profile/listings deleted and verified absent (synthetic IDs recorded in smoke output: WP users 145,146; broker profile 146; listings 6,7,8; no revisions).

Limitations:
- No true parallel HTTP race test (sequential duplicate checks only).
- No real browser cookie-jar E2E; used WP REST dispatch with real nonce/capability checks.
- No production email/OTP; no genuine account/listing modification.

## 11. Database and migration state

- No DB schema changes.
- No DDL.
- No migrations created/executed.
- No migration history changes.
- Migration version remains `0.3.0`.
- No destructive DB operations; smoke used only scoped deletes of its synthetic rows.

## 12. Confirmation of no frontend/WP core/wp-config changes

- No React/frontend files changed in this phase.
- No WordPress core files changed.
- No `wp-config.php` changed.
- Global `$wpdb` / WP DB connection not modified; marketplace operations use dedicated marketplace DB connection.

## 13. Confirmation that existing dirty worktree changes were preserved

- No `git commit`, `push`, `reset`, `clean`, `stash`, or `checkout` performed.
- Pre-existing modified/untracked dirty worktree files were preserved.

## 14. Remaining risks or limitations

- True concurrent race behavior not runtime-proven (tx+row-lock+guarded updates are in place).
- Withdrawal blocks admin revision decisions for withdrawn parents (per binding design) but does not auto-reject preserved pending revision rows; this is intentional.
- Renewal endpoint/durable idempotency remain out of scope and blocked until migration 0.4.0 is separately approved/applied/verified per design.
- Public listing search/detail and frontend listing lifecycle UI remain out of scope.

**Next step (recommendation):** owner review of Phase 38.7A before Phase 38.7B/38.7C. Do not start renewal idempotency implementation or migration 0.4.0 execution in this phase.