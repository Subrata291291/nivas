# Phase 37.2 — Broker Registration & Email Verification (Implementation Report)

**Status:** COMPLETE (Phase 37.2 scope only; local code/tests; no live DDL).  
**Date:** 2026-12-22 (local)  
**Scope implemented:** Broker registration, email verification token service, email verification, resend, email delivery adapter, registration failure recovery, isolated tests.  
**Not implemented (by design):** login, logout, password reset, password change, profile editing, admin approval, account deactivation/reactivation, Phase 37.3. No phone OTP. No migration 0.3.0 rerun. No new live DDL.

## 1. Mandatory audit (before coding)
Inspected: `nivas-marketplace.php`, `Bootstrap.php`, `RestRegistrar.php`, `AbstractController.php`, `Constants.php`, `Capabilities.php`, `Connection.php`, `DedicatedWpdb.php`, `Repository.php`, `Migrations.php`, `Migration_0_1_0.php`–`Migration_0_3_0.php`, `SchemaInspector.php`, `Nonce.php`, `RateLimiter.php`, `SafeError.php`, `Sanitizer.php`, `Redactor.php`, `PreparedSql.php`, `Crypto.php`, `AuditLogger.php`, `PhoneHasher.php`, `PhoneHashKeys.php`, `PhoneNormalizer.php`, `UtcTimestamp.php`, `HealthController.php`, `Installer.php`, and Phase 27/36/37.1–37.1.3 docs.

Confirmed existing 5-table marketplace schema (Migration 0.3.0): `nivas_broker_profile`, `nivas_broker_profile_change_request`, `nivas_listing`, `nivas_listing_revision`, `nivas_broker_email_verification` (schema fixture/spec + prior live 37.1.3 report). No schema changes made.

Git status was dirty before work and preserved (no commit/push/reset/clean/stash; no existing work deleted/overwritten).

## 2. Architecture / files

### New files (Phase 37.2)
- `includes/Utils/EmailNormalizer.php` — trim/lowercase, `is_email`/`sanitize_email` validation, max 190 chars, throws PII-free invalid-email error.
- `includes/Services/EmailDelivery.php` — delivery interface (`send_broker_verification_email(email, raw_token): bool`).
- `includes/Services/WpEmailDelivery.php` — WP `wp_mail()` adapter (no provider credentials in code; real provider can be wired via WP mail transport/filters/config).
- `includes/Services/TestEmailDelivery.php` — in-memory test adapter (captures token for isolated tests only; supports forced failure; never used for public API token exposure).
- `includes/Repositories/BrokerProfileRepository.php` — dedicated-DB broker_profile lookups/create/mark email verified (prepared SQL / wpdb insert-update).
- `includes/Repositories/EmailVerificationRepository.php` — token create/find-valid/atomic consume/invalidate/count-recent (prepared SQL; null optional fields omitted on insert).
- `includes/Services/BrokerRegistrationService.php` — registration/verify/resend business logic, validation, rate limits, token lifecycle, recovery behavior.
- `includes/REST/BrokerAuthController.php` — public REST controller (allowlisted JSON fields only; no-store safe responses).
- `tests/phase-37-2-registration.php` — isolated Phase 37.2 tests (temp MySQL DB created/dropped; WP user/mail/transient stubs; no live nivas/nivas_marketplace writes).

### Modified files
- `includes/REST/RestRegistrar.php` — registers `BrokerAuthController` (Phase 37.2 routes only). Existing `HealthController` unchanged.

### Existing files intentionally not changed for 37.2
- No migrations/schema/DDL changed. `Migration_0_3_0` not rerun. No wp-config/WP core/frontend changes.

## 3. Endpoint contracts (registered)

Namespace: `/wp-json/nivas/v1/` (existing). All responses are JSON with `code` + `message` and `Cache-Control: no-store`. No stack traces/SQL/internal details.

### POST `/broker/register` (public)
Request (allowlisted):
```json
{
  "email": "broker@example.com",
  "phone": "+911234567890",
  "password": "...",
  "password_confirmation": "...",
  "agency_name": "...",
  "office_address": "...",
  "accepted_terms": true,
  "terms_version": "v1"
}
```
Behavior:
- Normalizes email (trim/lowercase/validate/max 190) and phone via `PhoneNormalizer::normalize()` (canonical E.164, documented +91 assumption preserved).
- Validates required fields, `accepted_terms === true`, `terms_version` (1..64), password length 8..128, confirmation match, basic strength (>=3 classes, not equal to email).
- Preflight conflicts: WP `email_exists()`, marketplace email/phone uniqueness; DB unique constraints remain final guard.
- Creates WP user (role `nivas_broker`) using WP-native password hashing (`wp_insert_user`); no password/token logging.
- Creates marketplace broker_profile in pending business-verification state (`verification_status='pending'`, `account_status='active'`, `email_verified_at=NULL`, `verified_at` unchanged/NULL). Stores `terms_accepted_at` (UTC DATETIME(6)) and `terms_version`. No phone verification. No admin approval.
- Creates email verification token and attempts delivery.
Success responses:
- `201 nivas_registration_pending_verification` — registration received; email verification required.
- `201 nivas_registration_pending_verification_delivery` — registration/profile created but delivery failed; recoverable via resend (no token leakage).
Error examples: `400 nivas_invalid_email|nivas_invalid_phone|nivas_invalid_agency_name|nivas_invalid_office_address|nivas_terms_required|nivas_invalid_terms_version|nivas_invalid_password|nivas_password_mismatch|nivas_weak_password`, `409 nivas_email_unavailable|nivas_phone_unavailable|nivas_registration_conflict`, `429 nivas_rate_limited`.

### POST `/broker/email/verify` (public)
Request: `{ "token": "opaque-token" }`
Behavior:
- Validates token format (bounded, base64url-safe charset), hashes with SHA-256.
- Looks up active token by hash (`unused`, `not invalidated`, `not expired`, UTC comparison).
- Verifies broker profile exists and email binding matches token email/profile email.
- Atomically consumes token (`UPDATE ... WHERE used_at IS NULL AND invalidated_at IS NULL AND expires_at > now LIMIT 1`, affected rows must be 1).
- Sets `email_verified_at` (UTC) and `updated_at`; invalidates remaining active tokens for same broker. Does **not** set `verification_status='verified'` (business verification remains separate).
- Generic invalid/expired/used/invalidated/binding-mismatch failure: `400 nivas_invalid_verification_token` ("invalid or expired"). Success: `200 nivas_email_verified`.

### POST `/broker/email/verification/resend` (public)
Request: `{ "email": "broker@example.com" }`
Behavior:
- Always returns generic `200 nivas_verification_resend_accepted` for unknown/non-eligible/verified/rate-limited cases (anti-enumeration).
- Normalizes email; if eligible pending broker profile exists and not email-verified, applies cooldown/max attempts (best-effort), invalidates previous active tokens, creates new token, attempts delivery.
- No account existence disclosure; no token in response/log.

## 4. Token lifecycle / security controls
- Generation: `random_bytes(32)` -> base64url opaque token (raw delivered only via adapter). Only SHA-256 hex hash stored (`token_hash`, CHAR(64), unique).
- Expiry: 30 minutes (UTC). Stored as `expires_at` DATETIME(6) UTC.
- Single-use: `used_at` set by atomic conditional UPDATE; replay fails.
- Invalidation: previous active tokens invalidated on resend and after successful verification (`invalidated_at`).
- Binding: token row stores `broker_user_id` + normalized `email`; verification checks both against profile.
- Concurrency: atomic consume uses conditional UPDATE; two simultaneous consumes cannot both succeed (test covered). DB unique `uq_email_verification_token_hash` protects hash uniqueness.
- Rate limiting (best-effort, WP transient): registration 10/hour/IP; verify 20/hour/IP; resend 10/hour/IP plus per-broker cooldown 60s and 5/hour.
- Max attempts default documented: 5 resends/hour per broker/IP combination and 60s cooldown (rate-limit based; adjustable constants). Verify attempts limited by IP rate limit + atomic single-use token.
- No raw tokens in logs/responses. Errors generic. No stack traces/SQL errors.

## 5. Email delivery adapter
- Interface: `Services\EmailDelivery`.
- Default: `WpEmailDelivery` uses `wp_mail()` (WordPress-compatible). No credentials in source; real provider can be configured later via WP mail transport/filter/SMTP plugin or a replacement adapter implementing the interface.
- Test: `TestEmailDelivery` (in-memory capture, can simulate failure). Not wired for production responses.
- Delivery success is only claimed when adapter returns true. On delivery failure during registration, registration remains pending/recoverable (`nivas_registration_pending_verification_delivery`).

## 6. Cross-database registration consistency / recovery
WP users and marketplace tables are in separate DBs (no distributed transaction).

Handled cases:
1. **WP user creation succeeds, marketplace profile insert fails:** narrow compensation deletes only the just-created WP user (`wp_delete_user`, only after ABSPATH include when available). If deletion unavailable/fails, returns conflict and this is a documented orphan-recovery case (no unrelated users touched).
2. **Profile creation succeeds, token creation/delivery fails:** profile/user kept; returns 201 recoverable pending-verification state; resend can issue a new token.
3. **Email delivery fails:** same as (2); no false "delivered" claim.
4. **Duplicate request / concurrent same email or phone:** preflight checks + WP unique email/username behavior + DB unique constraints (`uq_broker_email`, `uq_broker_phone`) block duplicates; service returns safe conflict.
5. **Retry after partial failure:** resend path supports pending unverified accounts; registration conflicts are reported safely; no automatic unsafe deletion.

Documented recovery procedures:
- Orphan WP user without broker_profile (rare compensation failure): admin/operator compares WP user ID/email to marketplace profile; delete/repair only that verified orphan account via controlled admin procedure.
- Profile exists but no active token / delivery failed: use resend endpoint.
- Invalidation happened but token creation/send failed on resend: cooldown was not consumed on failure; user may retry after cooldown/rate-limit window; operator may inspect token rows by broker_user_id.

## 7. Tests / regression

### New isolated tests (temp MySQL DB, dropped after run; no live nivas/nivas_marketplace data)
Command:
`C:\MAMP\bin\php\php8.2.14\php.exe backend\wordpress\wp-content\plugins\nivas-marketplace\tests\phase-37-2-registration.php`

Result: **PHASE 37.2 TOTAL: 44 assertions passed, 0 failed** (exit 0)

Covers: valid registration; invalid email/phone/password; password mismatch; missing terms/invalid terms version; duplicate email/phone; WP email conflict; token hash stored (raw not stored); verify success sets `email_verified_at`; atomic consume/replay rejected; expired/invalid token rejected; resend invalidates old token and issues new; resend anti-enumeration (unknown/already verified) with no active token issuance; delivery failure leaves recoverable pending registration.

### Existing isolated regression suites (all pass)
- `tests/run.php` — 136 passed, 0 failed
- `tests/schema-inspection.php` — 78 passed, 0 failed
- `tests/migration-0.1.0.php` — 70 passed, 0 failed
- `tests/migration-0.2.0.php` — 79 passed, 0 failed
- `tests/migration-0.3.0.php` — 40 passed, 0 failed
- `tests/phase-30-1-recovery.php` — 21 passed, 0 failed
- `tests/phase-30-2-recovery.php` — 37 passed, 0 failed
- `tests/phase-32-recovery.php` — 21 passed, 0 failed
- `tests/phase-35-cascade.php` — 25 passed, 0 failed
- `tests/phase-37-1-recovery.php` — 34 passed, 0 failed

**Not run:** `tests/wp-integration.php` (live WP bootstrap integration script). Not run because it contains stale expectations for pre-0.3.0 live state (e.g., expects 0 marketplace tables / 1 registered migration) and would be misleading against the already-migrated local environment; it also targets live local WP/MAMP. No live migration/DDL was executed.

## 8. Security / safety notes
- Local MAMP only. No Hostinger/remote.
- No wp-config.php changes. No WordPress core changes. No frontend changes.
- No migration 0.3.0 rerun. No new live DDL.
- No secrets/passwords/tokens exposed. Raw email verification token is never stored and never returned by API.
- No phone OTP.
- Public endpoints have explicit `permission_callback`.
- RateLimiter is best-effort (transients); not a distributed/atomic guarantee across all PHP workers.
- Registration compensation is narrow (only just-created WP user) and documented.

## 9. Remaining owner decisions / follow-ups (not implemented)
- Resend/attempt/expiry policy values (defaults used: 30 min TTL, 60s cooldown, 5 resends/hour, 10 register/hour/IP, 20 verify/hour/IP).
- Password reset native WP integration details (Phase 37.3+).
- Registration cross-system atomicity/compensation policy hardening (current best-effort documented).
- Login eligibility rules (email verified + business verification + account active etc.) for 37.3.
- Reactivation/deactivation semantics (`deactivated_at`/`reactivated_at`) and admin cap assignment scope beyond administrator.
- Email-change WP sync timing/failure handling.
- Audit log storage/retention.
- Terms legal text/version source and `terms_*`/`email_verified_at` nullability enforcement strategy.
- Real email provider configuration (replace/wrap `WpEmailDelivery`).

## 10. Git status (after implementation)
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
