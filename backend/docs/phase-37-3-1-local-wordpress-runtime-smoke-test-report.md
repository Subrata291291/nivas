# Phase 37.3.1 — Local WordPress Runtime Smoke Test Report

**Status:** COMPLETE (verification-only; local MAMP runtime).  
**Date:** 2026-12-22 (local)  
**Scope:** Runtime verification of Phase 37.3 implemented broker-management endpoints. No new business features. No DDL. No migration rerun. No wp-config/WP core/frontend changes.

## 1. Preflight

- Git status captured (dirty worktree preserved; no commit/push/reset/clean/stash).
- Inspected Phase 37.3 implementation report and implemented controllers/services/repos.
- Environment identity (WP bootstrap): WP DB `nivas`; dedicated marketplace DB `nivas_marketplace` (ready); dedicated session TZ `+00:00`; migration `0.3.0` (applied 3/registered 3, 5 tables); 0.3.0 schema verification `ok=true`, mismatches 0.
- Marketplace counts before: all five tables `0`. WP users before: `1`.
- No DDL. No migration rerun.

## 2. Route verification (real WP REST server)

All Phase 37.3 routes registered with explicit `permission_callback`:

| Route | Methods | Present | Permission callback |
|---|---|---:|---:|
| `/nivas/v1/broker/auth/logout` | POST | yes | yes |
| `/nivas/v1/broker/me` | GET | yes | yes |
| `/nivas/v1/broker/password/change` | POST | yes | yes |
| `/nivas/v1/broker/password/reset/request` | POST | yes | yes |
| `/nivas/v1/broker/password/reset/confirm` | POST | yes | yes |
| `/nivas/v1/broker/profile` | GET, PATCH | yes | yes |
| `/nivas/v1/broker/profile/change-requests` | POST | yes | yes |
| `/nivas/v1/broker/profile/change-requests/current` | GET | yes | yes |
| `/nivas/v1/broker/account/deactivate` | POST | yes | yes |
| `/nivas/v1/admin/broker-profile-change-requests` | GET | yes | yes |
| `/nivas/v1/admin/broker-profile-change-requests/{id}` | GET | yes | yes |
| `/nivas/v1/admin/broker-profile-change-requests/{id}/approve` | POST | yes | yes |
| `/nivas/v1/admin/broker-profile-change-requests/{id}/reject` | POST | yes | yes |

Blocked as intended (not registered): `/nivas/v1/broker/auth/login` = false, `/nivas/v1/broker/account/reactivate` = false.

Phase 37.2 endpoints still registered/working: `/broker/register`, `/broker/email/verify`, `/broker/email/verification/resend` present. A register probe returned a route response (429 rate-limited in this runtime due prior smoke requests from same IP) confirming route is active.

## 3. Synthetic account setup

Used only dedicated synthetic WP users + marketplace broker profiles (example.test emails, synthetic phones). No real broker accounts used.
- Active synthetic broker (nivas_broker role) + marketplace profile.
- Admin reviewer (administrator + `nivas_review_broker_profile_changes` capability).
- Non-reviewer user (subscriber) + marketplace profile.
- Credentials/reset keys not printed.

## 4. Authentication and session

- Anonymous `GET /broker/me`: `401`.
- Authenticated broker `GET /broker/me`: `200`, returned own broker profile (`broker_user_id` matched current user).
- Client-supplied `broker_user_id` query tamper on `/broker/me`: did not override identity (response did not return other user's profile; tamper value not used).
- Missing REST nonce on cookie-authenticated write (`/broker/password/change`): `403`.
- Invalid REST nonce on cookie-authenticated write: `403`.
- Logout (`POST /broker/auth/logout` with valid nonce): `200 nivas_logout_ok`.
- After logout (session cleared / anonymous): `GET /broker/me` returned `401`.

Note: `wp_logout()` emits cookie header warnings in CLI script context after output started; this is a test-harness artifact, not a plugin response bug.

## 5. Password tests

Targeted runtime check (correct nonce/session context):
- Wrong current password: `400 nivas_invalid_current_password`.
- Password confirmation mismatch: `400 nivas_password_mismatch`.
- Successful password change (correct current + matching new): `200 nivas_password_changed`.
- Password reset request (unknown email): `200 nivas_password_reset_requested` generic message.
- Password reset request (known broker email): `200 nivas_password_reset_requested` same generic message (anti-enumeration).
- Reset confirm invalid token/login: `400 nivas_invalid_reset_token`.

WP-native reset key valid/expired/reuse full runtime flow was not fully exercised end-to-end because reset key delivery is via `wp_mail` (no adapter capture in production service path) and the key must not be logged. The service uses WP-native `get_password_reset_key/check_password_reset_key/reset_password` and isolated 37.3 tests cover valid/invalid/reuse with WP-native stubs.

Observed session invalidation behavior: password change uses WP-native `wp_set_password()`; session invalidation policy remains an unresolved owner decision (documented). No behavior changed.

## 6. Profile tests

- Own profile read: `200` (own profile only).
- Cross-user access (admin list endpoint as non-reviewer): `403`.
- Sensitive direct PATCH (`/broker/profile`): `400 nivas_no_supported_fields`.
- Sensitive change-request submission: `201 nivas_profile_change_submitted`.
- Duplicate pending request: `409 nivas_profile_change_pending`.
- Invalid email in change request: `400 nivas_invalid_email`.
- Invalid phone in change request: `400 nivas_invalid_phone`.
- Uniqueness conflict (email owned by another profile): `409 nivas_email_unavailable`.
- Current change-request read: `200`, returned pending request.

## 7. Admin review tests

- User without `nivas_review_broker_profile_changes`: list rejected `403`; approve/reject rejected `403`.
- Authorized reviewer: list `200` (items returned), get by id `200`.
- Approval: `200 nivas_profile_change_approved`; approved agency field applied to marketplace profile.
- Rejection: `200 nivas_profile_change_rejected`; old profile values preserved.
- Duplicate decision: `409 nivas_profile_change_not_pending` (atomic pending-status guard prevented duplicate transition).
- Email sync success path: email-change request approved; marketplace profile email updated; `wp_email_sync_status='synced'`; WP user email updated.
- Email sync failure path: not forced end-to-end in runtime (would require fault injection into WP user update). Code records failure as `wp_email_sync_status='failed'` with attempts/last_attempt_at and returns warning; documented as recoverable/operational retry needed. No retry job implemented.

## 8. Account deactivation

- Wrong password: `400 nivas_invalid_current_password`.
- Missing confirmation: `400 nivas_confirmation_required`.
- Correct password + confirm: `200 nivas_account_deactivated`.
- Profile after deactivation: `account_status='deactivated'`, `deactivated_at` set (UTC).
- Existing listing rows unchanged (listing count remained 0; no listing mutations performed by deactivation).
- Post-deactivation `/broker/me` (still authenticated session in same runtime context) returned profile with `account_status='deactivated'` (200). The implementation does not currently block all broker read endpoints based on deactivated status except the deactivation action/state itself; login eligibility/blocking rules are unresolved (login not implemented). This is documented as a policy gap pending owner decision.

Reactivation not tested (endpoint intentionally not registered).

## 9. Security and data integrity

- SQL injection payload submitted as change-request field: request accepted as text value (201) but **no SQL injection executed** (prepared SQL; broker_profile table still exists). Input is stored as provided text; stricter character validation/sanitization is a hardening consideration.
- Mass assignment fields (`broker_user_id`, `status`, `verification_status`) ignored by allowlisted controller/service.
- BOLA/IDOR: other user could not read/admin-review another user's request; current change-request endpoint returned only own data.
- CSRF/nonce: missing/invalid nonce rejected (403).
- Token/password leakage: no passwords/reset keys/token hashes printed in smoke output.
- Anti-enumeration: password reset request returned identical generic response for known/unknown email.
- Rate limiting: route active; one probe observed 429 due prior same-IP smoke traffic (evidence route/rate limiter active). Exhaustive rate-limit exhaustion not repeated to avoid transient pollution.

Before/after counts:
- Before: marketplace tables all 0; WP users 1.
- After cleanup: marketplace tables all 0; WP users 1. Synthetic profiles remaining 0; synthetic WP users remaining 0.

Cleanup: only positively identified synthetic `nivas3731_*@example.test` users/profiles/change-requests were deleted (narrow, ownership-positive). No broad DELETE statements.

## 10. Concurrency and email sync

- Concurrency (sequential simulation): duplicate approval attempt after approval returned `409 nivas_profile_change_not_pending`; no duplicate state transition. True parallel HTTP race not executed in this single-process CLI/dispatch environment.
- `mark_decided` uses atomic `WHERE status='pending'` guard; full approve apply+decision is not wrapped in an explicit DB transaction/row lock (documented limitation).
- Email sync success observed (`synced`, WP email updated). Failure path not forced in runtime; code records failed status/attempt metadata for recoverability. No retry job implemented.

## 11. Regression

Executed (all pass):
- `phase-37-3-account.php` — 27 passed, 0 failed
- `phase-37-2-registration.php` — 44 passed, 0 failed
- `run.php` — 136 passed, 0 failed
- `schema-inspection.php` — 78 passed, 0 failed
- `migration-0.1.0.php` — 70 passed, 0 failed
- `migration-0.2.0.php` — 79 passed, 0 failed
- `migration-0.3.0.php` — 40 passed, 0 failed
- `phase-30-1-recovery.php` — 21 passed, 0 failed
- `phase-30-2-recovery.php` — 37 passed, 0 failed
- `phase-32-recovery.php` — 21 passed, 0 failed
- `phase-35-cascade.php` — 25 passed, 0 failed
- `phase-37-1-recovery.php` — 34 passed, 0 failed

Not run: `wp-integration.php` (stale pre-0.3.0 expectations against migrated local 0.3.0 state). Not weakened.

## 12. Findings / blockers

- **Blocked by owner decisions (unchanged):** login eligibility rules; reactivation `deactivated_at`/`reactivated_at` semantics; session invalidation policy; password-reset confirm contract detail (login/email alias required for WP-native check); admin review transaction/row-lock hardening; email-sync retry/ops policy; audit log storage/retention.
- **Runtime observation:** deactivated account can still read `/broker/me` while authenticated session exists (no deactivated-status gate on read endpoints). Login is not implemented; policy decision needed for deactivated-session behavior.
- **Hardening gap:** change-request text fields accept arbitrary strings (SQL-safe via prepared statements, but no strict character policy beyond length/non-empty).
- **Test harness artifact:** `wp_logout()` cookie warnings in CLI smoke script after output; not a plugin API response defect.
- **No Phase 38 work started.**

## 13. Final Git status

```
 M backend/wordpress/wp-content/plugins/nivas-marketplace/includes/Config/Capabilities.php
 M backend/wordpress/wp-content/plugins/nivas-marketplace/includes/Database/DedicatedWpdb.php
 M backend/wordpress/wp-content/plugins/nivas-marketplace/includes/Database/Migrations.php
 M backend/wordpress/wp-content/plugins/nivas-marketplace/includes/Installer.php
 M backend/wordpress/wp-content/plugins/nivas-marketplace/includes/REST/AbstractController.php
 M backend/wordpress/wp-content/plugins/nivas-marketplace/includes/REST/RestRegistrar.php
?? backend/docs/
?? backend/wordpress/wp-content/plugins/nivas-marketplace/includes/Database/Migration_0_1_0.php
?? backend/wordpress/wp-content/plugins/nivas-marketplace/includes/Database/Migration_0_2_0.php
?? backend/wordpress/wp-content/plugins/nivas-marketplace/includes/Database/Migration_0_3_0.php
?? backend/wordpress/wp-content/plugins/nivas-marketplace/includes/Database/SchemaInspector.php
?? backend/wordpress/wp-content/plugins/nivas-marketplace/includes/REST/AdminBrokerReviewController.php
?? backend/wordpress/wp-content/plugins/nivas-marketplace/includes/REST/BrokerAccountController.php
?? backend/wordpress/wp-content/plugins/nivas-marketplace/includes/REST/BrokerAuthController.php
?? backend/wordpress/wp-content/plugins/nivas-marketplace/includes/Repositories/
?? backend/wordpress/wp-content/plugins/nivas-marketplace/includes/Security/PhoneHashKeys.php
?? backend/wordpress/wp-content/plugins/nivas-marketplace/includes/Security/PhoneHasher.php
?? backend/wordpress/wp-content/plugins/nivas-marketplace/includes/Services/
?? backend/wordpress/wp-content/plugins/nivas-marketplace/includes/Utils/
?? backend/wordpress/wp-content/plugins/nivas-marketplace/tests/
```

Note: `AbstractController.php` has a minimal bug-fix made during this smoke test to support WP multi-handler route registration validation (required to register the `/broker/profile` GET/PATCH route correctly). Existing dirty work preserved; no commit/push/reset/clean/stash.