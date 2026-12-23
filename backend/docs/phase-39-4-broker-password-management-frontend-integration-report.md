# Phase 39.4 — Broker Password Management Frontend Integration Report

## 1. Initial git status

Recorded at start of Phase 39.4 (`git status --short | Select-Object -First 20`):

```text
 M backend/wordpress/wp-content/plugins/nivas-marketplace/includes/Config/Capabilities.php
 M backend/wordpress/wp-content/plugins/nivas-marketplace/includes/Database/DedicatedWpdb.php
 M backend/wordpress/wp-content/plugins/nivas-marketplace/includes/Database/Migrations.php
 M backend/wordpress/wp-content/plugins/nivas-marketplace/includes/Database/Repository.php
 M backend/wordpress/wp-content/plugins/nivas-marketplace/includes/Installer.php
 M backend/wordpress/wp-content/plugins/nivas-marketplace/includes/REST/AbstractController.php
 M backend/wordpress/wp-content/plugins/nivas-marketplace/includes/REST/RestRegistrar.php
 M package-lock.json
 M package.json
 M src/app/router.tsx
 M src/components/domain/DashboardShell.tsx
 M src/components/seller-dashboard/SellerBrokerOverview.tsx
 M src/components/seller-dashboard/SellerBrokerPanels.tsx
 M src/data/sellerBrokerDashboard.ts
 M src/main.tsx
 M src/pages/EmailVerificationPage.tsx
 M src/pages/LoginPage.tsx
 M src/pages/RegisterPage.tsx
 M tsconfig.app.json
 M vite.config.ts
```

Worktree was already dirty/uncommitted before Phase 39.4. No files were reset, cleaned, stashed, checked out, committed, or pushed.

## 2. Backend contract verification (source-verified)

Sources inspected (read-only):
- `backend/wordpress/wp-content/plugins/nivas-marketplace/includes/REST/BrokerAccountController.php`
- `backend/wordpress/wp-content/plugins/nivas-marketplace/includes/Services/BrokerAccountService.php`
- Prior phase docs listed in task.

Verified routes:

| Endpoint | Method | Permission | Contract (verified) |
|---|---|---|---|
| `/broker/password/change` | POST | `auth_broker_permission` (logged in + broker capability + WP REST nonce) | Request: `{ current_password, new_password, new_password_confirmation }`. Success: `200`, code `nivas_password_changed`, message "Password changed. Please log in again.". Invalid current password: `400 nivas_invalid_current_password`. Password validation failure: `400 nivas_invalid_password` / `nivas_weak_password` / `nivas_password_mismatch` (from validator). Rate limit: `429 nivas_rate_limited`. **Invalidates all existing broker sessions on success** (`invalidate_all_sessions`). |
| `/broker/password/reset/request` | POST | public | Request: `{ email }`. Always-generic success: `200 nivas_password_reset_requested` "If the account is eligible, a password reset email will be sent." (also returned on rate-limit/invalid email/non-eligible/no-user to avoid account leak). Sends WP reset key by email when eligible. |
| `/broker/password/reset/confirm` | POST | public | Request: `{ token, login? or email? (exactly one), new_password, new_password_confirmation }`. Invalid/missing token/identifier mismatch/unknown user/invalid key: `400 nivas_invalid_reset_token` (generic). Password invalid: `400 nivas_invalid_password`. Rate limit: `429 nivas_rate_limited`. Success: `200 nivas_password_reset_ok` "Password has been reset. Please log in again.". **Invalidates all existing broker sessions on success**. |

Contract notes:
- Reset confirmation requires exactly one identifier (`login` or `email`); providing both or neither returns invalid-token generic error.
- Backend does not return a session/auth payload on password reset confirm; frontend must not auto-login.
- No backend code was changed in Phase 39.4.

## 3. Frontend files changed (Phase 39.4)

- `src/api/types.ts` — added typed password payloads: `PasswordResetRequestPayload`, `PasswordResetConfirmPayload`, `ChangePasswordPayload`.
- `src/app/providers/auth/authTypes.ts` — added `clearLocalSession(error?: string | null)` to auth context type.
- `src/app/providers/auth/AuthProvider.tsx` — implemented `clearLocalSession` (clears in-memory user/nonce/status; no storage).
- `src/pages/ForgotPasswordPage.tsx` — replaced demo-only form with real API integration to `POST /broker/password/reset/request`.
- `src/pages/ResetPasswordPage.tsx` — replaced demo-only form with real API integration to `POST /broker/password/reset/confirm`; reads `token` and `login`/`email` from URL query params; supports manual entry; no token storage/logging.
- `src/components/seller-dashboard/SellerBrokerPanels.tsx` — added minimal authenticated change-password form in existing Profile & KYC panel (`VerificationPanel`) calling `POST /broker/password/change` with `X-WP-Nonce`.
- `src/pages/ForgotPasswordPage.test.tsx` — new Vitest/RTL tests.
- `src/pages/ResetPasswordPage.test.tsx` — new Vitest/RTL tests.

No unrelated UI/layout/route redesign. No new packages installed.

## 4. Change password integration

Location: existing Seller Dashboard Profile & KYC panel (`SellerBrokerPanels.tsx` / `VerificationPanel`), no new page/route.

Behavior:
- Authenticated-only UI inside protected seller dashboard.
- Uses existing `api` client (`credentials: include`, JSON) and passes current memory `nonce` as `X-WP-Nonce`.
- Payload uses exact backend fields: `current_password`, `new_password`, `new_password_confirmation`.
- Client validation: required current password, min 8 + letter + number, confirmation match.
- Duplicate-submit prevention via `pwSubmitting` guard + disabled button.
- Loading state (`Updating password…`).
- Safe errors mapped for invalid current password, invalid/weak password, rate limit, auth/session failure, network error.
- No passwords logged/stored.
- Session behavior: backend invalidates sessions on success. Frontend does **not** assume old session remains valid; on success it calls `clearLocalSession(null)` and navigates to `/login` with a sign-in-again message state. On 401/403 it also clears local session and redirects to login.

## 5. Forgot password integration

Location: existing `/forgot-password` route/page (`ForgotPasswordPage.tsx`).

Behavior:
- Calls `POST /broker/password/reset/request` with `{ email }` (trimmed/lowercased).
- Email required/format validation.
- Loading/disabled state; duplicate submit prevented.
- Uses backend generic success message when returned (`If the account is eligible...`).
- Does not reveal account existence (matches backend generic behavior).
- Handles 429/rate-limited and network errors safely.
- No password fields, no reset token handling.

## 6. Reset password confirmation integration

Location: existing `/reset-password` route/page (`ResetPasswordPage.tsx`).

Behavior:
- Reads supported URL params only: `token` and `login` or `email` (from query string). No guessed params.
- Allows manual entry of token and identifier (needed because backend contract accepts token+login/email; email delivery format may vary).
- Submits `POST /broker/password/reset/confirm` with exact fields: `token`, exactly one of `login` or `email`, `new_password`, `new_password_confirmation`.
- Identifier rule: if identifier contains `@` it is sent as `email`; otherwise as `login` (ensures exactly one identifier).
- Validates required token/identifier/password/confirmation/match.
- Handles invalid/expired/used token (`nivas_invalid_reset_token`), invalid password, rate limit, network failure.
- On success shows confirmation and provides link to existing login page; does **not** auto-login.
- Reset token/passwords are not stored in localStorage/sessionStorage and not logged.

## 7. Routing changes

- No route paths added/removed.
- Existing routes preserved: `/forgot-password`, `/reset-password`, `/login`, `/register`, `/verify-email`, seller dashboard, admin, public, mobile, guards.
- No "Add Property" navigation reintroduced.

## 8. Authentication compatibility

Preserved:
- WordPress cookie auth (`credentials: include` in API client).
- `GET /broker/me` bootstrap/profile load.
- `GET /broker/auth/nonce` bootstrap.
- Memory-only nonce (`AuthProvider` state only).
- Existing login/logout/protected-route handling.
- No JWT, no custom session mechanism, no CSRF bypass.

Change-password uses `X-WP-Nonce` via existing API client option. Password reset endpoints are public (no nonce required) per backend.

## 9. Security review

- Passwords are never logged and never stored in browser storage.
- Reset token is never logged and never stored in localStorage/sessionStorage (kept only in component state; URL param is read, not persisted).
- No custom reset-token logic; backend WordPress reset key/token flow is used.
- No CSRF weakening; change-password requires nonce through existing client.
- No backend rate-limit bypass.
- No auto-login after reset.
- Password change success triggers local session clear + login redirect because backend invalidates sessions.

## 10. Tests executed and exact results

### Vitest (Phase 39.4 + existing frontend tests)
Command: `npm run test:run`

Result:
```text
Test Files  5 passed (5)
Tests       25 passed (25)
Duration    9.68s
```

New/covered by this run:
- `src/pages/ForgotPasswordPage.test.tsx` (2 tests): validation+submit payload/generic success; rate-limit/network errors.
- `src/pages/ResetPasswordPage.test.tsx` (4 tests): URL token/login extraction; missing field validation; correct confirm payload + success + login link + no browser storage token persistence; invalid token error.
- Existing passing suites also ran: `RegisterPage.test.tsx`, `EmailVerificationPage.test.tsx`, `AuthProvider.test.tsx`.

### Build
Command: `npm run build`

Result: PASS
```text
✓ built in 2.33s
dist/assets/index-DyZrLLKF.js  671.29 kB │ gzip: 174.51 kB
```
Existing chunk-size warning remained (not a Phase 39.4 regression/fix).

### Lint
Command: `npm run lint`

Result: PASS with 1 pre-existing warning (no new errors)
```text
src/pages/EmailVerificationPage.tsx:78:7: warning react(set-state-in-effect) ...
Found 1 warning and 0 errors.
Finished in 29ms on 97 files with 89 rules using 16 threads.
```

### PHP plugin tests
Command: `php tests/run.php` (from plugin dir, MAMP PHP 8.2.14)

Result: PASS
```text
TOTAL: 137 assertions passed, 0 failed
```

## 11. Build result

PASS (`npm run build`).

## 12. Lint result

PASS with 1 pre-existing warning only (`src/pages/EmailVerificationPage.tsx` set-state-in-effect). No lint errors; warning was not modified to avoid unrelated production behavior change.

## 13. PHP plugin test result

PASS (`137 assertions passed, 0 failed`).

## 14. Known limitations

- No automated browser E2E; tests are Vitest/RTL + build/lint/PHP.
- Reset confirmation UI accepts manual token+identifier entry because backend contract is token/login-or-email (not a guaranteed single URL format in frontend route contract). It supports `?token=` plus `?login=` or `?email=`.
- Backend reset request is intentionally generic (including rate-limit path) so UI cannot distinguish account existence/rate-limit for that endpoint.
- Backend password change/reset invalidates sessions; frontend clears local state and redirects to login but cannot revoke server-side WP cookies beyond normal logout semantics already handled by backend/session invalidation.
- Change-password form is placed in existing Profile & KYC panel (minimal integration; no redesign). The profile fields above it remain demo/local-only as before.
- Pre-existing lint warning in `EmailVerificationPage.tsx` remains.
- Public listing API and broader buyer/admin integrations remain out of scope.

## 15. Final git status

Captured after Phase 39.4 (`git status --short` saved to temp): includes all pre-existing dirty/untracked entries plus Phase 39.4 changes:
- Modified: `src/api/types.ts`, `src/app/providers/auth/AuthProvider.tsx`, `src/app/providers/auth/authTypes.ts`, `src/components/seller-dashboard/SellerBrokerPanels.tsx`, `src/pages/ForgotPasswordPage.tsx`, `src/pages/ResetPasswordPage.tsx`
- Untracked: `src/pages/ForgotPasswordPage.test.tsx`, `src/pages/ResetPasswordPage.test.tsx`, `backend/docs/phase-39-4-broker-password-management-frontend-integration-report.md` (this report)

Pre-existing dirty backend/frontend files remain untouched by this phase.

## 16. Confirmation no backend/database/configuration changes

Confirmed: **no PHP backend source, WordPress plugin backend, database, schema, migration, wp-config.php, WordPress core, or WordPress option changes** were made in Phase 39.4. No packages installed. No deploy/commit/push/reset/clean/stash/checkout.

## 17. Exact PASS / FAIL / BLOCKED counts

| Check | PASS | FAIL | BLOCKED |
|---|---:|---:|---:|
| Backend contract verification (source inspection) | 3 | 0 | 0 |
| Frontend password integration checks (forgot/reset/change/session handling) | 11 | 0 | 0 |
| Vitest tests (`npm run test:run`) | 25 | 0 | 0 |
| Build (`npm run build`) | 1 | 0 | 0 |
| Lint (`npm run lint`) | 1 | 0 | 0 |
| PHP plugin tests (`php tests/run.php`) | 137 | 0 | 0 |
| **Total executed checks/assertions** | **178** | **0** | **0** |

Notes:
- Lint has 1 pre-existing warning (not a failure; no new errors).
- No automated browser E2E was run (not claimed). 

**Phase 39.4 status: PASS (frontend-only integration completed within scope).**
