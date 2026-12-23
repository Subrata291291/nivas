# Phase 38.6.1 — Local WordPress Runtime Smoke & Admin Listing Review Acceptance Report

**Date:** 2026-12-22 (local)  
**Status:** Runtime smoke complete (local MAMP). Acceptance PASS for tested Phase 38.6 scope. No deploy. Awaiting owner review before Phase 38.7/38.8.  
**Environment:** Local MAMP / WordPress + PHP plugin / PHP 8.2.14 / MySQL 5.7.24  
**WP URL:** `http://localhost/nivas/` (reachable)  
**WP DB:** `nivas` | **Marketplace DB:** `nivas_marketplace` | **Migration:** `0.3.0` | **REST namespace:** `/wp-json/nivas/v1/`

## 1. Executive summary

Phase 38.6 admin listing review routes were runtime-smoked on local WordPress (MAMP) using synthetic WP users and synthetic marketplace rows only. Route registration, capability/nonce authorization, initial listing approve/reject, revision approve/reject, DB integrity checks, and cleanup verification all passed. No schema/DDL/migration changes were made. No genuine accounts/listings were modified. No production email/OTP was sent.

A first smoke-script execution hit a test-script bind_param bug before creating marketplace rows; its synthetic WP users/profile were cleaned up immediately (verified). The corrected smoke run passed (55/55) and cleaned up all synthetic records (verified absent).

## 2. Preflight findings

- Project root confirmed: `C:\Users\ASUS\Desktop\nivas`.
- `git status --short` preserved (dirty worktree; no cleanup/reset/stash/checkout). Pre-existing modified tracked files unchanged; pre-existing/untracked Phase 37/38 files remain.
- MAMP PHP available: `C:\MAMP\bin\php\php8.2.14\php.exe`.
- WordPress available: `C:\MAMP\htdocs\nivas\wp-load.php`; `http://localhost/nivas/` returned HTTP OK.
- Migration version confirmed (read-only): `nivas_marketplace_db_version=0.3.0`; history option contains `0.1.0, 0.2.0, 0.3.0`.
- Marketplace tables present (read-only): `nivas_broker_email_verification`, `nivas_broker_profile`, `nivas_broker_profile_change_request`, `nivas_listing`, `nivas_listing_revision` (expected set present; includes existing change-request table).
- No migrations run.

## 3. Route registration

Verified via WP REST server after bootstrap (`rest_get_server()->get_routes()`):

| Route | Method | Registered | Handler count |
|---|---|---:|---:|
| `/nivas/v1/admin/listings` | GET | Yes | 1 |
| `/nivas/v1/admin/listings/(?P<id>\d+)` | GET | Yes | 1 |
| `/nivas/v1/admin/listings/(?P<id>\d+)/approve` | POST | Yes | 1 |
| `/nivas/v1/admin/listings/(?P<id>\d+)/reject` | POST | Yes | 1 |

No duplicate route registration observed (single handler per route). An initial false-positive duplicate count (2) in the first smoke attempt was caused by a test-script `rest_api_init` double-dispatch; the script was corrected to guard on `did_action('rest_api_init')` and rerun.

## 4. Authorization results

| Check | Result |
|---|---|
| Anonymous GET `/admin/listings` | 401 denied |
| Authenticated broker (synthetic) GET `/admin/listings` | 403 denied |
| Authenticated admin without `nivas_review_listings` (synthetic, cap filtered for test user only) | 403 denied |
| Authenticated admin with `nivas_review_listings` + valid `X-WP-Nonce` (wp_rest) GET `/admin/listings` | 200 allowed |
| Invalid REST nonce on POST approve | 403 denied |
| Valid WP cookie-auth context (wp_set_current_user) + valid REST nonce on POST approve | 200 allowed |
| `nivas_manage_platform` alone substitutes for `nivas_review_listings` | No (`has_manage_platform=true`, `has_review=false` => denied) |

Notes: no real user capabilities were persistently changed. The "admin without capability" case used a synthetic administrator user plus a runtime-only `user_has_cap` filter scoped to that synthetic user ID. No real browser cookie jar was used (CLI WP bootstrap + REST dispatch); see limitations.

## 5. Initial approval results

Synthetic pending/unpublished listing (broker-owned synthetic profile):

- Admin queue (`GET /admin/listings?status=pending_initial`) contained listing: PASS.
- Admin detail (`GET /admin/listings/{id}`) returned listing: PASS (200).
- Approve (`POST /admin/listings/{id}/approve`) returned 200: PASS.
- State became `moderation_status=approved`, `publication_status=published`: PASS.
- `published_at` set (UTC parseable): `2026-12-22 17:20:21.658772` (runtime value).
- `expires_at = published_at + 720 hours`: PASS (`2027-01-21 17:20:21.658772`, delta 720h).
- Owner unchanged (synthetic broker user id): PASS.
- Duplicate approval: 409 rejected (controlled conflict): PASS.

## 6. Initial rejection results

Separate synthetic pending listing:

- Admin detail: PASS.
- Reject with valid reason (`Synthetic smoke rejection reason`): 200 PASS.
- State became `moderation_status=rejected`, `publication_status=unpublished`: PASS.
- Rejection reason stored correctly in existing schema field: PASS.
- `published_at` and `expires_at` remained NULL: PASS.
- Duplicate rejection: 409 rejected: PASS.

## 7. Revision approval results

Synthetic approved/published listing with one pending revision (payload changed title/city/area/price/details):

- Admin detail showed pending revision: PASS.
- Approve revision: 200 PASS.
- Revision row became `approved`: PASS.
- Approved revision payload applied to live listing content (title/city/area): PASS.
- `published_at` unchanged: PASS (`2026-01-01 00:00:00.000000`).
- `expires_at` unchanged: PASS (`2026-01-31 00:00:00.000000`).
- Listing ownership unchanged: PASS.
- Revision history preserved (row count >=1): PASS.
- Repeated approval rejected safely: 409 PASS.

## 8. Revision rejection results

Separate synthetic approved/published listing with one pending revision:

- Reject revision with valid reason: 200 PASS.
- Revision became `rejected` and reason stored: PASS.
- Original approved listing content unchanged: PASS.
- Publication timestamps unchanged: PASS.
- Revision history preserved: PASS.
- Repeated rejection rejected safely: 409 PASS.

## 9. Database integrity findings

Read-only/controlled checks after workflows (synthetic scope only):

- No pending revisions left for synthetic test listings after approve/reject flows: PASS (0).
- No cross-owner changes on synthetic listings: PASS.
- No orphan synthetic revision rows after cleanup: PASS (0 remaining).
- No unintended broker profile changes detected for synthetic profile (existed before cleanup; removed only by scoped cleanup).
- No unintended WP user changes (synthetic users created/removed only).
- No partial public-content update observed in revision-rejection case.

## 10. Cleanup verification

Synthetic-only, dependency-aware cleanup performed (no truncation, no broad deletes):

- Deleted: 2 revision rows (by synthetic listing IDs), 5 listing rows (by synthetic listing IDs + owner constraint), 1 broker profile row (by synthetic broker_user_id + synthetic email), 3 WP users (synthetic logins only).
- Verification: remaining listings=0, revisions=0, profiles=0, users=0 for synthetic IDs.

Synthetic IDs (audit):
- WP users: 142, 143, 144 (deleted)
- Broker profile broker_user_id: 144 (deleted)
- Listing IDs: 1,2,3,4,5 (deleted; local temp rows created during this smoke run)
- Revision listing IDs: 4,5 (deleted)

First failed script attempt (test-script bug) created WP users 139,140,141 and broker_profile 141 before failing; these were immediately cleaned up and verified absent.

## 11. Regression results

All PASS (isolated temp-DB test scripts; no live migrations):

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

## 12. Concurrency limitations

- No true parallel/concurrent race was executed.
- Runtime smoke verified sequential duplicate-approval/rejection protection (409 on repeated action) and code paths that use transactions + `SELECT ... FOR UPDATE` + guarded state updates.
- Remaining gap: real multi-process contention/timing (two admins approving/rejecting same pending listing/revision simultaneously over HTTP) not runtime-proven.
- No locking code weakened/removed.

## 13. Files created/modified

**Created by this phase (report only in repo):**
- `backend/docs/phase-38-6-1-local-admin-listing-runtime-smoke-report.md`

**Temporary smoke scripts (outside repo, cleaned up):**
- `C:\Users\ASUS\AppData\Local\Temp\opencode\phase_38_6_1_runtime_smoke.php` (and small preflight/cleanup helpers) — temp only.

**No plugin source code modified. No existing worktree files reverted.**

## 14. Schema impact

- No schema changes.
- No DDL.
- No migration creation/execution.
- No destructive DB operations (only scoped deletes of synthetic test rows created by this smoke).

## 15. Git worktree preservation

- No `git commit`, `push`, `reset`, `clean`, `stash`, or `checkout` performed.
- Existing dirty/untracked worktree preserved.

## 16. Final acceptance recommendation

**Acceptance: PASS (local runtime smoke scope).**

Phase 38.6 admin listing review/approval API is runtime-verified on local MAMP for the tested scenarios (route registration, auth/capability/nonce, initial approve/reject, revision approve/reject, cleanup). Remaining gaps are non-blocking but real: no true parallel race runtime test, no real browser cookie-jar E2E.

Recommend owner review before Phase 38.7/38.8. Do not start Phase 38.7/38.8 in this phase.
