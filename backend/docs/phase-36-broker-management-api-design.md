# Phase 36 — Broker Management API Architecture & Contract Design

**Status:** Planning/design only. **No source code implemented. No DB changes. No emails sent.**  
**Date:** 2026-12-22 (local)  
**Environment:** Local MAMP / WordPress plugin backend / PHP 8.2.14 / MySQL 5.7.24  
**DBs:** dedicated `nivas_marketplace` (marketplace data), global `$wpdb` = `nivas` (WordPress core/auth only)  
**Current migration:** 0.2.0 (verified)

## 1. Executive summary

This document defines the Broker Management API architecture and contracts for Nivas Marketplace under the existing `/wp-json/nivas/v1/` namespace. It covers broker self-registration (no phone OTP), mandatory email verification, authentication (email or phone + password), password management, broker profile management, sensitive profile change approval, and account deactivation/reactivation.

The design preserves existing project constraints: WordPress is the identity/authentication system (`wp_users`), marketplace business/profile data lives only in `nivas_marketplace` via the dedicated `wpdb` connection, global `$wpdb` is never replaced, UTC `+00:00` is used for marketplace timestamps, and all SQL is prepared/parameterized. The existing security utilities (`SafeError`, `Nonce`, `RateLimiter`, `Sanitizer`, `Redactor`, `PreparedSql`, `PhoneNormalizer`, `PhoneHasher`) are reused.

**Critical scope decision (owner-approved): phone OTP verification is explicitly removed from Nivas Marketplace.** No OTP send/verify/resend, no SMS/phone-verification provider, no OTP tokens, and no OTP endpoints are designed.

**Readiness:** Design is implementation-ready as an architecture/contract baseline, but several schema/supporting decisions remain unresolved (notably email-verification state/token storage, password-reset token storage, and registration completion state). These are listed as unresolved owner decisions; no schema changes are made in Phase 36.

## 2. Existing architecture assessment

### 2.1 Inspected source files (evidence)

- Plugin/bootstrap: `nivas-marketplace.php`, `includes/Bootstrap.php`, `includes/Installer.php`
- REST: `includes/REST/RestRegistrar.php`, `includes/REST/AbstractController.php`, `includes/REST/HealthController.php`
- Config: `includes/Config/Constants.php`, `includes/Config/Capabilities.php`
- DB: `includes/Database/Connection.php`, `includes/Database/DedicatedWpdb.php`, `includes/Database/Repository.php`, `includes/Database/Migrations.php`, `includes/Database/Migration_0_1_0.php`, `includes/Database/Migration_0_2_0.php`, `includes/Database/SchemaInspector.php`
- Security/utils: `includes/Security/Nonce.php`, `includes/Security/RateLimiter.php`, `includes/Security/SafeError.php`, `includes/Security/Sanitizer.php`, `includes/Security/Redactor.php`, `includes/Security/PreparedSql.php`, `includes/Security/Crypto.php`, `includes/Security/AuditLogger.php` (interface only), `includes/Security/PhoneHasher.php`, `includes/Security/PhoneHashKeys.php`, `includes/Utils/PhoneNormalizer.php`, `includes/Utils/UtcTimestamp.php`
- Admin: `includes/Admin/HealthPage.php`, `includes/Admin/Notices.php`
- Docs: Phase 27/31/32/34/35 reports and schema plan.

### 2.2 Findings

| Area | Current state | Design implication |
|---|---|---|
| Namespace/routes | `/wp-json/nivas/v1/` (`NIVAS_MARKETPLACE_REST_NAMESPACE`), routes registered by `RestRegistrar`; only `GET /health` exists. `AbstractController` enforces callable `permission_callback` and `Cache-Control: no-store`. | Add controllers under `includes/REST/` and register in `RestRegistrar`; keep mandatory permission callbacks. |
| Auth model (WP) | No custom auth. Health endpoint requires `manage_options` + REST nonce for cookie auth. `Nonce::verify_rest_request()` enforces nonce for cookie-authenticated requests; allows auth-header requests to pass nonce check but authorization still applies. | Broker endpoints must use real capability/identity checks; cookie-auth flows need X-WP-Nonce; do not assume JWT. |
| Capabilities/roles | Roles: `nivas_buyer`, `nivas_seller`, `nivas_broker`, `nivas_ops`, `nivas_auditor`. Caps include `nivas_view_own_account`, `nivas_manage_own_account`, `nivas_manage_platform`, `nivas_audit_view`, `nivas_use_rest_api`, `nivas_access_admin_health`. | Use least-privilege caps; add broker-specific/admin-review caps only by explicit approved change (future migration/code decision). |
| DB access | `Connection::get()` returns dedicated `DedicatedWpdb` for `nivas_marketplace`; global `$wpdb` untouched; UTC timezone set on dedicated connection. `Repository` enforces prepared SQL/identifier whitelist. | All marketplace reads/writes go through dedicated connection/repositories; no raw SQL concatenation; no global `$wpdb` for marketplace data. |
| Schema (broker) | `nivas_broker_profile` has broker_user_id (WP user), phone, email, agency_name, office_address, verification_status, account_status, deactivated/reactivated timestamps, wp_email_sync fields, timestamps. No password/token/email-verification columns. `nivas_broker_profile_change_request` stores 4 sensitive requested fields + pending_key unique. | Can support profile, unique phone, one-pending-change, deactivation state. Cannot natively store email verification/reset tokens or "email verified" state without new schema/approved WP mechanism. |
| Phone identity | `PhoneNormalizer` (+91 documented assumption), `PhoneHasher`/`PhoneHashKeys` (HMAC-SHA256, versioned) exist. Profile stores canonical phone (`uq_broker_phone`) not hash; Phase 27 notes hash fields used for inquiry/report tables. | Normalize before uniqueness checks/storage/login lookup. Do not mark verified. Do not expose raw normalization errors with PII. |
| Errors/logging | `SafeError` returns stable codes/generic messages; `Redactor` strips sensitive keys; `AuditLogger` interface exists but no implementation. | All endpoints return safe errors; logs/audit contexts must be redacted; no secrets/tokens/hashes/SQL. |
| Rate limiting | `RateLimiter` transient-based, keyed by hashed user/IP + action; fixed window helper (`check`/`hit`). | Use for login, registration, email verification, resend, password reset, deactivation; add endpoint-specific limits. |

## 3. Approved business requirements

1. Broker self-registration allowed.
2. **Phone OTP verification NOT required (explicitly removed).**
3. Email verification is mandatory.
4. No Admin approval required for initial registration.
5. Broker phone number globally unique.
6. Phone number normalized before storage and uniqueness checks.
7. Login supports email or phone with password.
8. No separate buyer account system.
9. Never mark phone number as verified merely because it was submitted.
10. No `phone_verified` status unless explicitly approved by schema decision.
11. Broker profile stored in `nivas_broker_profile`.
12. Sensitive profile changes require Admin approval.
13. Old approved values remain active until sensitive change approved.
14. Only one pending profile change request per broker (`nivas_broker_profile_change_request`).
15. Deactivation requires password re-entry.
16. Deactivated broker listings are hidden.
17. Reactivation restores eligible previously approved listings.
18. No invented deletion/retention policies.
19. Password reset is email-based only.
20. Passwords stored using secure password hashing (WP/password_hash-compatible).
21. Never expose passwords, password hashes, reset tokens in API responses/logs.

### Sensitive fields (Phase 27 / schema)
Sensitive (Admin approval required, old values remain effective): `phone`, `email`, `agency_name`, `office_address`.  
Non-sensitive (owner-managed by broker, subject to validation): none explicitly named beyond operational fields; proposal below classifies only safe presentation/operational fields as non-sensitive and defaults to Admin review for identity/contact/business fields. Any new non-sensitive field requires explicit approval.

## 4. Explicit phone OTP removal decision

**Owner decision (final for this phase): Phone OTP verification is explicitly removed from Nivas Marketplace.**

Therefore this design excludes:
- Phone OTP send/verify/resend endpoints.
- SMS/WhatsApp/voice OTP providers.
- OTP generation/storage/attempt counters for phone.
- Phone-verification status transitions.
- Any "phone verified" claim/field.

Phone number is still collected (if provided by registration/profile flow), normalized, uniqueness-checked, and stored as approved/profile data per schema rules; it is **not** verified by OTP.

## 5. API route catalogue

All routes are under `nivas/v1` (full path `/wp-json/nivas/v1/...`). All routes require a callable `permission_callback`. All responses use `Cache-Control: no-store` for authenticated/private/sensitive endpoints. JSON request/response bodies use `application/json`.

### 5.1 Registration (no phone OTP)

| Method | Path | Auth | Authorization | Purpose |
|---|---|---|---|---|
| POST | `/broker/register` | Public (nonce not required for anonymous; rate-limited) | Public; creates pending-unverified-email registration flow | Start broker registration (creates WP user + broker profile in pending state) and triggers email verification. |
| POST | `/broker/email/verify` | Public | Public with valid single-use token | Confirm email verification token and complete registration eligibility. |
| POST | `/broker/email/verification/resend` | Public | Public; rate-limited; anti-enumeration | Resend verification email for pending registration. |

**Explicitly not included:** `/broker/phone/otp/send`, `/broker/phone/otp/verify`, `/broker/phone/otp/resend`, any phone OTP route.

### 5.2 Authentication

| Method | Path | Auth | Authorization | Purpose |
|---|---|---|---|---|
| POST | `/broker/auth/login` | Public | Public; rate-limited | Login with email or phone + password. |
| POST | `/broker/auth/logout` | Cookie-auth broker session | Logged-in broker (or any logged-in Nivas user for own session) + valid WP REST nonce | Logout current session. |
| GET | `/broker/me` | Cookie-auth broker session | `nivas_view_own_account` + broker ownership (current user) | Current broker identity/profile summary. |

### 5.3 Password

| Method | Path | Auth | Authorization | Purpose |
|---|---|---|---|---|
| POST | `/broker/password/change` | Cookie-auth | `nivas_manage_own_account` + current broker + nonce | Change password (requires current password). |
| POST | `/broker/password/reset/request` | Public | Public; rate-limited; anti-enumeration | Request password reset email. |
| POST | `/broker/password/reset/confirm` | Public | Public with valid reset token; rate-limited | Confirm reset token and set new password. |

### 5.4 Profile

| Method | Path | Auth | Authorization | Purpose |
|---|---|---|---|---|
| GET | `/broker/profile` | Cookie-auth | `nivas_view_own_account` + own broker profile | Get own broker profile. |
| PATCH | `/broker/profile` | Cookie-auth | `nivas_manage_own_account` + own broker profile + nonce | Update permitted non-sensitive fields only (currently none approved; endpoint may return 400/405 until fields approved). |
| POST | `/broker/profile/change-requests` | Cookie-auth | `nivas_manage_own_account` + own broker profile + nonce | Submit sensitive profile change request. |
| GET | `/broker/profile/change-requests/current` | Cookie-auth | `nivas_view_own_account` + own broker profile | View own current/latest pending/recent change request status (no history list exposed to broker). |

### 5.5 Account lifecycle

| Method | Path | Auth | Authorization | Purpose |
|---|---|---|---|---|
| POST | `/broker/account/deactivate` | Cookie-auth | `nivas_manage_own_account` + own broker profile + nonce | Deactivate own account (password re-entry required). |
| POST | `/broker/account/reactivate` | Cookie-auth or public reactivation flow (see unresolved) | Owner-identity + password re-entry; rate-limited | Reactivate own account. |

### 5.6 Admin operations (separate, admin-protected)

| Method | Path | Auth | Authorization | Purpose |
|---|---|---|---|---|
| GET | `/admin/broker-profile-change-requests` | Cookie-auth admin | `nivas_manage_platform` (or dedicated review cap; unresolved) + nonce where applicable | List pending/reviewable sensitive profile change requests. |
| GET | `/admin/broker-profile-change-requests/{id}` | Cookie-auth admin | `nivas_manage_platform` + review permission | View one request with review context. |
| POST | `/admin/broker-profile-change-requests/{id}/approve` | Cookie-auth admin | `nivas_manage_platform` + nonce | Approve request (transactional). |
| POST | `/admin/broker-profile-change-requests/{id}/reject` | Cookie-auth admin | `nivas_manage_platform` + nonce | Reject request with reason. |

Admin endpoints are designed only; not implemented in Phase 36.

## 6. Request/response contracts

### 6.1 Common conventions

- **Success envelope:** `{ "ok": true, "data": { ... }, "meta": { ...optional... } }`
- **Error envelope (existing SafeError-compatible extension):** `{ "ok": false, "code": "nivas_*", "message": "Safe message", "errors": { "field": ["..."] }? }`
- No stack traces, SQL, secrets, tokens, password hashes, or internal IDs unless needed. Broker IDs may be exposed as WP user ID only where already implied by authenticated "me" context; avoid exposing other users' IDs.
- Timestamps returned as UTC ISO-8601/RFC3339 with timezone `Z` or `+00:00`.
- All write endpoints accept JSON; unknown fields ignored or rejected per endpoint (recommend reject for strictness on auth/registration).
- Rate-limit responses: HTTP 429, `code=nivas_rate_limited`, generic message.

### 6.2 Registration

#### POST `/broker/register`
Request:
```json
{
  "email": "broker@example.com",
  "phone": "+919876543210",
  "password": "string",
  "password_confirmation": "string",
  "agency_name": "string",
  "office_address": "string",
  "accepted_terms": true
}
```
Validation:
- `email`: required, normalized (trim/lowercase host-safe), valid email, max 190, not already used by active/approved broker identity as applicable.
- `phone`: required, normalized via `PhoneNormalizer::normalize()` before uniqueness check/storage; invalid/unsupported => 400.
- `password`: required, min length per WP/password policy (recommend >= 12), confirmation match; never logged.
- `agency_name` required max 190; `office_address` required max 500.
- `accepted_terms`: required true if terms version is required (unresolved legal/product text; do not invent).

Response 202/200 (anti-enumeration-safe):
```json
{ "ok": true, "data": { "registration_status": "pending_email_verification", "email": "b***@example.com" } }
```
Errors: 400 validation, 409 phone conflict (only when safe; see enumeration note), 429 rate-limited, 500 internal.
Notes: Creates WP user with broker role/capability only after approved design choice; stores marketplace profile row; email verification required before login/activation. Exact partial-failure/atomicity is unresolved because WP user and marketplace DB are different systems.

#### POST `/broker/email/verify`
Request: `{ "token": "opaque-token" }`
Response: `{ "ok": true, "data": { "email_verification": "verified", "next": "login" } }`
Errors: 400 invalid/expired/used token (generic), 429.

#### POST `/broker/email/verification/resend`
Request: `{ "email": "broker@example.com" }`
Response (always generic): `{ "ok": true, "data": { "message": "If the account is eligible, a verification email will be sent." } }`
Errors: 429, 400 malformed.

### 6.3 Authentication

#### POST `/broker/auth/login`
Request:
```json
{ "identifier": "broker@example.com OR +919876543210", "password": "string" }
```
Rules:
- Detect identifier type: email if contains `@`; else attempt phone normalization.
- For phone: normalize via `PhoneNormalizer` then lookup `nivas_broker_profile.phone`.
- For email: normalize email; lookup by WP user email / approved broker profile email per decided mapping.
- Authenticate against WP user password (`wp_authenticate`/`wp_check_password` path) after resolving user.
- Deny if no broker profile, wrong role/capability, account deactivated, email not verified (unresolved enforcement point), or verification_status blocks access (unresolved policy).

Response 200:
```json
{
  "ok": true,
  "data": {
    "user": { "id": 123, "display_name": "...", "roles": ["nivas_broker"] },
    "broker_profile": { "verification_status": "pending", "account_status": "active" },
    "auth": { "method": "wordpress_cookie", "rest_nonce": "..." }
  }
}
```
Errors: 401 `nivas_invalid_credentials` (generic, no user existence leak), 403 `nivas_account_inactive`/`nivas_email_not_verified` (only if product approves explicit codes; otherwise generic), 429.

#### POST `/broker/auth/logout`
Request: empty `{}`.
Response: `{ "ok": true, "data": { "logged_out": true } }`
Behavior: WP logout for cookie session; client discards nonce/cookies.

#### GET `/broker/me`
Response: current WP user minimal identity + own broker profile (approved fields only; no hashes/tokens/sync internals except safe status fields). Includes `account_status`, `verification_status`, contact/business fields, timestamps.

### 6.4 Password

#### POST `/broker/password/change`
Request:
```json
{ "current_password": "string", "new_password": "string", "new_password_confirmation": "string" }
```
Rules: require current password verification, WP password update, invalidate/reset sessions per WP policy (recommend keep current session optional; document). No password values logged.

#### POST `/broker/password/reset/request`
Request: `{ "email": "broker@example.com" }`
Response generic anti-enumeration success.

#### POST `/broker/password/reset/confirm`
Request: `{ "token": "opaque", "new_password": "string", "new_password_confirmation": "string" }`
Response: generic success; token single-use.

### 6.5 Profile

#### GET `/broker/profile`
Returns approved profile fields only:
```json
{
  "ok": true,
  "data": {
    "broker_user_id": 123,
    "phone": "+919876543210",
    "email": "broker@example.com",
    "agency_name": "...",
    "office_address": "...",
    "verification_status": "pending|verified|rejected|suspended",
    "account_status": "active|deactivated",
    "created_at": "...",
    "updated_at": "..."
  }
}
```
No wp sync counters/internal secrets.

#### PATCH `/broker/profile`
For non-sensitive fields only. Since current approved sensitive set includes all four profile identity/contact/business fields, default behavior is 400 `nivas_no_supported_fields` unless owner approves a non-sensitive field. Do not allow phone/email/agency_name/office_address here.

#### POST `/broker/profile/change-requests`
Request (only changed sensitive fields):
```json
{
  "requested_phone": "+919876543210",
  "requested_email": "new@example.com",
  "requested_agency_name": "...",
  "requested_office_address": "..."
}
```
Validation:
- At least one field present.
- Normalize phone/email.
- Reject if values identical to current approved values after normalization.
- Reject if broker has pending request (DB unique `pending_key` also enforces).
- Do not apply to active profile.

Response 201:
```json
{ "ok": true, "data": { "change_request": { "id": 10, "status": "pending", "submitted_at": "..." } } }
```
Errors: 400 invalid, 401/403 auth, 409 `nivas_profile_change_pending`.

#### GET `/broker/profile/change-requests/current`
Returns current pending request (or latest own request status summary) without exposing broker history list beyond minimal current status. Do not expose other brokers' requests.

### 6.6 Account lifecycle

#### POST `/broker/account/deactivate`
Request: `{ "current_password": "string", "confirm": true }`
Rules:
- Require authenticated broker.
- Re-verify password.
- Set `account_status='deactivated'`, `deactivated_at=UTC now`, clear `reactivated_at` (or set per policy) in marketplace profile.
- Do not mutate listing rows; listings are hidden by query predicate requiring broker active.
- Invalidate sessions/logout after deactivation (recommended).

Response: `{ "ok": true, "data": { "account_status": "deactivated" } }`

#### POST `/broker/account/reactivate`
Request: `{ "identifier": "email|phone", "password": "string" }` (if public flow) or authenticated with password re-entry (if authenticated flow). **Unresolved owner decision.**
Rules:
- Re-authenticate.
- Set `account_status='active'`, `reactivated_at=UTC now`, clear/keep `deactivated_at` per schema semantics.
- Do not mutate listings. Eligible previously approved listings become visible by existing query rules; expired listings remain expired (`expires_at <= UTC now`).

### 6.7 Admin review

#### GET `/admin/broker-profile-change-requests?status=pending`
Returns paginated minimal review list (no secrets). Includes broker_user_id, submitted_at, requested field diffs/safe values, status.

#### POST `/admin/broker-profile-change-requests/{id}/approve`
Request: `{ "review_note": "optional" }` (only if schema supports; currently not supported). If unsupported, omit.
Rules:
- Transaction on dedicated DB.
- Lock request row (`SELECT ... FOR UPDATE`).
- Ensure still pending.
- Normalize/check phone uniqueness before applying phone change.
- Apply only requested non-null fields to `nivas_broker_profile`.
- Set request `status='approved'`, `decided_at`, `decided_by_user_id`, `effective_at`.
- For email change: apply marketplace profile email; WP `user_email` sync is separate two-phase/operational step per Phase 27 (do not claim atomic cross-DB update).

#### POST `/admin/broker-profile-change-requests/{id}/reject`
Request: `{ "rejection_reason": "string" }` (required, max 500).
Rules: lock row, ensure pending, set rejected + reason + decided metadata; profile unchanged.

## 7. Authentication architecture

### 7.1 Recommended approach (smallest secure fit)

Use **WordPress-native authentication** for identity/passwords and **cookie + REST nonce** for browser-authenticated API calls.

- Password hashing/verification: WordPress APIs (`wp_hash_password`/`wp_check_password`/`wp_authenticate`/`wp_set_password`) which use secure password hashing (bcrypt/portable PHPass-compatible WP stack depending on WP version). Do not implement custom crypto.
- Login endpoint authenticates credentials and establishes WP auth cookie for the broker session; response returns a fresh REST nonce for subsequent cookie-authenticated writes.
- Protected broker endpoints require logged-in WP user, `nivas_broker` role/capability as appropriate, and `Nonce::verify_rest_request()` for cookie-auth state-changing requests.
- Do not issue custom JWTs in v1. A token strategy can be added later only if a non-cookie client is approved.

### 7.2 Login identifier normalization

- Email path: trim, lowercase, `sanitize_email`/validation; reject invalid.
- Phone path: `PhoneNormalizer::normalize()` before lookup. Unsupported country/invalid format => same generic invalid-credentials response (to reduce enumeration/oracle), but log redacted validation category internally.
- Lookup order: determine by `@` presence; do not guess ambiguously.
- If both email and phone could match different accounts (should be impossible by constraints), fail safely and log security event.

### 7.3 Session/token/security controls

| Control | Design |
|---|---|
| Password hashing | WP native; never store plaintext or expose hashes. |
| Session fixation | On successful login/password reset confirm, rely on WP auth cookie issuance; regenerate/issue fresh auth cookies per WP behavior. |
| Token expiry | WP auth cookies follow WP session/token policy. Email verification/reset tokens (future implementation) must be time-limited, hashed-at-rest, single-use. |
| Revocation | Logout clears WP auth cookies; password change/reset should destroy other sessions (`wp_destroy_other_sessions`) after explicit decision. Deactivation should invalidate sessions. |
| Brute force/rate limit | RateLimiter per IP and per identifier hash; stricter on login/reset/verify/resend/register. Generic 401/429. |
| Account status checks | Block deactivated accounts from broker actions; block unverified-email accounts from login until verification (subject to unresolved registration state). |
| Authorization | Server-side capability checks + ownership checks (`current_user_id == broker_user_id`). Never trust client user IDs. |
| CSRF | WP REST nonce for cookie-authenticated writes. |
| Error redaction | Generic auth errors (`nivas_invalid_credentials`) to avoid account enumeration. |

### 7.4 Unresolved auth decisions

- Whether non-cookie clients (mobile SPA/external) are required; if yes, evaluate WP Application Passwords or approved token mechanism (not custom JWT by default).
- Exact login blocking rules for `verification_status` (`pending/rejected/suspended`) and unverified email.
- Session invalidation policy on password change/deactivation/reactivation.

## 8. Email verification architecture

Email verification is mandatory, but current schema has no email-verification token/state columns. This phase defines the workflow/contract; storage requires an approved schema/implementation decision.

### 8.1 Workflow

1. `POST /broker/register` validates input, normalizes phone/email, creates WP user (or pending WP identity) and `nivas_broker_profile` row in a safe pending state.
2. System generates cryptographically secure verification token (e.g., `random_bytes(32)` encoded). Only a **hash** of the token is stored; raw token is sent once via email provider adapter.
3. User clicks/submits token to `POST /broker/email/verify`.
4. Server validates token hash, expiry, unused state, and user binding; marks verification complete; invalidates token.
5. Login allowed only after email verification (recommended).

### 8.2 Security controls

| Control | Requirement |
|---|---|
| Token generation | CSPRNG (`random_bytes`/`wp_generate_password` with high entropy); >= 32 bytes raw before encoding. |
| Token storage | Store only token hash (e.g., HMAC-SHA256 with dedicated secret or password_hash for token) + expiry + used_at + user/request id. Never store raw token. |
| Expiry | Recommended 30-60 minutes (owner decision). |
| Single use | Mark used atomically; reject reuse. |
| Resend | New token invalidates previous active token (recommended) or rate-limited parallel tokens; owner decision. |
| Attempt limits | Per token/user/IP rate limit; lockout/backoff after repeated invalid attempts. |
| Replay | Single-use + expiry + binding to user/email. |
| Rate limiting | Registration, resend, verify endpoints rate-limited. |
| Enumeration | Resend/request responses generic regardless of account existence. |
| Logging | Log event type, hashed user identifier/IP bucket, outcome; no token/email/phone secrets. |
| Transport | HTTPS only; token in POST body preferred over query string. |

### 8.3 State model (proposed)

`unregistered -> pending_email_verification -> email_verified/active_registration -> (normal broker states)`

Current schema lacks explicit email verification fields. Possible future storage options (unresolved): dedicated verification table, WP user meta with hashed token (WP DB side), or marketplace table addition. **No schema change now.**

### 8.4 Email delivery

- Provider not approved. Define `EmailDeliveryInterface`/adapter in implementation phase (send verification/reset email with template id, recipient, context; no secrets in logs).
- No actual emails during Phase 36.
- No provider credentials in code/docs.

## 9. Profile management workflow

### 9.1 Read own profile
- Source of truth: `nivas_broker_profile` joined to current WP user identity.
- Return only approved active values.

### 9.2 Non-sensitive updates
- Current approved sensitive fields are phone/email/agency_name/office_address. No other broker-editable profile fields are defined in schema.
- Therefore `PATCH /broker/profile` is reserved but should reject unsupported/sensitive fields until owner approves specific non-sensitive fields.

### 9.3 Sensitive change request

1. Broker submits changed sensitive fields via `POST /broker/profile/change-requests`.
2. Server authenticates broker, normalizes phone/email, validates.
3. Server rejects if no actual change, invalid data, or pending request exists.
4. Insert `nivas_broker_profile_change_request` with `status='pending'`, `submitted_at=UTC now`, requested fields; `pending_key` VIRTUAL unique enforces one pending request.
5. Old `nivas_broker_profile` values remain effective.
6. Broker can view current request status via `/current`; no history list.

Concurrency: rely on unique `uq_profile_change_one_pending` and catch duplicate-key conflict => 409.

## 10. Admin approval workflow

1. Admin lists pending requests (`status=pending`) and reviews one request.
2. Approve:
   - Begin transaction (dedicated DB).
   - `SELECT ... FOR UPDATE` request row.
   - Validate request is pending and belongs to existing broker profile.
   - For phone change: normalize/canonicalize and ensure no conflict with `nivas_broker_profile.uq_broker_phone`; handle unique conflict as 409.
   - Apply non-null requested fields to `nivas_broker_profile`, update `updated_at`.
   - Mark request approved (`status='approved'`, `decided_at`, `decided_by_user_id`, `effective_at`).
   - Commit.
   - If email changed, enqueue/perform WP email sync as two-phase operation with `wp_email_sync_status` tracking (existing schema fields). Marketplace DB commit must not depend on WP email update success.
3. Reject:
   - Transaction + row lock.
   - Ensure pending.
   - Set `status='rejected'`, `decided_at`, `decided_by_user_id`, `rejection_reason`; no profile mutation.

Audit info available from schema: request id, broker_user_id, requested_* values, status, submitted_at, decided_at, decided_by_user_id, rejection_reason, effective_at. No review_note column exists.

## 11. Deactivation/reactivation workflow

### 11.1 Deactivation (approved)

- Endpoint: `POST /broker/account/deactivate`.
- Requires authenticated broker + WP REST nonce + password re-entry + explicit confirmation.
- On success: `account_status='deactivated'`, `deactivated_at=UTC now`, `reactivated_at=NULL` (recommended; consistent with schema semantics), `updated_at=UTC now`.
- No listing row mutation.
- Session invalidation after deactivation (recommended).

### 11.2 Reactivation

- Requires identity + password re-entry. Delivery mechanism unresolved (authenticated deactivated session vs public login-like reactivation endpoint).
- On success: `account_status='active'`, `reactivated_at=UTC now`, `deactivated_at` retained or cleared per policy (unresolved; schema allows both; must be documented in implementation). No listing mutation.

### 11.3 Listing visibility effect (schema-compatible)

Current `nivas_listing` has no "hidden_by_deactivation" field. Visibility is enforced by query predicates (Phase 27): public listing requires `publication_status='published'`, `moderation_status='approved'`, not expired for inquiry eligibility, and broker `account_status='active'` (and verification gating as applicable).

Therefore:
- **Deactivation hides listings automatically** because broker is no longer active in visibility queries.
- **Reactivation restores eligible previously approved listings automatically** because broker becomes active again; listing rows remain unchanged.
- **Expired listings remain expired** because `expires_at` is unchanged and expiry is derived at query time.

No schema change required. Implementation must not mutate `publication_status`, `moderation_status`, `published_at`, or `expires_at` during deactivation/reactivation.

## 12. Security threat model

| Risk | Mitigation |
|---|---|
| Broken object-level authorization | Resolve broker from authenticated `current_user_id`; never accept broker_user_id from client for own-profile actions; admin endpoints require admin capability. |
| Privilege escalation | Server-side capability checks (`nivas_manage_own_account`, `nivas_manage_platform` etc.); role checks for broker-only routes; no mass assignment of status/role fields. |
| SQL injection | Prepared statements via `$wpdb->prepare`/Repository helpers; identifier whitelist; no SQL concatenation. |
| CSRF | WP REST nonce for cookie-authenticated requests; reject missing/invalid nonce for protected writes. |
| XSS | JSON API only; sanitize inputs; escape on any future admin HTML rendering; no raw HTML reflection. |
| Brute-force login | RateLimiter per IP + identifier hash; generic errors; optional temporary lockout (future). |
| Account enumeration | Generic responses for login failure, reset request, verification resend; consistent timing where practical. |
| Email verification token abuse | CSPRNG tokens, hashed-at-rest, single-use, expiry, rate limits, bind to user/email. |
| Replay attacks | Single-use tokens, state transitions, nonce for cookie writes. |
| Sensitive data exposure | SafeError/Redactor; no passwords/hashes/tokens/secrets/SQL in responses/logs; no-store headers. |
| IDOR | Ownership checks and admin-only review routes; opaque/public IDs only where needed. |
| Concurrent approval race conditions | DB transaction + `SELECT ... FOR UPDATE`; recheck pending status; unique constraints handle conflicts. |
| Unauthorized profile changes | Sensitive changes only via change-request endpoint; direct profile sensitive-field updates forbidden. |
| Unauthorized reactivation | Password re-entry + identity verification + rate limit. |
| Phone OTP threats | **Out of scope (phone OTP removed).** |

## 13. Database access design

All marketplace reads/writes use dedicated `nivas_marketplace` connection (`Connection::get()`/`Repository`). Global `$wpdb` used only for WordPress user/auth operations via WP APIs.

| Workflow | Expected DB interactions |
|---|---|
| Registration | WP: create/find user (WP APIs). Marketplace: check normalized phone uniqueness in `nivas_broker_profile`; insert broker profile row; store verification token state (future schema/storage). |
| Email verify | Marketplace/WP-approved token store: lookup hashed token, validate expiry/unused/user; mark used/verified; activate registration state. |
| Login by email | WP auth by email/username; marketplace: load broker profile by broker_user_id, check account_status/verification. |
| Login by phone | Marketplace: normalize phone, lookup broker profile by `phone` (uq_broker_phone); WP: authenticate resolved user by ID/login with password. |
| Password change/reset | WP user password APIs; token store for reset confirm. No marketplace password columns. |
| Get profile | Marketplace: SELECT own broker profile by broker_user_id. |
| Submit sensitive change | Marketplace: validate/no pending; INSERT `nivas_broker_profile_change_request`; unique pending_key prevents duplicates. |
| Admin approve | Marketplace transaction: lock request/profile; uniqueness check on phone; UPDATE profile; UPDATE request; WP email sync status/update as two-phase. |
| Admin reject | Marketplace transaction: lock request; UPDATE request status/reason/decision metadata. |
| Deactivate/reactivate | WP password verification; Marketplace: UPDATE `nivas_broker_profile.account_status/deactivated_at/reactivated_at/updated_at`. |
| Listing visibility | Read-time query predicate joins/checks broker account_status; no listing writes on deactivation/reactivation. |

No new tables/columns in Phase 36.

## 14. Error response standards

### Standard shape
```json
{
  "ok": false,
  "code": "nivas_validation_error",
  "message": "Invalid request.",
  "errors": { "field": ["Safe message"] }
}
```

### Status/code map

| Case | HTTP | Code |
|---|---:|---|
| Success | 200/201/202 | `ok=true` |
| Validation error | 400 | `nivas_validation_error` / `nivas_invalid_input` |
| Authentication required/invalid credentials | 401 | `nivas_unauthorized` / `nivas_invalid_credentials` |
| Forbidden/ownership/capability | 403 | `nivas_forbidden` |
| Not found | 404 | `nivas_not_found` |
| Conflict (duplicate phone/pending request/state) | 409 | `nivas_conflict` / specific safe code |
| Rate limit | 429 | `nivas_rate_limited` |
| Internal error | 500 | `nivas_internal_error` |

Rules:
- Use generic messages for auth/enumeration-sensitive paths.
- Never return SQL, stack traces, secrets, tokens, password hashes, raw phone hashes, or config values.
- Log redacted internal details via `Redactor`/safe logger.

## 15. Testing strategy

All tests isolated (synthetic wpdb or dedicated temp DB / WP test harness as appropriate). No live marketplace business data inserts/updates/deletes.

### Functional/contract
- Registration success (valid payload) creates pending email-verification state.
- Duplicate phone rejection (normalized equivalent numbers).
- Phone normalization (valid +91 formats, invalid/unsupported country, malformed).
- Email normalization/validation.
- Email verification success (valid token).
- Expired verification token rejected.
- Invalid verification token rejected.
- Reused verification token rejected.
- Verification resend generic response + rate limit.
- Login with email + password.
- Login with phone + password (normalized lookup).
- Invalid password rejected generically.
- Account enumeration protection (login/reset/resend responses).
- Email-based password reset request/confirm.
- Profile read own profile.
- Sensitive profile update blocked from direct PATCH.
- Sensitive profile change request submission.
- One pending change request per broker (DB unique conflict).
- Admin approve/reject flows.
- Deactivation requires password re-entry.
- Deactivation hides listings by query (no listing mutation).
- Reactivation restores eligible approved listings; expired remain expired.

### Security
- Authorization boundaries (own vs other broker, broker vs admin).
- REST nonce required for cookie-auth writes.
- Rate limiting on login/register/verify/resend/reset.
- SQL injection payloads handled by prepared statements.
- CSRF rejection.
- Concurrent profile approval race (transaction/row lock).

### Explicit exclusion
- **No phone OTP tests.** No OTP send/verify/resend tests.

## 16. Unresolved decisions (must be decided before implementation)

### Approved (fixed)
- Phone OTP removed (no OTP flows/endpoints/storage/providers).
- Email verification mandatory.
- Email/phone + password login.
- Global unique normalized phone.
- Sensitive fields require admin approval; old values remain active.
- One pending change request per broker.
- Deactivation requires password re-entry; deactivation hides listings; reactivation restores eligible previously approved listings.
- Password reset email-based only.

### Technical recommendations (not owner-approved decisions)
- Use WordPress-native auth/cookies + REST nonce; avoid custom JWT for v1.
- Store verification/reset tokens hashed, single-use, short expiry.
- Use generic anti-enumeration responses on auth/register/reset/resend.
- Use transaction + `SELECT ... FOR UPDATE` for admin approval.
- Use dedicated email-delivery adapter interface.
- Invalidate sessions on deactivation/password reset (and optionally on password change except current session).

### Unresolved owner decisions / schema gaps
1. **Email verification state/storage:** current schema has no email-verified field/token table. Where to store verification token hash, expiry, used_at, attempt count, and verified state? (marketplace table vs WP meta vs new migration).
2. **Registration partial-failure strategy:** WP user creation and marketplace DB insert are cross-system; define atomic/compensation behavior.
3. **Email uniqueness rule:** is broker email globally unique in marketplace/WP? schema has no unique email constraint.
4. **Email verification resend/attempt/expiry policy:** exact TTL, resend cooldown, max attempts.
5. **Password reset token storage:** no schema/storage defined; WP native reset flow vs custom token store.
6. **Login eligibility rules:** can `pending` verification_status broker log in? can deactivated broker access reactivation endpoint? is email verification required before first login?
7. **Account reactivation route model:** authenticated-only vs public identifier+password endpoint.
8. **Admin capability mapping:** use existing `nivas_manage_platform` or add dedicated `nivas_review_broker_profile_changes` capability.
9. **Sensitive profile field classification final list:** currently all 4 profile fields are sensitive; confirm if any future non-sensitive editable fields exist.
10. **Email change synchronization:** when approved email changes, exact WP `user_email` sync timing/failure handling (schema has `wp_email_sync_*` fields but workflow owner decision still needed).
11. **Audit logging implementation:** `AuditLogger` is interface only; no storage/retention decision.
12. **Terms/privacy acceptance storage:** registration payload may need accepted terms/version fields (schema currently none).
13. **Deactivated_at/reactivated_at semantics on reactivation:** clear `deactivated_at` or retain historical timestamp.

## 16A. Final Owner Decisions — Approved

These decisions were finalized by the owner after Phase 36 review. They are binding for Phase 37 implementation planning/implementation unless superseded by an explicit later owner decision.

### Decision 1: Email Verification Token Storage

Approved approach: Dedicated token storage in the `nivas_marketplace` database.

Requirements:
- Create a dedicated email verification token storage table through a future migration.
- Store only a cryptographic hash of the raw verification token.
- Generate tokens using PHP `random_bytes()`.
- Use at least 32 bytes of cryptographically secure randomness.
- Store token hash, broker/user binding, expiry, used timestamp and required lifecycle metadata.
- Never store or log raw tokens.
- Tokens must be single-use, expiring and resistant to replay.
- Enforce safe atomic token consumption.
- Support resend invalidation and rate limiting.
- Bind every token to the correct user and email identity.
- Email verification must remain separate from broker business verification.

Do not treat email verification as equivalent to `verification_status = verified`.

The actual table design must be documented and tested before migration execution.

### Decision 2: Password Reset

Approved approach: WordPress native password-reset mechanism.

Requirements:
- Do not create a custom password-reset token table.
- Evaluate and use WordPress-native functions:
  - `get_password_reset_key()`
  - `check_password_reset_key()`
  - `reset_password()`
- Verify compatibility with the installed WordPress version before implementation.
- Build the broker REST workflow around the native mechanism.
- Use generic anti-enumeration responses.
- Apply rate limiting.
- Never expose reset keys, passwords or password hashes.
- Ensure successful reset invalidates the reset key.
- Evaluate and implement appropriate session invalidation.
- Do not directly manipulate WordPress password hashes.
- Keep password reset email-based only.

If any proposed native function is unavailable or incompatible, stop and document the issue instead of silently implementing a custom token system.

### Decision 3: Broker Reactivation

Approved:

Public reactivation endpoint using:
- Identifier (email or normalized phone)
- Password

Requirements:
- Strict rate limiting.
- Generic authentication failures.
- Verify the WordPress password.
- Resolve the correct broker profile.
- Reactivate only eligible deactivated accounts.
- Prevent reactivation of rejected or suspended brokers unless an explicit business rule allows it.
- Do not expose whether an account exists.
- Do not allow client-supplied broker IDs.
- Verify all state transitions server-side.

### Decision 4: Admin Review Capability

Approved:

Create a dedicated capability:

`nivas_review_broker_profile_changes`

Requirements:
- Do not rely exclusively on `nivas_manage_platform` for broker profile review.
- Assign the dedicated capability only to explicitly authorized administrative roles.
- Follow existing capability registration conventions.
- Add capability checks to every admin review route.
- Never trust client-supplied roles or capabilities.
- Preserve existing administrative permissions.
- Document capability assignment and revocation behavior.

### Decision 5: Broker Email Uniqueness

Approved:

Broker email must be globally unique.

Requirements:
- Normalize email consistently.
- Check uniqueness across broker accounts.
- Check WordPress user email conflicts.
- Prevent two broker profiles from sharing an email.
- Consider concurrent registration and approval races.
- Do not assume marketplace email uniqueness is guaranteed by the current schema.
- Document the required database constraint and WordPress synchronization strategy.
- Ensure approved email changes update the appropriate WordPress user email safely.

### Decision 6: Terms Acceptance

Approved:

Store terms acceptance, terms version and acceptance timestamp.

Requirements:
- Store acceptance explicitly.
- Store the accepted terms version.
- Store UTC timestamp using the existing UTC conventions.
- Do not assume acceptance merely because the registration request contains an unchecked or missing field.
- Registration must require explicit acceptance.
- Define a safe schema migration for the required fields.

## 17. Implementation sequence

1. **Owner decisions / schema gap review** (resolve items in §16; approve any needed migration before code).
2. **Contracts freeze**: finalize endpoint paths, payloads, error codes, auth requirements.
3. **Domain/services**: broker identity resolver (email/phone), registration service, verification token service, password service (WP wrappers), profile/change-request service, account lifecycle service.
4. **Repositories (dedicated DB)**: broker profile repository, profile-change-request repository; transaction helpers.
5. **REST controllers**: register/verify/login/logout/me/password/profile/change-request/deactivate/reactivate/admin review; mandatory permission callbacks.
6. **Security controls**: rate limits, nonce checks, anti-enumeration, redacted logging/audit hooks.
7. **Email adapter interface**: stub/no-op for local; real provider later by owner-approved integration.
8. **Tests**: unit + integration (isolated WP test env/temp DB), security/authorization/race tests.
9. **Admin UI/API wiring** (separate phase after endpoint approval).

## 18. Risks and mitigation

| Risk | Impact | Mitigation |
|---|---|---|
| Email verification required but schema lacks token/state | Blocks secure implementation | Resolve storage via approved migration/WP mechanism before Phase 37. |
| Cross-system registration (WP user + marketplace DB) | Partial failure/orphan records | Define compensation/transaction boundary; idempotent retry; cleanup job only if approved. |
| Account enumeration via login/reset/resend | Privacy/security leak | Generic responses/messages/timing discipline. |
| Phone normalization mismatch | Duplicate or unreachable accounts | Use single `PhoneNormalizer` everywhere; reject unsupported country codes safely. |
| Concurrent admin approvals | Double-apply/conflict | DB transaction + row lock + pending-state check + unique constraints. |
| Email change desync (WP vs marketplace) | Login/contact confusion | Two-phase sync status using existing wp_email_sync fields; operational retry. |
| Deactivation/reactivation ambiguity | Wrong listing visibility | Use query-time broker account_status; never mutate listing statuses/timestamps. |
| Missing audit storage | Limited forensic traceability | Add approved audit implementation later; log redacted events now. |

## 19. Implementation readiness verdict

**READY FOR OWNER REVIEW — NOT READY FOR IMPLEMENTATION without resolving schema/storage decisions.**

Ready now:
- Route/contract architecture, security model, and workflow design aligned with approved business rules.
- Phone OTP fully excluded.
- Existing schema supports phone uniqueness, profile storage, one-pending-change, account status, and listing visibility via broker status.

Blocked/needs owner decision before Phase 37:
- Email verification token/state storage (mandatory feature, missing schema support).
- Password reset token storage/flow choice.
- Registration partial-failure/atomicity policy.
- Login/reactivation eligibility and admin capability mapping.

No source code, DB schema, migration, wp-config, frontend, or live data was changed in Phase 36. No emails sent. No phone OTP designed/implemented.