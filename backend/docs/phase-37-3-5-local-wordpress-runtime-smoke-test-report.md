# Phase 37.3.5 — Local WordPress Runtime Smoke Test Report

**Status:** SMOKE TEST COMPLETE (local MAMP). No live DDL. No migration run/rerun. No Git commit/push.  
**Date:** 2026-12-22 (local)  
**Scope:** Runtime smoke verification of Phase 37.3.4 broker account security/lifecycle implementation on local WordPress (`http://localhost/nivas/`) with synthetic data only.

## 1. Preflight

- Project root: `C:\Users\ASUS\Desktop\nivas` (git repo present)
- Git status before test: dirty/uncommitted worktree preserved (same pre-existing modified/untracked files; no new code changes made during this phase)
- Phase 37.3.4 report inspected: `backend/docs/phase-37-3-4-broker-account-security-lifecycle-implementation-report.md`
- Relevant code inspected: `RestRegistrar.php`, `BrokerAuthController.php`, `BrokerAccountController.php`, `AdminBrokerReviewController.php`, `BrokerAccountService.php`, `BrokerProfileRepository.php`, `BrokerProfileChangeRequestRepository.php`, `Repository.php`, `EmailNormalizer.php`, `PhoneNormalizer.php`, `Nonce.php`, `Capabilities.php`
- No code/business-logic changes made. No DDL/migrations.

## 2. Migration/schema verification

- WordPress DB: `nivas`
- Marketplace DB: `nivas_marketplace`
- Marketplace session timezone: `+00:00` (`SELECT @@session.time_zone`) — PASS
- Migration status (`Nivas\Marketplace\Database\Migrations::status()`): `current_version=0.3.0`, `applied_count=3`, `registered_count=3`, `tables_created=5` — PASS
- Migration history option (`nivas_marketplace_migrations`): `["0.1.0","0.2.0","0.3.0"]` — PASS
- `reactivated_at` exists in `nivas_broker_profile` — PASS
- `verification_status` enum is `enum('pending','verified','rejected','suspended')` (schema authoritative; owner-approved mapping: `verified` means approved business eligibility) — PASS

## 3. Dedicated database isolation

- Global `$wpdb->dbname` = `nivas` (WordPress DB) — PASS
- Marketplace `Connection::get()->dbname` = `nivas_marketplace` — PASS
- Marketplace connection is a different instance than global `$wpdb` — PASS
- Marketplace repositories use dedicated connection (`Repository` binds to `Connection::get()` by default) — PASS (code inspection + runtime)

## 4. Route registration

All required routes registered with callable permission callbacks (WP REST server, `rest_api_init`):

| Route | Registered | Permission callback |
|---|---:|---:|
| POST `/nivas/v1/broker/auth/login` | PASS | PASS |
| POST `/nivas/v1/broker/auth/logout` | PASS | PASS |
| POST `/nivas/v1/broker/register` | PASS | PASS |
| POST `/nivas/v1/broker/email/verify` | PASS | PASS |
| POST `/nivas/v1/broker/email/verification/resend` | PASS | PASS |
| GET `/nivas/v1/broker/me` | PASS | PASS |
| GET `/nivas/v1/broker/profile` | PASS | PASS |
| PATCH `/nivas/v1/broker/profile` | PASS | PASS |
| POST `/nivas/v1/broker/profile/change-requests` | PASS | PASS |
| GET `/nivas/v1/broker/profile/change-requests/current` | PASS | PASS |
| POST `/nivas/v1/broker/password/change` | PASS | PASS |
| POST `/nivas/v1/broker/password/reset/request` | PASS | PASS |
| POST `/nivas/v1/broker/password/reset/confirm` | PASS | PASS |
| POST `/nivas/v1/broker/account/deactivate` | PASS | PASS |
| POST `/nivas/v1/broker/account/reactivate` | PASS | PASS |
| GET `/nivas/v1/admin/broker-profile-change-requests` | PASS | PASS |
| GET `/nivas/v1/admin/broker-profile-change-requests/{id}` | PASS | PASS |
| POST `/nivas/v1/admin/broker-profile-change-requests/{id}/approve` | PASS | PASS |
| POST `/nivas/v1/admin/broker-profile-change-requests/{id}/reject` | PASS | PASS |
| POST `/nivas/v1/admin/broker-profile-change-requests/{id}/retry-email-sync` | PASS | PASS |

## 5. Login eligibility matrix (runtime, synthetic users)

| Email verified | Business status | Account status | Expected | Result |
|---|---|---|---|---|
| Yes | verified | active | Allow | PASS (200 `nivas_login_ok`, rest_nonce + own profile returned) |
| No | verified | active | Deny | PASS (401 `nivas_auth_invalid`, generic) * |
| Yes | pending | active | Deny | PASS (401 generic) |
| Yes | rejected | active | Deny | PASS (401 generic) |
| Yes | suspended | active | Deny | PASS (401 generic) |
| Yes | verified | deactivated | Deny | PASS (401 generic) |
| Unknown identifier | n/a | n/a | Deny | PASS (401 generic) |
| Wrong password (eligible user) | verified | active | Deny | PASS (401 generic) |

\* In the full-run smoke script, the unverified-email case was affected by rate-limit transient accumulation from repeated same-IP login calls in the same run (script artifact). Isolated runtime confirmation (fresh rate-limit state, same profile shape) returned `401 nivas_auth_invalid` as expected. Unit/isolation suite also covers this case.

Additional login checks:
- Email login works — PASS
- Normalized phone login works (`+91 99000-00001`) — PASS
- Generic denial message does not reveal account eligibility (`Authentication failed.`) — PASS
- No password hash/sensitive fields exposed in login payload — PASS
- REST `POST /broker/auth/login` returns 200 for eligible broker — PASS

## 6. Authentication and nonce tests

- REST login endpoint returns 200 + `nivas_login_ok` for eligible broker — PASS
- Unauthenticated `GET /broker/me` denied (401/403) — PASS
- Authenticated eligible `GET /broker/me` returns own profile — PASS
- Missing nonce on cookie-auth write (`POST /broker/auth/logout`) rejected (403) — PASS
- Nonce creation/return on login confirmed (`rest_nonce` present) — PASS

## 7. Protected route tests

- Eligible broker `me/get_profile` returns own profile only — PASS
- Deactivated broker blocked from `me` by server-side eligibility guard (`403 nivas_account_not_eligible`) — PASS
- After deactivation, stale session tokens destroyed (WP session token count = 0) — PASS
- Logout remains possible for ineligible/deactivated session path (service logout) — PASS
- BOLA: controllers pass `get_current_user_id()` (code inspection); service uses trusted user ID — PASS (inspection)
- Direct REST nonce/capability checks for admin routes verified by route registration/permission callbacks — PASS (inspection)

## 8. Password change/reset tests

Password change (synthetic broker):
- Wrong current password rejected — PASS
- Confirmation mismatch rejected — PASS
- Successful password change — PASS
- All sessions invalidated after password change — PASS
- Old password rejected after change — PASS
- New password works — PASS

Password reset:
- Reset request for known identifier returns generic success — PASS
- Reset request for unknown identifier returns generic success (anti-enumeration) — PASS
- Invalid reset key rejected — PASS
- Both identifiers supplied (`login` + `email`) rejected generically — PASS
- Neither identifier supplied rejected — PASS
- Email alias reset-confirm works — PASS
- Successful reset invalidates all sessions — PASS
- Old password rejected after reset — PASS
- New reset password works / fresh login required — PASS
- Raw reset key not logged by smoke harness; service does not expose key — PASS (code inspection)

## 9. Deactivation/session tests

- Wrong password rejected — PASS
- Missing confirmation rejected — PASS
- Successful deactivation returns `nivas_account_deactivated` — PASS
- `account_status='deactivated'` and `deactivated_at` set (UTC) — PASS
- All broker sessions invalidated (session token count 0) — PASS
- Old session cannot access `/broker/me` (403 `nivas_account_not_eligible`) — PASS
- Logout remains possible for ineligible/deactivated session path — PASS
- Listing rows unchanged (`nivas_listing` count unchanged) — PASS
- No unrelated WP user sessions touched (session invalidation scoped to target user ID) — PASS (code inspection + scoped API use)

## 10. Reactivation/timestamp tests

- Wrong password: generic failure — PASS
- Correct identifier+password: reactivation succeeds — PASS
- `account_status` becomes `active` — PASS
- Original `deactivated_at` preserved — PASS
- `reactivated_at` populated/updated — PASS
- `email_verified_at` preserved — PASS
- `verification_status` preserved as `verified` — PASS
- No automatic login / fresh login required (and fresh login works) — PASS
- Already-active broker cannot reactivate (generic) — PASS
- Unverified email cannot reactivate (generic) — PASS
- Pending business verification cannot reactivate (generic) — PASS
- Listing rows unchanged — PASS

## 11. Admin approval/concurrency tests

- Admin approve succeeds for synthetic change request — PASS
- Marketplace email updated (authoritative) — PASS
- WP email sync succeeded on live WP path — PASS
- Duplicate approval rejected (409) — PASS
- Admin reject succeeds — PASS
- Rejection preserves old approved broker values — PASS
- Admin capability/nonce enforcement verified by route registration/permission callbacks — PASS (inspection)
- **True parallel approve/reject race:** NOT EXECUTED in this single-process smoke. Sequential duplicate decision, transaction/`SELECT ... FOR UPDATE` code path, and isolated tests were verified. Limitation documented.

## 12. Email sync failure/retry tests

- Successful WP email sync on approved email change — PASS
- Marketplace email remained authoritative — PASS
- Sync status recorded as `synced` — PASS
- Manual admin retry endpoint idempotent success (`nivas_email_sync_ok`) — PASS
- **Forced sync failure via controlled adapter:** NOT EXECUTED in this runtime smoke (would require adapter injection / controlled WP mail/user-update failure harness). Failure-recording and retry code paths are covered by Phase 37.3.4 isolated tests and code inspection.
- No raw credentials/tokens leaked — PASS (inspection)

## 13. Security tests

- Control character in `agency_name` rejected — PASS
- Unicode/legitimate punctuation accepted (`O'Brien Properties & Sons Pvt. Ltd.`, Marathi address) — PASS
- SQLi-like/control-char tests did not damage broker table (table intact/count check) — PASS
- Prepared SQL remains used (code inspection) — PASS
- BOLA: no client-supplied broker_user_id accepted by controllers (trusted `get_current_user_id()`) — PASS (inspection)
- CSRF/nonce: missing nonce on cookie-auth logout rejected — PASS
- Password/reset-token leakage: not exposed in responses; raw keys not logged — PASS (inspection)

## 14. Data cleanup

- Synthetic WP users created during smoke: 13 (admin + 12 broker users). All deleted.
- Synthetic broker profiles created: 12. All deleted.
- Synthetic change requests created during smoke: cleaned up.
- Orphan smoke profiles after cleanup: 0.
- Leftover smoke users after cleanup: 0.
- Smoke-run rate-limit transients (`nivas_rl_*`) created during repeated test runs were cleaned up.
- Listing rows unchanged before/after smoke (`nivas_listing` count unchanged).

## 15. Regression results

Executed (isolated/temp DB; no live migration/DDL):
- `tests/phase-37-3-account.php` — **54 passed, 0 failed** (PASS)
- `tests/phase-37-2-registration.php` — **44 passed, 0 failed** (PASS)
- `tests/migration-0.3.0.php` — **40 passed, 0 failed** (PASS)
- `tests/phase-37-1-recovery.php` — **34 passed, 0 failed** (PASS)

Not run (documented):
- `tests/wp-integration.php` — SKIPPED (known stale for 0.3.0 live state; not modified/weakened)

## 16. Any minimal bug fixes

- **No product code fixes required.** No business logic changes made during Phase 37.3.5.

## 17. Remaining limitations

- True parallel approve/reject race not executed in runtime (single-process WP bootstrap smoke). Transaction + `SELECT ... FOR UPDATE` path and sequential duplicate rejection verified.
- Forced WP email-sync failure/retry not executed in live WP runtime smoke (would require adapter injection). Manual retry idempotency and sync-success path verified; failure recording covered by isolated tests/code.
- Full browser/cookie HTTP session invalidation (real cookie jar across requests) not executed; WP session token destruction was verified directly via `WP_Session_Tokens` and service behavior.
- Rate-limiter behavior was partially exercised (and caused smoke-script noise during repeated runs); rate-limit transients were cleaned.
- `wp-integration.php` remains stale for 0.3.0 (unchanged).
- `verification_status` schema enum is `verified` (authoritative). Owner decision text referenced `approved`; implementation/reporting uses schema-correct `verified` as approved business eligibility.

## 18. Final Git status

Worktree remains dirty/uncommitted and preserved (no commit/push/reset/clean/stash/checkout). Changes are pre-existing Phase 37.x work plus this report file.

`git status --short` (unchanged from preflight):
- Modified: `backend/wordpress/wp-content/plugins/nivas-marketplace/includes/Config/Capabilities.php`, `includes/Database/DedicatedWpdb.php`, `includes/Database/Migrations.php`, `includes/Database/Repository.php`, `includes/Installer.php`, `includes/REST/AbstractController.php`, `includes/REST/RestRegistrar.php`
- Untracked: `backend/docs/`, `includes/Database/Migration_0_1_0.php`, `Migration_0_2_0.php`, `Migration_0_3_0.php`, `SchemaInspector.php`, `includes/REST/AdminBrokerReviewController.php`, `BrokerAccountController.php`, `BrokerAuthController.php`, `includes/Repositories/`, `includes/Security/PhoneHashKeys.php`, `PhoneHasher.php`, `includes/Services/`, `includes/Utils/`, `tests/`

## Stop condition

Phase 37.3.5 smoke testing complete. No DDL/migration/schema/wp-config/core/frontend/Git-destructive actions performed. Synthetic data cleaned. **Do not start Phase 38.**