# Phase 37.3.4 — Broker Account Security & Lifecycle Implementation Report

**Status:** IMPLEMENTATION COMPLETE (local code + isolated tests). No live DDL. No migration run/rerun. No Git commit/push.  
**Date:** 2026-12-22 (local)  
**Scope:** Binding Decisions A-H implemented for broker login, shared eligibility guard, session invalidation, reactivation, admin approval concurrency, email-sync recovery, password-reset contract, and input validation hardening. Phase 38 not started.

## 1. Executive summary

Phase 37.3.4 implemented the owner-approved broker account security/lifecycle hardening on top of the existing Phase 37.2/37.3 code. The work adds broker login and public reactivation endpoints, enforces server-side broker eligibility on protected broker actions, invalidates sessions on the approved lifecycle/security events, hardens admin profile-change approval with marketplace transactions + row locks and post-commit WP email sync, adds an idempotent admin email-sync retry path, and tightens reset/validation handling. Existing Phase 37.2/37.3 isolated regressions were updated/kept passing (37.2: 44/0, 37.3: 54/0). Migration 0.3.0 and Phase 37.1 recovery regressions also pass.

## 2. Approved decisions implemented (binding)

| Decision | Implementation |
|---|---|
| A. Login eligibility | Login allowed only when `email_verified_at IS NOT NULL` AND `verification_status='verified'` (schema enum; see §15) AND `account_status='active'`. All other combinations denied with generic non-enumerating `401 nivas_auth_invalid` / "Authentication failed." |
| B. Deactivation/session security | `deactivate_own_account()` invalidates all broker sessions (`WP_Session_Tokens::destroy_all` + clears current auth cookie). Every protected broker service action checks eligibility server-side via `require_eligible_broker()`. Ineligible/deactivated sessions are blocked (`403 nivas_account_not_eligible`) and sessions invalidated. No listing rows mutated. |
| C. Reactivation timestamps | `reactivate()` preserves original `deactivated_at`, sets/updates `reactivated_at` on every successful reactivation, never clears `deactivated_at`. Schema gate passed preflight: `reactivated_at` exists in live `nivas_broker_profile`; no DDL/migration. |
| D. Admin approval concurrency | `admin_approve_change_request()` and `admin_reject_change_request()` use marketplace transaction (`START TRANSACTION`/`COMMIT`/`ROLLBACK`) and `SELECT ... FOR UPDATE` on change-request row (and profile row for approve). WP email sync runs after marketplace commit. No distributed cross-DB transaction. |
| E. Email sync recovery | Marketplace email remains authoritative. Sync failures recorded via `wp_email_sync_status/attempts/last_attempt_at`. Added idempotent admin retry path (`POST /admin/broker-profile-change-requests/{id}/retry-email-sync`) that rechecks marketplace/approved state, skips when already synced, retries WP update safely, and invalidates sessions on successful sync. No scheduler/DDL. |
| F. Session invalidation scope | Password change: invalidates all sessions. Password reset confirm: invalidates all sessions. Reactivation: requires fresh login (no auto-login) and invalidates stale sessions. Admin suspension/rejection: no such broker-status endpoint exists in codebase (profile-change reject does not change broker eligibility); guard remains ready (any ineligibility on protected request invalidates sessions). Email-change approval: invalidates all broker sessions when approved email change affects auth identity (including on sync failure/pending). |
| G. Password reset confirm contract | Accepts either `login` or `email` (exactly one required; both/missing rejected generically). Email is normalized and resolved to WP user safely; resolved WP login passed to WP-native `check_password_reset_key()`. Generic invalid/expired response preserved. No account-existence leak. WP-native `check_password_reset_key()`/`reset_password()` only. No custom reset-token storage. |
| H. Input validation hardening | Added control-char rejection, max-length bounds, and type-safe string handling for identifiers/tokens/text fields; kept existing EmailNormalizer/PhoneNormalizer/SQL prepared statements. Passwords validated for length 8..128, confirmation match, control chars, strength, not-equal-to-identity. Reject reason/agency/address validated (non-empty, max length, no control chars). Public endpoints bound identifier/password lengths. |

## 3. Endpoints added or modified

| Method | Path | Change |
|---|---|---|
| POST | `/nivas/v1/broker/auth/login` | **Added**. Public. Accepts `identifier` (email or normalized phone) plus optional `login`/`email` aliases and `password`. WP-native auth (`wp_authenticate`), rate-limited, generic denial, eligibility gate (Decision A), sets WP auth cookie and returns fresh REST nonce + public profile on success. |
| POST | `/nivas/v1/broker/account/reactivate` | **Added**. Public. Identifier+password per Phase 36 Decision 3. Generic failures, rate-limited, no auto-login, preserves `deactivated_at`, sets/updates `reactivated_at`, invalidates stale sessions, no listing-row mutation. |
| POST | `/nivas/v1/broker/auth/logout` | Existing; still registered. Logout remains possible for authenticated broker session (no eligibility gate in service); permission still requires logged-in + broker cap + nonce. |
| GET | `/nivas/v1/broker/me` | Existing; now blocked for ineligible/deactivated broker by server-side eligibility guard. |
| GET/PATCH | `/nivas/v1/broker/profile` | Existing; protected by eligibility guard. |
| POST | `/nivas/v1/broker/profile/change-requests` | Existing; protected by eligibility guard + validation hardening. |
| GET | `/nivas/v1/broker/profile/change-requests/current` | Existing; protected by eligibility guard. |
| POST | `/nivas/v1/broker/password/change` | Existing; protected by eligibility guard; invalidates all sessions on success. |
| POST | `/nivas/v1/broker/password/reset/request` | Existing; generic anti-enumeration preserved. |
| POST | `/nivas/v1/broker/password/reset/confirm` | Existing; now enforces exactly-one identifier (`login` or `email`), resolves email safely, generic invalid/expired errors, invalidates sessions on success. |
| POST | `/nivas/v1/broker/account/deactivate` | Existing; protected by eligibility guard; invalidates all sessions on success; idempotent already-deactivated response preserved. |
| POST | `/nivas/v1/admin/broker-profile-change-requests/{id}/retry-email-sync` | **Added**. Admin nonce+cap protected. Idempotent WP email sync retry for approved email-change requests. |

## 4. Shared authorization/eligibility guard changes

- Added `BrokerAccountService::require_eligible_broker()` (server-side): resolves marketplace profile by trusted WP user ID; requires `email_verified_at` non-empty, `verification_status==='verified'` (schema enum), `account_status==='active'`; on ineligible state invalidates sessions and returns `403 nivas_account_not_eligible`.
- Applied to protected broker service actions: `me/get_profile`, `change_password`, `submit_profile_change_request`, `get_current_change_request`, and `deactivate_own_account` (with idempotent already-deactivated handling).
- `logout()` does **not** apply eligibility gate (allows authenticated broker to clear session even if ineligible); controller still requires login+capability+nonce.
- Controllers still enforce WP auth/capability/nonce; service enforces marketplace eligibility (defense in depth). No client-supplied broker IDs trusted.
- Admin routes remain separately protected by `nivas_review_broker_profile_changes` + nonce for writes.

## 5. Session invalidation implementation

- Uses WP-native `WP_Session_Tokens::get_instance($user_id)->destroy_all()` when available; clears current auth cookie for current user (`wp_clear_auth_cookie()`).
- Triggered on: deactivation success; password change success; password reset confirm success; reactivation success; admin-approved email change affecting auth identity (on both sync success and sync failure path); any protected-request ineligible guard hit.
- No unrelated admin/customer session invalidation: calls are scoped to the target broker user ID only.

## 6. Reactivation timestamp/schema status

- **Schema gate:** PASSED preflight (read-only). `reactivated_at` exists in live `nivas_marketplace.nivas_broker_profile`.
- No DDL. No migration created/modified/run.
- `BrokerProfileRepository::reactivate()` updates only `account_status='active'`, `reactivated_at=now`, `updated_at=now` WHERE `broker_user_id=? AND account_status='deactivated'`; it does not touch `deactivated_at` and does not touch listing rows.

## 7. Admin transaction and concurrency strategy

- `admin_approve_change_request()`: `begin_transaction()`; `SELECT ... FOR UPDATE` change request row; verify pending; `SELECT ... FOR UPDATE` broker profile row; recheck uniqueness (marketplace email/phone and WP email conflict); apply profile fields and set `wp_email_sync_status='pending'` when email changes; `mark_decided(... WHERE status='pending')`; `commit()`; only then attempt WP email sync; record sync result; invalidate sessions for email-change approval.
- `admin_reject_change_request()`: transaction + `SELECT ... FOR UPDATE` + pending check + atomic mark_decided + commit.
- On internal exception: rollback and safe 500.
- Compatible with MySQL 5.7.24/InnoDB (used by existing temp-DB test harness and live MySQL 5.7.24 environment).

## 8. Email sync retry implementation / blocker

- Implemented admin retry endpoint + `admin_retry_email_sync()` service method.
- Idempotent behavior: requires approved request with requested_email; confirms marketplace email still matches approved request; if WP email already matches, marks synced (idempotent) and returns success; otherwise retries `wp_update_user()` with conflict check.
- Marketplace email remains authoritative; no rollback of committed marketplace approval.
- Sync attempts/last_attempt/status recorded (`wp_email_sync_status`, `wp_email_sync_attempts`, `wp_email_sync_last_attempt_at`).
- Retry scope is manual/admin (no scheduler). Bounded-attempts/backoff scheduler not added because no approved persistent schedule/DDL; current mechanism is safe and idempotent.
- **Blocked/not implemented:** automatic scheduled retry/backoff queue (would require approved scheduler/ops mechanism; no DDL added).

## 9. Input validation changes

- Added string input bounding (`max 1024` default in controllers, explicit bounds in service) and control-char rejection for identifiers/tokens/text fields.
- Password validation: required for flows, 8..128 chars, confirmation match, control chars rejected, strength check (`>=3` classes) and not equal to identity.
- Reset confirm: token length/control-char checked; exactly one identifier (`login` or `email`); email normalized via `EmailNormalizer`; login sanitized via `sanitize_user`; generic invalid/expired on bad identifier/token.
- Profile change request: trims/bounds input; validates agency_name/office_address (1..190 / 1..500, no control chars); keeps existing email/phone normalization and uniqueness checks.
- Admin rejection reason: required, 1..500, no control chars.
- SQL safety unchanged: prepared statements/repository helpers remain used.

## 10. Password reset contract changes

- `POST /broker/password/reset/confirm` now accepts `login` OR `email` (not both, not neither). If email supplied, it is normalized and resolved to WP user; resolved WP login passed to `check_password_reset_key($token,$login)`. `reset_password()` remains WP-native. Generic invalid/expired response used for bad/missing/conflicting identifier or bad token. No account-existence leak.

## 11. Test results

Focused Phase 37.3.4 tests added/updated in `tests/phase-37-3-account.php` (isolated temp MySQL DB, WP stubs): **54 assertions passed, 0 failed**.

New/updated coverage includes:
- login eligibility matrix (approved+verified+active allowed; unverified/pending/rejected/suspended/deactivated denied generically; unknown denied generically; wrong password generic; phone identifier login)
- reset confirm accepts email alias and rejects both identifiers generically
- reactivation success, wrong password generic, active/rejected cannot reactivate, `deactivated_at` preserved, `reactivated_at` set
- deactivation invalidates sessions and deactivated broker blocked from protected `me`
- admin approval email change invalidates sessions and email-sync retry idempotent success

Phase 37.2 regression: `tests/phase-37-2-registration.php` — **44 assertions passed, 0 failed**.

## 12. Regression results

- `tests/phase-37-2-registration.php`: PASS (44/0)
- `tests/phase-37-3-account.php`: PASS (54/0)
- `tests/migration-0.3.0.php`: PASS (40/0)
- `tests/phase-37-1-recovery.php`: PASS (34/0)

Not run (stale/unsafe for this phase): `tests/wp-integration.php` (known stale for 0.3.0 live state per prior handoff; not modified). No live migration/DDL executed.

## 13. Files changed

Code (modified):
- `backend/wordpress/wp-content/plugins/nivas-marketplace/includes/Services/BrokerAccountService.php`
- `backend/wordpress/wp-content/plugins/nivas-marketplace/includes/REST/BrokerAuthController.php`
- `backend/wordpress/wp-content/plugins/nivas-marketplace/includes/REST/BrokerAccountController.php`
- `backend/wordpress/wp-content/plugins/nivas-marketplace/includes/REST/AdminBrokerReviewController.php`
- `backend/wordpress/wp-content/plugins/nivas-marketplace/includes/Repositories/BrokerProfileRepository.php`
- `backend/wordpress/wp-content/plugins/nivas-marketplace/includes/Repositories/BrokerProfileChangeRequestRepository.php`
- `backend/wordpress/wp-content/plugins/nivas-marketplace/includes/Database/Repository.php`
- `backend/wordpress/wp-content/plugins/nivas-marketplace/tests/phase-37-3-account.php`

Docs added (this phase / prior review phases, untracked):
- `backend/docs/phase-37-3-2-owner-decisions-security-hardening-review.md` (prior)
- `backend/docs/phase-37-3-3-implementation-readiness-and-remaining-decisions.md` (prior)
- `backend/docs/phase-37-3-4-broker-account-security-lifecycle-implementation-report.md` (this report)

Pre-existing dirty/untracked worktree files were preserved (see §17).

## 14. Database/schema impact

- **No DDL executed. No migration created/modified/run.**
- Live schema preflight confirmed `reactivated_at` exists in `nivas_broker_profile` (MySQL 5.7.24, `nivas_marketplace`). Migration remains 0.3.0.
- Runtime code uses existing columns only (`email_verified_at`, `verification_status`, `account_status`, `deactivated_at`, `reactivated_at`, `wp_email_sync_*`).

## 15. Remaining blockers / owner decisions

- **Schema terminology mismatch (important):** Decision A text said `verification_status='approved'`, but the actual schema enum is `('pending','verified','rejected','suspended')` (Migration 0.1.0 / live DB). Implementation uses `'verified'` to match the real schema and prevent invalid DB states. Owner should confirm this is the intended mapping.
- **Admin suspension/rejection endpoint:** No broker-account suspension/rejection admin endpoint exists in current scope. Session invalidation is implemented for deactivation/reset/password change/reactivation/email-change approval and for ineligible protected requests; if a future admin status-change endpoint is added it must call the same invalidation path.
- **Scheduled email-sync retry/backoff:** Not implemented (no scheduler/DDL approved). Manual/idempotent admin retry endpoint is implemented.
- **WP integration runtime smoke:** not rerun in this pass (local WP route smoke was previously run in 37.3.1; code changed after). Recommend owner-approved local WP smoke for new login/reactivate/retry routes before Phase 38.
- **`wp-integration.php` stale** for migrated 0.3.0 state (known prior constraint) — not modified.

## 16. Security limitations

- Login/reactivation use generic failures and rate limits, but rate limiter is transient-based (best-effort) and IP-based identity is only as trustworthy as the local/proxy setup.
- Session invalidation depends on WP session-token APIs (`WP_Session_Tokens`) being available in runtime; guarded by class_exists checks.
- No phone OTP/SMS/WhatsApp; no custom reset token store.
- Admin email-sync retry is manual and admin-authenticated; no automatic bounded backoff worker.
- Concurrency hardening uses marketplace transaction + row locks but cannot provide a distributed transaction with WP user tables.
- Input validation rejects control chars and enforces lengths; Unicode names/addresses remain allowed except control chars/length. Terms-version charset was not tightened beyond existing Phase 37.2 behavior to avoid over-restriction without explicit new approval.

## 17. Git status preservation

- No `git commit`, `git push`, `git reset`, `git clean`, `git stash`, or checkout performed.
- Existing dirty/uncommitted worktree preserved. Final status includes pre-existing modified/untracked files plus this phase's code/test/report changes.

## 18. Stop condition

Phase 37.3.4 implementation/reporting complete. **Do not start Phase 38.** Await owner review (especially the `verification_status` enum wording mapping: `approved` decision text vs schema `verified`).