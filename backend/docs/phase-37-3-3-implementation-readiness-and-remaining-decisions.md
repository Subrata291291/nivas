# Phase 37.3.3 — Implementation Readiness & Remaining Decisions

**Status:** REVIEW COMPLETE (documentation-only).  
**Date:** 2026-12-22 (local)  
**Scope:** Record 5 newly approved owner decisions, analyze remaining unresolved contracts, and define implementation readiness. No code changed. No DDL. No migration run/rerun. No schema changes. No endpoint implementation.

## 1. Executive summary

Phase 37.3.2 identified unresolved decisions and security gaps. The owner has now approved five decisions (login eligibility, deactivated-session handling, reactivation timestamp semantics, admin approval concurrency model, email-sync recovery authority). These approvals unblock planning for login, reactivation, and hardening work, but three implementation contracts remain unresolved: session invalidation scope for non-deactivation events, the password-reset confirm request contract, and field-level input validation rules. This document records the approved decisions as **APPROVED** and provides **PROPOSED — OWNER APPROVAL REQUIRED** recommendations for the remaining contracts.

## 2. Five approved owner decisions (APPROVED)

### Decision 1 — Login eligibility (APPROVED)
Login is permitted only when all conditions are satisfied:
- `email_verified_at IS NOT NULL`
- `verification_status = 'approved'`
- `account_status = 'active'`

All other combinations must be denied. Use a generic, non-enumerating authentication denial response. Do not disclose sensitive account eligibility details to unauthenticated callers.

### Decision 2 — Deactivated sessions (APPROVED)
- Deactivation invalidates existing broker sessions.
- Every protected broker request must perform a server-side account eligibility/status check.
- A deactivated broker must not retain access to protected broker endpoints through an existing WordPress session.
- Do not modify listing rows during deactivation.

### Decision 3 — Reactivation timestamps (APPROVED)
- Retain the original `deactivated_at` value.
- Set/update `reactivated_at` on each successful reactivation.
- Do not clear `deactivated_at`.
- Preserve the existing database schema unless a separately approved schema change is demonstrated to be necessary.

### Decision 4 — Admin approval concurrency (APPROVED)
- Use a marketplace database transaction.
- Use `SELECT ... FOR UPDATE` where appropriate to serialize approval/rejection decisions.
- Perform WordPress email synchronization after the marketplace transaction commits.
- Do not assume a distributed transaction across WordPress and marketplace databases.

### Decision 5 — Email synchronization recovery (APPROVED)
- Marketplace email remains authoritative.
- WordPress email synchronization failure must be recorded.
- A future retry mechanism must safely recover failed synchronization.
- Retry operations must be idempotent.

## 3. Remaining unresolved owner decisions

| ID | Decision | Status | Why unresolved |
|---|---|---|---|
| R1 | Session invalidation scope for password change/reset/reactivation/admin suspension-rejection/email change approval | **UNRESOLVED** | Decision 2 approved deactivation only. |
| R2 | Password-reset confirm API contract (`login` vs `login|email` alias) | **UNRESOLVED** | WP-native `check_password_reset_key()` requires login; current code accepts `login` or `email` alias. |
| R3 | Field-level input validation policy | **UNRESOLVED** | SQL-safe prepared statements exist, but text validation/hardening rules not owner-approved. |

## 4. Session invalidation policy analysis (PROPOSED — OWNER APPROVAL REQUIRED)

**Baseline (APPROVED):** deactivation invalidates existing broker sessions and protected requests re-check eligibility.

| Event | Proposed invalidation scope | Current session | Fresh login required | Security implication |
|---|---|---|---|---|
| Password change | Invalidate all other sessions; invalidate current session too (simplest/safest) and require fresh login | No | Yes | Prevents stolen session persistence after credential change. WP `wp_set_password()` already destroys sessions in normal WP behavior; implementation must be explicit. |
| Password reset confirm (WP-native reset) | Invalidate all existing sessions after successful reset | No (reset is unauthenticated flow) | Yes | Stolen/reset-compromised sessions must not survive password reset. WP `reset_password()`/WP flows typically reset auth cookies; confirm behavior explicitly. |
| Reactivation | Invalidate any stale sessions; require fresh login after reactivation (do not auto-create session from reactivation endpoint) | N/A | Yes | Reactivation proves identity but should produce clean session state; avoids resurrecting stale deactivated-session assumptions. |
| Admin suspension/rejection (future business-status transition) | Invalidate all broker sessions when status becomes ineligible (`rejected`/`suspended`) | No | Yes (only if later becomes eligible by approved flow) | Aligns with Decision 1: ineligible statuses must not access protected endpoints. |
| Email change approval | Invalidate sessions only if WP email used as login identifier changes and owner chooses conservative policy; otherwise keep sessions but force re-auth on next sensitive action | Recommended: invalidate all sessions + require fresh login | Recommended yes | Avoids confusion across old/new email identity and stale auth state; small UX cost. |

**Recommendation (PROPOSED — OWNER APPROVAL REQUIRED):** adopt a conservative default: invalidate all sessions for password change, password reset, deactivation (approved), reactivation, and ineligibility-causing admin status changes; for email-change approval, invalidate all sessions and require fresh login. Keep Decision 2 server-side eligibility checks as defense in depth regardless of session invalidation.

## 5. Password-reset confirm contract analysis (PROPOSED — OWNER APPROVAL REQUIRED)

### Actual WP-native requirement (inspected)
- `BrokerAccountService::confirm_password_reset()` calls `check_password_reset_key($token, $login)` then `reset_password($user,$new)`.
- WP-native `check_password_reset_key()` requires the reset key and the user login.
- Current controller accepts `token`, `login`, `email`, `new_password`, `new_password_confirmation`; service uses `login` or falls back to `email` as alias.

### Options

| Option | Contract | Pros | Cons |
|---|---|---|---|
| A | Require `login` + `token` + `new_password` + `new_password_confirmation` | Direct WP-native mapping; unambiguous. | Frontend must know/store login; less friendly if user entered email. |
| B | Accept `login` or `email` (alias). If `email`, normalize and resolve WP user; if resolved to exactly one user, use that user's login for WP-native check. Reject missing/invalid/ambiguous identifiers. | Compatible with current implementation; better UX; still uses WP-native check. | Slightly more logic; must avoid enumeration and ambiguity. |

**Recommendation (PROPOSED — OWNER APPROVAL REQUIRED): Option B**.
- Request: `token` (required), `identifier` (preferred) OR `login`/`email` alias (backward compatible), `new_password`, `new_password_confirmation`.
- Rules: normalize email when identifier is email-shaped; resolve by email/login safely; if ambiguous/not found/invalid token -> same generic invalid/expired response.
- Backward compatibility: keep accepting `login` and `email` already accepted by current code.
- Security: no enumeration; rate limit; no token/key logging.

## 6. Input validation proposal (PROPOSED — OWNER APPROVAL REQUIRED)

Prepared SQL remains mandatory; validation/sanitization/output escaping are separate controls.

| Field | Type | Required | Max | Normalization | Allowed/content rule | Reject when |
|---|---|---:|---:|---|---|---|
| Broker email | string | yes | 190 | trim, lowercase, `sanitize_email`, `is_email` | valid email only | invalid format, too long, empty |
| Broker phone | string | yes (where required) | 32 input / canonical E.164 output | `PhoneNormalizer` | documented +91/E.164 digits/canonical format | malformed, unsupported country code, too long |
| agency_name | string | yes | 190 | trim; collapse excessive whitespace (proposed) | Unicode letters/numbers/spaces/punctuation (`. , - & ' / ()`) ; reject control chars | empty, too long, control chars, disallowed chars |
| office_address | string | yes | 500 | trim; collapse excessive whitespace (proposed) | Unicode text + common address punctuation (`# , . - / () :`) ; reject control chars | empty, too long, control chars |
| requested_* profile fields | same as above | at least one field required | same | same | same | unknown field, invalid value, no supported fields |
| rejection_reason | string | yes on reject | 500 | trim | free admin text but reject control chars; allow common punctuation | empty, too long, control chars |
| terms_version | string | yes | 64 | trim | `[A-Za-z0-9._-]` (proposed) | empty, too long, invalid chars |
| token (reset/email verify) | string | yes | 256 | trim | base64url/hex-safe charset as applicable | empty, too long, invalid charset |
| login/email identifier | string | context-dependent | 190 | trim; email normalized if email | valid WP login or normalized email | empty, too long, invalid format |
| password | string | yes | 128 min 8 | none except trim not applied | any chars; strength policy; not equal to email | too short/long, mismatch, weak, equals email |
| confirm booleans | boolean | yes where required | n/a | strict type check | `true` only | missing/false/non-bool |
| numeric IDs | int | yes | PHP int / >0 | cast int | positive integer | <=0, non-numeric |
| status filter | string enum | no | n/a | trim/lowercase | allowlist `pending,approved,rejected` | anything else -> ignore/default (already used) |

## 7. Implementation dependency sequence (PROPOSED — OWNER APPROVAL REQUIRED)

1. **Shared broker eligibility guard** (depends on Decision 1,2) — centralize server-side checks for `email_verified_at`, `verification_status`, `account_status`; apply to all protected broker endpoints.
2. **Session invalidation policy** (depends on R1) — implement deactivation session invalidation now-approved; add policy for password change/reset/reactivation/status-change.
3. **Login endpoint** (depends on 1,2 and R1/R2 as applicable) — WP-native auth, identifier normalization, generic denial, rate limit, no enumeration.
4. **Password reset confirm contract hardening** (depends on R2) — formalize `login/email` alias handling and tests.
5. **Reactivation endpoint** (depends on 1,2,3, Decision 3) — public identifier+password, generic failures, eligibility checks, timestamps (`deactivated_at` retained, `reactivated_at` set), no listing mutation.
6. **Admin approval concurrency hardening** (depends on Decision 4) — marketplace transaction + `SELECT ... FOR UPDATE`, WP sync after commit.
7. **Email sync recovery mechanism** (depends on Decision 5 and 6) — idempotent retry (admin action/CLI/job as approved), conflict handling.
8. **Input validation hardening** (depends on R3) — apply field rules across register/profile/change-request/reset/admin reject.
9. **Runtime smoke + regression** — isolated tests, local WP runtime smoke, concurrency test.

## 8. Security and concurrency testing requirements

- Login eligibility matrix: all approved/denied combinations; generic non-enumerating responses.
- Deactivated session: deactivation invalidates session; protected endpoints reject stale/deactivated session.
- Session invalidation: password change/reset/reactivation/status-change per approved R1.
- Reactivation: timestamp semantics (`deactivated_at` retained, `reactivated_at` updated), idempotency/repeat cycles, no listing mutation.
- Concurrency: parallel approve/reject/approve races; only one decision wins; no duplicate side effects.
- Email sync: WP update failure injection, failed status recorded, retry idempotent, marketplace remains authoritative.
- Input validation: boundary lengths, control chars, invalid enums, mass assignment, SQLi strings (still safe), unicode names/addresses accepted where policy allows.
- Regression: all existing Phase 37.2/37.3/37.3.1 suites + migration suites.

## 9. Owner approval checklist (remaining)

- [ ] **R1 Session invalidation scope:** approve per-event policy for password change, password reset confirm, reactivation, admin suspension/rejection, email-change approval (all-sessions vs current-session vs fresh-login).
- [ ] **R2 Password reset confirm contract:** approve Option A (`login` required) or Option B (`login` or `email` alias, normalized, non-enumerating, backward compatible).
- [ ] **R3 Input validation policy:** approve field-level rules (especially agency_name/office_address/rejection_reason charset policy and terms_version charset).
- [ ] Confirm deactivated-session behavior for `/broker/me` is deny/block (not read-only) under Decision 2.
- [ ] Confirm reactivation does not auto-login (requires fresh login after reactivation) unless explicitly approved.

## 10. Files inspected

- `backend/docs/phase-36-broker-management-api-design.md`
- `backend/docs/phase-37-3-broker-auth-profile-account-management-report.md`
- `backend/docs/phase-37-3-1-local-wordpress-runtime-smoke-test-report.md`
- `backend/docs/phase-37-3-2-owner-decisions-security-hardening-review.md`
- `backend/wordpress/wp-content/plugins/nivas-marketplace/includes/REST/RestRegistrar.php`
- `backend/wordpress/wp-content/plugins/nivas-marketplace/includes/REST/BrokerAccountController.php`
- `backend/wordpress/wp-content/plugins/nivas-marketplace/includes/REST/AdminBrokerReviewController.php`
- `backend/wordpress/wp-content/plugins/nivas-marketplace/includes/REST/AbstractController.php`
- `backend/wordpress/wp-content/plugins/nivas-marketplace/includes/Services/BrokerAccountService.php`
- `backend/wordpress/wp-content/plugins/nivas-marketplace/includes/Services/BrokerRegistrationService.php`
- `backend/wordpress/wp-content/plugins/nivas-marketplace/includes/Repositories/BrokerProfileRepository.php`
- `backend/wordpress/wp-content/plugins/nivas-marketplace/includes/Repositories/BrokerProfileChangeRequestRepository.php`
- `backend/wordpress/wp-content/plugins/nivas-marketplace/includes/Repositories/EmailVerificationRepository.php`
- `backend/wordpress/wp-content/plugins/nivas-marketplace/includes/Config/Capabilities.php`
- `backend/wordpress/wp-content/plugins/nivas-marketplace/includes/Security/Nonce.php`
- `backend/wordpress/wp-content/plugins/nivas-marketplace/includes/Utils/EmailNormalizer.php`
- `backend/wordpress/wp-content/plugins/nivas-marketplace/includes/Utils/PhoneNormalizer.php`
- `backend/wordpress/wp-content/plugins/nivas-marketplace/tests/phase-37-3-account.php`
- `backend/wordpress/wp-content/plugins/nivas-marketplace/tests/phase-37-2-registration.php`

## 11. Limitations and explicit scope boundaries

- Documentation-only. No code/schema/config/runtime changed.
- No endpoint implementation (login/reactivation still unimplemented).
- No migration/DDL. Decision 3 requires no schema change.
- No WP core/wp-config/frontend changes. No Hostinger access.
- Existing dirty worktree preserved; this phase added only this document.
- Recommendations labeled PROPOSED — OWNER APPROVAL REQUIRED are not approved business rules.