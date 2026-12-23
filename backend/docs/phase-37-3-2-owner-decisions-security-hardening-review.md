# Phase 37.3.2 — Owner Decisions & Security Hardening Review

**Status:** REVIEW COMPLETE (documentation-only).  
**Date:** 2026-12-22 (local)  
**Scope:** Read-only audit of unresolved Phase 37.3 business/security decisions. No code changed. No DDL. No migration run/rerun. No endpoints added. No login/reactivation implemented.

## 1. Executive summary

Phase 37.3 implemented the independent broker account/profile/admin flows (logout, me/profile read, password change, WP-native password reset request/confirm, profile change-request submit/current, admin list/get/approve/reject, deactivation) and Phase 37.3.1 runtime smoke confirmed the registered routes work on local WP/MAMP. Two business-critical endpoints remain intentionally unimplemented: **broker login** and **broker reactivation**. The smoke test also exposed policy/consistency gaps that must be decided before implementation: deactivated sessions can still access authenticated read endpoints; reactivation timestamp semantics are unresolved; admin approval is not fully transaction-guarded across read/apply/decide; email-sync failure has no retry mechanism; and some text fields are SQL-safe but not strictly validated.

This document separates approved facts from unresolved owner decisions and labels recommendations as **PROPOSED — OWNER APPROVAL REQUIRED**.

## 2. Current approved behavior (verified)

Source of truth inspected: Phase 36 design (`16A Final Owner Decisions — Approved`), Phase 37.2/37.2.1/37.3/37.3.1 reports, and actual source.

| Area | Approved / implemented fact | Evidence |
|---|---|---|
| Phone OTP | Explicitly removed. No OTP endpoints/storage/provider. | Phase 36; no OTP routes in `RestRegistrar`. |
| Email verification | Mandatory; dedicated marketplace token table; hash-only (`random_bytes`, SHA-256); single-use/expiring/atomic consume; resend invalidation; bound to user+email; separate from business verification. | Phase 36 Decision 1; 37.2 code/tests/smoke. |
| Password reset | WP-native only (`get_password_reset_key`, `check_password_reset_key`, `reset_password`); no custom reset token table; generic anti-enumeration; rate-limited; no key/password/hash exposure. | Phase 36 Decision 2; `BrokerAccountService::request_password_reset/confirm_password_reset`. |
| Password change | Authenticated; current password verified; WP-native `wp_set_password()`. | `BrokerAccountService::change_password`. |
| Reactivation model (model only) | Public identifier (email/normalized phone) + password; strict rate limit/generic failures/no account existence leak/no client broker ID. | Phase 36 Decision 3. **Endpoint not implemented**. |
| Admin review capability | Dedicated `nivas_review_broker_profile_changes`. | Phase 36 Decision 4; `Capabilities.php`; admin controller permission checks. |
| Broker email uniqueness | Globally unique; normalize/check WP+marketplace; recheck at approval. | Phase 36 Decision 5; registration/change-request/approval code. |
| Terms acceptance | Explicit acceptance + version + UTC timestamp stored. | Phase 36 Decision 6; registration service/schema. |
| Sensitive profile fields | `phone,email,agency_name,office_address` require admin-approved change request; old values remain active until approval. | Phase 36/schema; `submit_profile_change_request`/admin approve. |
| One pending change request | Enforced by pending flow and unique pending_key in schema. | Migration 0.1.0 schema; service conflict check. |
| Deactivation | Authenticated broker; password re-entry + explicit confirm; `account_status='deactivated'`; `deactivated_at` UTC set; listing rows not mutated. | `BrokerAccountService::deactivate_own_account`; 37.3.1 smoke. |
| Login endpoint | Not registered/implemented. | `RestRegistrar` has no login route; no login controller method. |
| Reactivation endpoint | Not registered/implemented. | `RestRegistrar` has no reactivation route. |

## 3. Unresolved owner decisions

| # | Decision needed | Why unresolved | Blocks |
|---|---|---|---|
| D1 | Login eligibility matrix (email verification, business verification status, account status) | Phase 36 unresolved #6; no owner-approved rule. | Login endpoint implementation. |
| D2 | Login failure disclosure policy (generic vs status-specific) | Security/UX tradeoff not approved. | Login + frontend error mapping. |
| D3 | Deactivated-session policy (invalidate sessions on deactivation? block every protected request by account_status?) | 37.3.1 observed `/broker/me` still accessible after deactivation in existing session; session invalidation policy unresolved. | Deactivation hardening, auth middleware/policy. |
| D4 | Reactivation timestamp semantics (`deactivated_at`/`reactivated_at` clear/retain/history) | Phase 36 unresolved #13. | Reactivation endpoint. |
| D5 | Reactivation eligibility/business rules (email verification still valid? business status preserved? rejected/suspended blocked?) | Decision 3 gives constraints but not full matrix. | Reactivation endpoint. |
| D6 | Session invalidation policy for password change/reset/deactivation/reactivation/logout-all | Phase 36 unresolved. | Auth/security hardening. |
| D7 | Password reset confirm API contract (`token` only vs `token+login/email`) | WP-native `check_password_reset_key()` requires login; current implementation accepts `login`/`email` alias. | Final API contract. |
| D8 | Admin approval transaction/locking strategy and partial-failure policy | Current code not fully transactional across read/apply/decide/WP sync. | Concurrency hardening. |
| D9 | Email-sync failure retry mechanism (manual/admin/scheduled) and authority rules | No retry job; failure recorded only. | Ops/recovery implementation. |
| D10 | Input validation hardening policy (strict charsets vs preserve free text) | SQLi-safe but permissive text storage observed. | Validation hardening. |

## 4. Login eligibility decision matrix (PROPOSED — OWNER APPROVAL REQUIRED)

**Legend:** "Allow session" = issue authenticated WP session / allow login. "Deny" = no session. "Protected actions restricted" = session may exist but broker actions blocked.

| Email verified (`email_verified_at`) | Business `verification_status` | `account_status` | Proposed login | Proposed protected broker actions | Proposed response | Rationale / risk |
|---|---|---|---:|---:|---|---|
| NULL | pending | active | **Deny** | N/A | 403 generic "account not eligible for login" / same class as auth failure (decision needed) | Email verification mandatory (approved). Prevents unverified-email takeover/use. |
| NULL | approved/rejected/suspended | active | **Deny** | N/A | 403 generic | Email not verified; state should not normally occur but must fail closed. |
| NOT NULL | pending | active | **Deny (recommended)** | N/A | 403 generic "account pending review/not eligible" | Registration requires no admin approval for initial registration, but business verification is separate; logging in before approval exposes broker surface prematurely. *Owner may choose Allow+restricted.* |
| NOT NULL | approved | active | **Allow** | Allow (normal broker capabilities) | 200 + session + nonce | Normal case. |
| NOT NULL | rejected | active | **Deny (recommended)** | N/A | 403 generic | Rejected business should not access broker operations. |
| NOT NULL | suspended | active | **Deny (recommended)** | N/A | 403 generic | Suspended business must be blocked. |
| NOT NULL | approved | deactivated | **Deny** | N/A | 403 generic (no existence/state leak beyond generic) | Deactivated account must not re-enter normal broker flows except approved reactivation flow. |
| NOT NULL | pending/rejected/suspended | deactivated | **Deny** | N/A | 403 generic | Fail closed. |
| NULL | any | deactivated | **Deny** | N/A | 403 generic | Fail closed. |

**Additional proposed rules (OWNER APPROVAL REQUIRED):**
- Do not disclose whether email is unverified vs business pending vs rejected vs suspended via distinct public messages; use generic "not eligible" / generic auth failure where anti-enumeration applies.
- Do not establish a WP-authenticated broker session for ineligible accounts.
- On every protected broker/admin-self request, re-check marketplace profile `account_status` and `verification_status` (and email_verified_at where required) server-side; do not rely on stale session alone.
- Deactivated accounts: deny broker actions; allow only explicitly approved reactivation path (when implemented).
- Rejected/suspended should not be distinguishable publicly.

## 5. Deactivation and session policy analysis

### Observed current behavior
- `deactivate_own_account()` verifies current password + `confirm===true`, checks profile exists, idempotently returns if already deactivated, sets `account_status='deactivated'` and `deactivated_at=UTC now` via `BrokerProfileRepository::deactivate()`. It does **not** clear `reactivated_at`, does **not** invalidate WP sessions, does **not** mutate listings. (Source: `BrokerAccountService.php`, `BrokerProfileRepository.php`.)
- 37.3.1 smoke: after deactivation, authenticated `/broker/me` still returned 200 with `account_status='deactivated'` in same session.

### Options

| Option | Description | Pros | Cons |
|---|---|---|---|
| A | Invalidate all WP sessions on deactivation + enforce account_status check on every protected request | Strongest containment; stolen existing session cannot continue. | Requires owner-approved session policy; may surprise users on other devices. |
| B | Keep sessions but enforce account_status check on every protected request | Minimal session disruption; blocks actions immediately. | Existing session still authenticated at WP layer; relies on every route checking status. |
| C | Current behavior (no invalidation, no status gate) | None | **Unsafe/inconsistent**; deactivated broker can still use protected endpoints. |

**PROPOSED — OWNER APPROVAL REQUIRED:** Option A (invalidate sessions on deactivation) plus Option B (defense in depth: every protected broker endpoint checks `account_status='active'` and eligibility). Also:
- `/broker/me`: return 403/401 for deactivated broker session, or return minimal status only if owner wants deactivated-user visibility; recommended deny/limited response.
- Logout: remain available even for deactivated session (safe).
- Password reset keys: do not proactively revoke WP reset keys on deactivation unless owner approves; but deactivated account should not be able to use reset to regain broker access without reactivation policy.
- Listings: no row mutation (already approved). Public visibility must filter by broker `account_status='active'` and business verification rules at query time.

## 6. Reactivation timestamp analysis

Current schema fields: `deactivated_at DATETIME(6) NULL`, `reactivated_at DATETIME(6) NULL` (Migration 0.1.0). No lifecycle history table.

| Option | Behavior | Pros | Cons |
|---|---|---|---|
| A | Keep original `deactivated_at`; set `reactivated_at` on each reactivation | Preserves last deactivation moment; simple. | Loses full history for repeated cycles; ambiguous after multiple deactivations. |
| B | Clear `deactivated_at` on reactivation; set `reactivated_at` | Clean current-state semantics. | Loses last deactivation timestamp. |
| C | Add separate lifecycle event/audit table; keep current-state fields as latest snapshot | Full auditability, supports repeated cycles/reporting. | Requires schema migration + owner approval; more work. |

**Compatibility with current schema:** A and B are schema-compatible now. C requires new table (not approved).

**PROPOSED — OWNER APPROVAL REQUIRED:** Option A for now (schema-compatible, minimal): on reactivation set `account_status='active'`, set `reactivated_at=UTC now`, keep `deactivated_at` as last deactivation timestamp; on next deactivation set `deactivated_at=UTC now` and clear `reactivated_at` (or keep per policy—must be decided). Record future Option C as audit enhancement. Also require: email verification must remain valid (`email_verified_at` unchanged); business verification status preserved (do not auto-approve); rejected/suspended cannot reactivate unless explicit owner rule; reactivation requires identifier+password (already approved) and rate limiting/generic failures.

## 7. Input validation audit

Prepared SQL is used (good) but is not a substitute for input validation.

| Field | Current behavior (source) | Risk | Proposed hardening (OWNER APPROVAL REQUIRED) |
|---|---|---|---|
| Email | `EmailNormalizer`: trim, lowercase, max 190, `is_email`, `sanitize_email` equality check. | Low; good. | Keep. Consider rejecting control chars explicitly. |
| Phone | `PhoneNormalizer`: trim, max 32, strips separators, +91/0091/0 handling, E.164 output. | Low; good but India-only assumption. | Keep; document country-code limitation. |
| Agency name | `trim`, required non-empty, max 190; no charset/control-char filter. | Medium: can store arbitrary/control chars/markup-like text. | Allow Unicode letters/numbers/spaces/punctuation; reject ASCII control chars except maybe none; keep length 190. Do not HTML-escape at storage (escape at output). |
| Office address | `trim`, required non-empty, max 500; no charset/control-char filter. | Medium same as above. | Same policy; max 500. |
| Rejection reason | `trim`, required 1..500; no charset/control-char filter. | Medium. | Allow admin free text but reject control chars; max 500. |
| Password | length 8..128, strength >=3 classes, not equal to email; confirmation match. | Low/medium. | Keep; consider common-password blocklist later (owner decision). Never log. |
| Reset token/login | token non-empty string; login/email string; WP-native check validates. | Low. | Bound length/charset for token/login inputs; generic errors. |
| IDs (`id` route param) | cast to `(int)`. | Low. | Keep; enforce >0. |
| Status filter (`admin list`) | allowlist `pending|approved|rejected` else empty. | Low. | Keep. |
| terms_version | trim, 1..64. | Low. | Keep; restrict to safe charset `[A-Za-z0-9._-]` if owner approves. |
| `confirm` | strict `=== true`. | Low. | Keep. |
| Pagination | not exposed in admin list controller currently (service has limit/offset but controller doesn't accept). | Low now. | If added: cap limit, min offset >=0. |

**Priority:** P1 control-char rejection/length bounds for name/address/reason; P2 token/login length bounds; P3 terms_version charset; P4 common-password policy.

## 8. Admin concurrency analysis

### Current implementation (source)
- `admin_approve_change_request()`: loads request by id; checks status pending in PHP; loads profile; rechecks email/phone uniqueness; updates marketplace profile fields (`update_sensitive_fields`); attempts WP email sync (`wp_update_user`); then calls `mark_decided(... WHERE status='pending')` and fails if affected rows not 1; returns updated row.
- `mark_decided()` is atomic for status transition: `UPDATE ... SET ... WHERE id=%d AND status='pending'`.
- No DB transaction. No `SELECT ... FOR UPDATE`. No lock around uniqueness check + apply + decide.
- Rejection uses same atomic `mark_decided` guard.

### Findings
- **Pending-state transition:** atomic at SQL level (good) — duplicate final decision blocked.
- **Race window:** two concurrent approvals can both read pending before either marks decided; both may pass uniqueness checks; both may apply profile updates; first mark_decided wins, second gets 409. Result: profile may be updated twice (same values likely) but side effects (WP email sync attempts, counters/timestamps) can duplicate; also possible inconsistent "approved" response vs which write won.
- **Uniqueness race:** check-then-update without lock/transaction can race with another approval/registration.
- **Cross-DB transaction:** not possible (WP DB and marketplace DB are separate). Do not assume.
- **WP email sync inside/outside transaction:** WP sync must be outside marketplace transaction (external system). Marketplace apply+decision should be transactionally grouped.

**PROPOSED — OWNER APPROVAL REQUIRED (MySQL 5.7.24 compatible):**
1. In marketplace DB transaction: `START TRANSACTION`; `SELECT ... FROM nivas_broker_profile_change_request WHERE id=? FOR UPDATE`; verify pending; lock/read target broker profile row as needed; recheck uniqueness; apply profile update; mark decided; `COMMIT`.
2. Only after marketplace commit, perform WP email sync; record sync status in a separate update.
3. If WP sync fails, keep marketplace approval committed (authoritative) and mark sync failed/retryable.
4. Handle deadlocks/lock wait timeout with safe retry.
5. Keep unique DB constraints (`uq_broker_email`, `uq_broker_phone`, pending unique key) as final guards.

## 9. Email synchronization recovery analysis

### Current implementation
- On approved email change: profile email is updated in marketplace and `wp_email_sync_status='pending'` set; then `wp_update_user()` attempted.
- Success: `synced`, attempts+1, last_attempt_at updated.
- Failure: `failed`, attempts+1, last_attempt_at updated; response code `nivas_profile_change_approved_email_sync_pending` with warning message.
- Request is marked approved after sync attempt (so approval commits even if WP sync fails).
- No retry job, no admin retry endpoint, no scheduler.

### Findings
- Marketplace email becomes authoritative (approved) even when WP sync fails.
- WP email may remain stale after failure — login-by-email/reset-by-email may target old WP email until synced.
- Approved change remains committed (correct for marketplace audit).
- Retry must be idempotent: only sync when marketplace profile email differs from WP email or sync_status is failed/pending; recheck conflicts before applying.
- No max-attempt/backoff policy defined.

**PROPOSED — OWNER APPROVAL REQUIRED:**
- Keep marketplace as authoritative for broker contact email; WP email is auth mirror.
- Add admin-visible "sync failed" status (already stored) and an admin retry action/CLI/cron in a future approved phase.
- Retry rule: if `wp_email_sync_status in ('failed','pending')`, attempt `wp_update_user`; on conflict return conflict status; on success set `synced`; increment attempts; cap attempts (e.g. 5) then require manual intervention.
- Backoff for scheduler (if approved): 5m, 15m, 1h, 6h, 24h.
- Never auto-revert approved marketplace email on WP sync failure.

## 10. Recommended decisions (summary) — PROPOSED, OWNER APPROVAL REQUIRED

1. **Login eligibility:** allow only `email_verified_at IS NOT NULL` + `verification_status='approved'` (or owner-confirmed equivalent) + `account_status='active'`; deny all others with generic non-enumerating response.
2. **Session policy:** invalidate all sessions on deactivation (and evaluate on password reset/change per policy); enforce account_status/eligibility checks on every protected broker request.
3. **Reactivation timestamps:** schema-compatible Option A (keep `deactivated_at` as last deactivation, set `reactivated_at` on reactivation; clear/set rules fixed by owner); preserve verification status and email verification.
4. **Password reset confirm contract:** accept `token + login (or email) + new_password + confirmation`; document WP-native constraint.
5. **Admin approval concurrency:** marketplace transaction + `SELECT ... FOR UPDATE` for request/profile rows; commit marketplace before WP sync; idempotent sync status updates.
6. **Email sync recovery:** marketplace authoritative; admin-visible failed state; approved retry mechanism later; no auto-revert.
7. **Input validation:** add control-char rejection and strict length/type checks for text fields; keep normalization.

## 11. Owner approval checklist

- [ ] Approve login eligibility matrix (D1).
- [ ] Approve login error disclosure/anti-enumeration wording (D2).
- [ ] Approve deactivation/session invalidation policy (D3/D6).
- [ ] Approve reactivation timestamp semantics and eligibility (D4/D5).
- [ ] Approve password reset confirm contract (`login/email` alias) (D7).
- [ ] Approve admin approval transaction/locking strategy (D8).
- [ ] Approve email-sync retry/recovery policy (D9).
- [ ] Approve input validation hardening rules (D10).
- [ ] Approve whether deactivated sessions may call `/broker/me` before hardening lands.

## 12. Implementation dependencies and next-phase prerequisites

Before implementing login/reactivation/hardening:
1. Owner decisions D1-D10 recorded.
2. No new DDL unless owner approves (only needed for lifecycle history table/audit table; not required for Option A/B).
3. Implement protected-request broker eligibility guard (shared service/middleware) before login.
4. Implement deactivation session invalidation policy per approval.
5. Add admin approval transaction/row-lock refactor and tests.
6. Add email-sync retry mechanism (admin/CLI) per approval.
7. Add input validation hardening with tests.
8. Run isolated tests + local WP runtime smoke after each slice.

## 13. Testing strategy (future)

| Area | Unit | Integration (isolated DB/WP stubs) | Local WP runtime | Concurrency |
|---|---|---:|---:|---:|
| Login eligibility matrix | yes | yes | yes | no |
| Deactivated-session blocking | yes | yes | yes (cookie session) | no |
| Reactivation lifecycle/timestamps | yes | yes | yes | no |
| Password reset confirm (login+token) | yes | yes | yes (mail capture) | no |
| Input validation (length/control chars/mass assignment/SQLi strings) | yes | yes | yes | no |
| Admin approve/reject atomicity | yes | yes | yes | yes (parallel workers/scripts) |
| Email-sync failure + retry | yes | yes (WP update failure stub) | controlled | no |
| Existing 37.2/37.3 regressions | n/a | yes | selective | n/a |

No destructive/live-data tests. Synthetic data only.

## 14. Files inspected

- `backend/docs/phase-36-broker-management-api-design.md` (decisions/unresolved sections)
- `backend/docs/phase-37-2-broker-registration-email-verification-report.md`
- `backend/docs/phase-37-2-1-local-wordpress-runtime-smoke-test-report.md`
- `backend/docs/phase-37-3-broker-auth-profile-account-management-report.md`
- `backend/docs/phase-37-3-1-local-wordpress-runtime-smoke-test-report.md`
- `backend/wordpress/wp-content/plugins/nivas-marketplace/includes/REST/RestRegistrar.php`
- `backend/wordpress/wp-content/plugins/nivas-marketplace/includes/REST/BrokerAccountController.php`
- `backend/wordpress/wp-content/plugins/nivas-marketplace/includes/REST/AdminBrokerReviewController.php`
- `backend/wordpress/wp-content/plugins/nivas-marketplace/includes/REST/AbstractController.php`
- `backend/wordpress/wp-content/plugins/nivas-marketplace/includes/REST/BrokerAuthController.php` (presence/37.2 scope)
- `backend/wordpress/wp-content/plugins/nivas-marketplace/includes/Services/BrokerAccountService.php`
- `backend/wordpress/wp-content/plugins/nivas-marketplace/includes/Services/BrokerRegistrationService.php` (prior context)
- `backend/wordpress/wp-content/plugins/nivas-marketplace/includes/Repositories/BrokerProfileRepository.php`
- `backend/wordpress/wp-content/plugins/nivas-marketplace/includes/Repositories/BrokerProfileChangeRequestRepository.php`
- `backend/wordpress/wp-content/plugins/nivas-marketplace/includes/Repositories/EmailVerificationRepository.php` (prior context)
- `backend/wordpress/wp-content/plugins/nivas-marketplace/includes/Config/Capabilities.php`
- `backend/wordpress/wp-content/plugins/nivas-marketplace/includes/Security/Nonce.php`
- `backend/wordpress/wp-content/plugins/nivas-marketplace/includes/Security/RateLimiter.php` (prior context)
- `backend/wordpress/wp-content/plugins/nivas-marketplace/includes/Utils/EmailNormalizer.php` (prior context)
- `backend/wordpress/wp-content/plugins/nivas-marketplace/includes/Utils/PhoneNormalizer.php` (prior context)
- `backend/wordpress/wp-content/plugins/nivas-marketplace/tests/phase-37-3-account.php`
- `backend/wordpress/wp-content/plugins/nivas-marketplace/tests/phase-37-2-registration.php` (prior context)

## 15. Explicit limitations

- Documentation/review only. No code, schema, migration, config, or runtime behavior changed.
- No login or reactivation endpoint implemented.
- No parallel DB race executed; concurrency findings are source-analysis + sequential smoke evidence.
- No WP email-sync failure injection executed in runtime; failure path inferred from source and existing status model.
- Existing worktree remains dirty/uncommitted as before; this phase added only this review document.