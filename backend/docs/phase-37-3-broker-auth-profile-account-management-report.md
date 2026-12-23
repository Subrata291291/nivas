# Phase 37.3 — Broker Auth, Profile & Account Management (Partial / Blocker-Aware)

**Status:** PARTIAL IMPLEMENTATION (safe boundary; blocked items not guessed).  
**Date:** 2026-12-22 (local)  
**Scope:** Phase 37.3 only where approved decisions/schema support it. No frontend, no listing APIs, no phone OTP, no Hostinger, no live DDL, no migration rerun.

## 1. Pre-implementation audit

Inspected before changes:
- `backend/docs/phase-36-broker-management-api-design.md` (including Final Owner Decisions + unresolved decisions)
- `backend/docs/phase-37-2-broker-registration-email-verification-report.md`
- `backend/docs/phase-37-2-1-local-wordpress-runtime-smoke-test-report.md`
- Plugin/bootstrap/REST: `Bootstrap.php`, `RestRegistrar.php`, `AbstractController.php`, `HealthController.php`, `BrokerAuthController.php`
- Services/repos: `BrokerRegistrationService.php`, `BrokerProfileRepository.php`, `EmailVerificationRepository.php`
- DB: `Connection.php`, `DedicatedWpdb.php`, `Repository.php`, `Migrations.php`, `Migration_0_1_0..0_3_0.php`, `SchemaInspector.php`
- Security/utils: `Capabilities.php`, `Nonce.php`, `RateLimiter.php`, `SafeError.php`, `Sanitizer.php`, `Redactor.php`, `PreparedSql.php`, `Crypto.php`, `AuditLogger.php`, `PhoneHasher.php`, `PhoneHashKeys.php`, `PhoneNormalizer.php`, `EmailNormalizer.php`, `UtcTimestamp.php`
- Tests/fixtures and existing migration/schema reports.

Git status captured before/after; no reset/clean/stash/commit/push. Existing uncommitted work preserved.

## 2. Approved / unresolved decision matrix (Phase 37.3 impact)

| Decision / rule | Source | Status | Phase 37.3 impact |
|---|---|---|---|
| Phone OTP removed | Phase 36 approved | Approved | No OTP implemented. |
| Email verification mandatory / token storage in marketplace / hash-only / single-use / atomic | Phase 36 Decision 1 | Approved | Preserved from 37.2; not changed. |
| Password reset uses WP-native `get_password_reset_key/check_password_reset_key/reset_password` | Phase 36 Decision 2 | Approved | Implemented (request/confirm). No custom reset token table. |
| Broker reactivation public identifier+password | Phase 36 Decision 3 | Approved model | **Blocked by unresolved timestamp semantics (see below).** Not implemented. |
| Reactivate only eligible deactivated accounts; prevent rejected/suspended unless explicit rule allows | Phase 36 Decision 3 | Approved constraint | Would apply to reactivation; reactivation not implemented. |
| Dedicated admin review capability `nivas_review_broker_profile_changes` | Phase 36 Decision 4 | Approved (already in code) | Used on all admin review routes. |
| Broker email globally unique | Phase 36 Decision 5 | Approved | Enforced in change-request submit and approval recheck. |
| Terms acceptance/version/UTC timestamp stored | Phase 36 Decision 6 | Approved | Preserved (registration). |
| Login eligibility rules (pending verification_status / rejected / suspended / unverified email / deactivated) | Phase 36 unresolved #6 | **Unresolved** | **Login endpoint NOT implemented.** |
| Session invalidation policy (password change/deactivation/reactivation) | Phase 36 unresolved / §10 | **Unresolved** | Password change uses WP-native `wp_set_password()` (native behavior may invalidate sessions); documented. Deactivation does not force session invalidation beyond state change; documented. |
| Reactivation `deactivated_at`/`reactivated_at` semantics | Phase 36 unresolved #13 | **Unresolved** | **Reactivation endpoint NOT implemented.** |
| Email change WP sync timing/failure handling | Phase 36 unresolved #10 | Unresolved detail | Best-effort recoverable two-phase sync implemented using existing `wp_email_sync_*` fields; failures recorded as `failed` for retry; documented. |
| Admin capability assignment scope beyond administrator | Unresolved | Unresolved | Capability remains assigned to administrator only (existing convention); no broader assignment. |
| Audit log storage/retention | Unresolved | Unresolved | No audit storage added. |
| Registration cross-system atomicity/compensation | Unresolved | Unresolved | Existing 37.2 behavior preserved. |

## 3. Implemented (independent/approved)

### New files
- `includes/Repositories/BrokerProfileChangeRequestRepository.php`
- `includes/Services/BrokerAccountService.php`
- `includes/REST/BrokerAccountController.php`
- `includes/REST/AdminBrokerReviewController.php`
- `tests/phase-37-3-account.php`

### Modified files
- `includes/Repositories/BrokerProfileRepository.php` (added `update_sensitive_fields`, `deactivate`, `update_wp_email_sync`)
- `includes/REST/RestRegistrar.php` (registered 37.3 controllers; login/reactivation intentionally not registered)

## 4. Routes / contracts (implemented)

All responses: JSON `{code,message,...optional data}`, `Cache-Control: no-store`. No passwords/hashes/tokens/secrets exposed.

### Authenticated broker (cookie + WP REST nonce for writes)
- `POST /wp-json/nivas/v1/broker/auth/logout` — permission: logged-in + `nivas_manage_own_account` + nonce. Calls `wp_logout()`.
- `GET /wp-json/nivas/v1/broker/me` — permission: logged-in + `nivas_view_own_account`. Returns own broker profile only.
- `POST /wp-json/nivas/v1/broker/password/change` — body: `current_password`, `new_password`, `new_password_confirmation`. Verifies current password (WP-native), validates strength/confirmation, updates via WP-native `wp_set_password()`.
- `GET /wp-json/nivas/v1/broker/profile` — own profile read.
- `PATCH /wp-json/nivas/v1/broker/profile` — no supported non-sensitive direct-edit fields currently approved; returns `400 nivas_no_supported_fields` when no supported fields provided.
- `POST /wp-json/nivas/v1/broker/profile/change-requests` — submits sensitive change request (phone/email/agency_name/office_address). Normalizes email/phone, checks uniqueness, enforces one pending request, does not allow client-set status/decision fields.
- `GET /wp-json/nivas/v1/broker/profile/change-requests/current` — returns own current pending request or null.
- `POST /wp-json/nivas/v1/broker/account/deactivate` — body: `current_password`, `confirm` (must be true). Verifies password/ownership, sets `account_status=deactivated`, sets `deactivated_at` UTC. Does not mutate listing rows.

### Public password reset (WP-native, approved)
- `POST /wp-json/nivas/v1/broker/password/reset/request` — body: `email`. Generic anti-enumeration response; rate-limited; uses WP-native `get_password_reset_key()`; sends reset key via `wp_mail` (no key in API response/log).
- `POST /wp-json/nivas/v1/broker/password/reset/confirm` — body: `token`, `login` (or `email` alias), `new_password`, `new_password_confirmation`. Uses WP-native `check_password_reset_key()` + `reset_password()`. Generic invalid/expired response. **Note:** WP-native check requires login/user identifier in addition to token; controller accepts `login`/`email` alias (documented contract constraint).

### Admin review (capability + nonce for writes)
- `GET /wp-json/nivas/v1/admin/broker-profile-change-requests?status=pending|approved|rejected` — capability `nivas_review_broker_profile_changes`.
- `GET /wp-json/nivas/v1/admin/broker-profile-change-requests/{id}`
- `POST /wp-json/nivas/v1/admin/broker-profile-change-requests/{id}/approve`
- `POST /wp-json/nivas/v1/admin/broker-profile-change-requests/{id}/reject` — body: `rejection_reason` (required; uses existing schema field only; no review-note column invented).

## 5. Blocked / not implemented (explicit)

- **`POST /broker/auth/login`** — NOT implemented/registered. Blocked by unresolved login eligibility rules (Phase 36 unresolved #6): whether pending verification_status can log in; whether deactivated broker can access reactivation; whether email verification required before first login; how rejected/suspended interact with login.
- **`POST /broker/account/reactivate`** — NOT implemented/registered. Blocked by unresolved `deactivated_at`/`reactivated_at` semantics on reactivation (Phase 36 unresolved #13) and related eligibility/policy details. Decision 3 approved public identifier+password model, but timestamp semantics must not be guessed.
- **Admin listing management / public listing APIs** — out of scope.
- **Phone OTP** — removed.

## 6. Security controls

- `permission_callback` on every route.
- Broker ownership: identity from authenticated WP user (`get_current_user_id()`); no client-supplied broker_user_id accepted.
- Admin review: `nivas_review_broker_profile_changes` capability on every route; nonce for approve/reject.
- Cookie-auth writes require `X-WP-Nonce` (`Nonce::verify_rest_request()`).
- Rate limiting on password change/reset request/reset confirm (best-effort transients).
- Anti-enumeration for password reset request.
- Generic safe errors (`SafeError`/service messages), no stack traces/SQL.
- No passwords/password hashes/reset keys/token hashes in responses/logs.
- Prepared SQL via Repository/DedicatedWpdb for marketplace data.
- Mass assignment prevented by allowlisted controller payloads.
- Change-request approval rechecks uniqueness at approval time; decision uses atomic `WHERE status='pending'` guard.

## 7. Email synchronization (approved email change)

- On admin approval of requested email: marketplace profile email updated and `wp_email_sync_status` set to `pending` then sync attempted.
- WP update via `wp_update_user()` (WP API). No cross-DB transaction.
- Success: `wp_email_sync_status='synced'`, attempts incremented, last_attempt_at updated.
- Failure: `wp_email_sync_status='failed'`, attempts incremented, last_attempt_at updated; response indicates sync requires retry; marketplace profile remains approved/updated (documented partial-failure recovery). No silent inconsistency.

## 8. Database impact

- **No live DDL. No migration rerun.** Migration remains 0.3.0.
- Marketplace data access uses dedicated connection only.
- New repository queries use prepared SQL and existing tables/columns only (`nivas_broker_profile`, `nivas_broker_profile_change_request`).

## 9. Tests / regression

### New isolated test
- `tests/phase-37-3-account.php` — **27 passed, 0 failed** (temp MySQL DB created/dropped; WP functions stubbed; no live nivas/nivas_marketplace writes).

Covers: own-profile read (no sensitive fields leaked), change-request submit/normalize/one-pending conflict/no-supported-fields, admin reject/approve/duplicate decision rejection, deactivation (wrong password/missing confirm/success/idempotent) with `deactivated_at` set and no listing mutation, password reset request anti-enumeration and WP-native stub confirm/reuse rejection.

### Existing isolated regression suites (all pass)
- `phase-37-2-registration.php` — 44/0
- `run.php` — 136/0
- `schema-inspection.php` — 78/0
- `migration-0.1.0.php` — 70/0
- `migration-0.2.0.php` — 79/0
- `migration-0.3.0.php` — 40/0
- `phase-30-1-recovery.php` — 21/0
- `phase-30-2-recovery.php` — 37/0
- `phase-32-recovery.php` — 21/0
- `phase-35-cascade.php` — 25/0
- `phase-37-1-recovery.php` — 34/0

### Not run / blocked
- `wp-integration.php` — stale for migrated 0.3.0 local state (pre-0.3.0 expectations). Not weakened.
- Full live WP REST runtime smoke for 37.3 routes not executed in this pass (no runtime endpoint smoke script added beyond isolated tests). Should be done in a follow-up verification phase before owner approval.

## 10. Remaining blockers / owner decisions required

1. **Login eligibility rules (blocks login):** can `pending` verification_status broker log in? is email verification required before first login? how rejected/suspended are handled for login? can deactivated broker access reactivation?
2. **Reactivation timestamp semantics (blocks reactivation):** on reactivation, clear `deactivated_at` or retain historical timestamp; set/clear `reactivated_at` semantics.
3. **Session invalidation policy:** on password change/deactivation/reactivation/logout scope (all sessions vs current). Password change currently uses WP-native `wp_set_password()` behavior; deactivation does not force logout.
4. **Password reset confirm contract vs WP-native:** WP-native `check_password_reset_key()` requires login; controller accepts `login`/`email` alias. Confirm final API contract.
5. **Admin review transaction/row locking:** mark_decided is atomic by status guard; full approve apply+decision should be wrapped in explicit DB transaction/row lock for stronger concurrency guarantee.
6. **Admin capability assignment scope** beyond administrator.
7. **Email-change WP sync retry/ops policy** (failed status is recorded; no retry job implemented).
8. **Audit log storage/retention.**
9. **Terms legal text/version source and nullability enforcement strategy.**

## 11. Git status

```
 M backend/wordpress/wp-content/plugins/nivas-marketplace/includes/Config/Capabilities.php
 M backend/wordpress/wp-content/plugins/nivas-marketplace/includes/Database/DedicatedWpdb.php
 M backend/wordpress/wp-content/plugins/nivas-marketplace/includes/Database/Migrations.php
 M backend/wordpress/wp-content/plugins/nivas-marketplace/includes/Installer.php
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

Existing dirty work preserved. No commit/push/reset/clean/stash.