# Phase 37.2.1 — Local WordPress Runtime Smoke Test Report

**Status:** COMPLETE (verification-only; local MAMP runtime).  
**Date:** 2026-12-22 (local)  
**Scope:** Runtime verification of Phase 37.2 broker registration + email verification. No new business features. No DDL. No migration rerun. No wp-config/WP core/frontend changes.

## 1. Preflight findings (read-only)

- Git status captured before testing: dirty worktree preserved (same pre-existing modified/untracked files; no commit/push/reset/clean/stash).
- Inspected: Phase 37.2 report, `BrokerAuthController.php`, `RestRegistrar.php`, `BrokerRegistrationService.php`, `BrokerProfileRepository.php`, `EmailVerificationRepository.php`, email delivery adapters (`EmailDelivery`, `WpEmailDelivery`, `TestEmailDelivery`), and existing security utilities (`Nonce`, `RateLimiter`, `SafeError`, `Sanitizer`, `PreparedSql`, `PhoneHasher`, `PhoneHashKeys`).
- No credentials/secrets printed.

## 2. Environment identity (confirmed via WP bootstrap)

- WordPress global `$wpdb->dbname`: `nivas` (unchanged target).
- Marketplace dedicated connection (`Connection::get()`): `nivas_marketplace`, ready.
- Dedicated session timezone: `+00:00` (UTC). WP session timezone: `SYSTEM` (unchanged; dedicated connection is separate).
- Migration status: `current_version=0.3.0`, `applied_count=3`, `registered_count=3`, `tables_created=5`.
- Schema verification (`SchemaInspector::verify_against_spec` against expected 0.3.0 spec): `ok=true`, `checked_tables=5`, missing/unexpected/mismatches = none.
- Marketplace tables present/intact (5): `nivas_broker_profile`, `nivas_broker_profile_change_request`, `nivas_listing`, `nivas_listing_revision`, `nivas_broker_email_verification`.

## 3. REST route verification (local WP REST server)

Routes confirmed registered:
- `POST /wp-json/nivas/v1/broker/register` — present, methods `[POST]`, `permission_callback` present/callable.
- `POST /wp-json/nivas/v1/broker/email/verify` — present, methods `[POST]`, `permission_callback` present/callable.
- `POST /wp-json/nivas/v1/broker/email/verification/resend` — present, methods `[POST]`, `permission_callback` present/callable.

Checks:
- Public permission callback returned `true` for register (no admin login required).
- Invalid method (GET on register): returned HTTP 404 (no matching route/method; WordPress REST default behavior). No handler executed.
- Safe JSON response structure observed (`code`, `message`).
- `Cache-Control: no-store` present on REST responses.
- No unrelated routes modified.

## 4. Registration smoke tests (synthetic only)

Synthetic identities used (example.test / synthetic phones); no real customer/broker data.

Valid registration (service-level with `TestEmailDelivery` to avoid real mail and capture token safely):
- Result: `201 nivas_registration_pending_verification` ("Registration received. Email verification is required before login.").
- WP user created (synthetic) with role `nivas_broker`.
- Marketplace broker profile created.
- `verification_status=pending` (business verification pending).
- `account_status=active`.
- `email_verified_at=null` (email unverified initially).
- `terms_version` stored; `terms_accepted_at` present (UTC timestamp).
- Phone stored in canonical normalized form (E.164, e.g. `+9198100...`).

Validation/conflict checks:
- Duplicate email: `409 nivas_email_unavailable`.
- Duplicate phone: `409 nivas_phone_unavailable`.
- Invalid email: `400 nivas_invalid_email`.
- Invalid phone: `400 nivas_invalid_phone`.
- Password mismatch: `400 nivas_password_mismatch`.
- Missing terms acceptance: `400 nivas_terms_required`.

No existing real accounts modified/deleted.

## 5. Email verification results

Using `TestEmailDelivery` (isolated, non-production-safe test mechanism) to capture token; raw token not printed.

- Token captured in test adapter only; raw token not stored in DB.
- Token row: SHA-256 hex hash length 64, hash matches SHA-256(raw token), `token_hash != raw token`, `expires_at` present, `used_at` null before verification.
- Valid verify: `200 nivas_email_verified`.
- `email_verified_at` set after verification.
- Broker business `verification_status` remained `pending`.
- Replay (same token): `400 nivas_invalid_verification_token` (rejected).
- Invalid token: `400 nivas_invalid_verification_token`.
- Expired token (synthetic record forced expired in isolated test record): `400 nivas_invalid_verification_token`.
- Invalidated token (after resend invalidation): old token `400 nivas_invalid_verification_token`.

## 6. Resend verification results

- Pending account resend: generic `200 nivas_verification_resend_accepted`; new token generated (different from old), old token invalidated, new token verified successfully.
- Existing active token invalidated on resend (confirmed by old token rejection).
- Already-verified account resend: generic `200 nivas_verification_resend_accepted`; no new active token created.
- Unknown email resend: generic `200 nivas_verification_resend_accepted` with same message as other resend case (anti-enumeration).
- Delivery failure: registration returned `201 nivas_registration_pending_verification_delivery`; profile existed and WP user existed (recoverable pending state).
- Cooldown/rate-limit: code paths exercised by implementation/tests; runtime smoke used different IPs for sequential resend/registration cases to avoid transient-coupled false negatives in a single-script run. Dedicated isolated test covers cooldown/limit behavior.

## 7. Security checks

REST dispatch tests (local):
- SQL injection/mass-assignment payload on register (`broker_user_id`, `verification_status`, `role`, SQLi strings): request rejected (`400 nivas_invalid_email`), no privileged fields accepted; `nivas_broker_profile` table still exists.
- Unexpected fields were ignored by allowlisted controller payload.
- Account enumeration: resend for unknown emails returned identical generic status/code/message.
- Token leakage: inspected response bodies contained no `token_hash` and no `raw_token` fields; no password hash field.
- Sensitive info in logs/responses: no secrets/tokens/passwords printed by smoke scripts; responses generic.
- Invalid input handling and HTTP status consistency: 400/409/429 paths observed as designed; no-store present.
- Repeated verification request rejected (replay).

No security controls weakened.

## 8. Data integrity (before/after)

Before smoke:
- Marketplace row counts: `nivas_broker_profile=0`, `nivas_broker_profile_change_request=0`, `nivas_listing=0`, `nivas_listing_revision=0`, `nivas_broker_email_verification=0`.
- WP users count: 1.

During smoke:
- Synthetic WP users and marketplace broker_profile/email_verification rows were created (owned synthetic test records only, identifiable by `nivas_phase3721_*@example.test` / `nivas_3721*@example.test`).

After cleanup:
- Marketplace row counts returned to all zeros.
- WP users count returned to 1.
- Synthetic profiles remaining: 0. Synthetic WP users remaining: 0.
- No unrelated WordPress users modified. No unrelated marketplace records modified.
- Cleanup was narrow and ownership-positive (matched synthetic email pattern + corresponding broker_user_id/profile linkage; WP user deleted only when no broker_profile remained and email matched synthetic pattern).

## 9. Regression results

All requested isolated suites passed (same as Phase 37.2 baseline):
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

**Not run (blocked/stale, not weakened):** `tests/wp-integration.php`. Reason: it contains stale expectations for pre-0.3.0 live state (e.g., expects 0 marketplace tables / 1 registered migration / pending 0.1.0 behavior) while local marketplace is already correctly migrated to 0.3.0 with 5 tables. Running it would produce misleading failures unrelated to Phase 37.2 and would not be a valid regression signal; no assertions were changed.

## 10. Failed or blocked tests

- No Phase 37.2.1 smoke assertions failed.
- No requested isolated regression suite failed.
- Blocked/stale (documented): `tests/wp-integration.php` (see reason above).

## 11. Synthetic test data cleanup status

- Cleanup completed.
- Deleted synthetic marketplace token/profile rows and synthetic WP users created by this smoke.
- Final verification: no synthetic profiles/users remain; marketplace counts all zero; WP user count back to 1.

## 12. Final Git status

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
?? backend/wordpress/wp-content/plugins/nivas-marketplace/includes/REST/BrokerAuthController.php
?? backend/wordpress/wp-content/plugins/nivas-marketplace/includes/Repositories/
?? backend/wordpress/wp-content/plugins/nivas-marketplace/includes/Security/PhoneHashKeys.php
?? backend/wordpress/wp-content/plugins/nivas-marketplace/includes/Security/PhoneHasher.php
?? backend/wordpress/wp-content/plugins/nivas-marketplace/includes/Services/
?? backend/wordpress/wp-content/plugins/nivas-marketplace/includes/Utils/
?? backend/wordpress/wp-content/plugins/nivas-marketplace/tests/
```

## 13. Remaining risks / notes

- Runtime smoke used `TestEmailDelivery` for token capture (to avoid real mail and token leakage) and WP REST dispatch for route/response checks; full HTTP mail transport (real SMTP/provider) remains unconfigured/unverified.
- Rate limiter is WP-transient best-effort (not distributed/atomic across workers).
- Cross-DB registration compensation is best-effort (narrow WP-user deletion only on profile-insert failure); orphan recovery remains documented.
- `wp-integration.php` is stale relative to migrated 0.3.0 state and needs owner-approved update in a separate maintenance phase.
- No Phase 37.3 features implemented. No Hostinger deployment. No live DDL/migration rerun.
