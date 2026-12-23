# Phase 39.2.1 — WordPress REST Nonce Bootstrap Design & Security Review (READ-ONLY)

**Status:** DESIGN ONLY. No source/config/DB/WordPress/runtime changes made. No packages installed. No mutating API calls. No endpoint implemented.

## 1. Objective

Resolve the Phase 39.2 blocker: after browser refresh, frontend can restore the WordPress cookie-authenticated broker session via `GET /broker/me` but cannot recover a `wp_rest` nonce. `POST /broker/auth/logout` requires a valid nonce (`X-WP-Nonce`) and therefore cannot be completed safely after refresh. This report defines a secure, production-compatible nonce bootstrap/refresh architecture for owner decision.

## 2. Sources inspected (read-only)

Docs:
- `backend/docs/phase-39-1-frontend-audit-and-api-integration-architecture.md`
- `backend/docs/phase-39-1-1-frontend-backend-contract-reconciliation-design.md`
- `backend/docs/phase-39-2-frontend-api-client-authentication-implementation-report.md`
- `backend/docs/phase-36-broker-management-api-design.md`
- `backend/docs/phase-37-4-broker-management-final-integration-acceptance-report.md`

Frontend (actual):
- `src/api/client.ts` (fetch wrapper, `credentials:'include'`, adds `X-WP-Nonce` when provided)
- `src/api/types.ts` (`ApiError`, login/me response shapes)
- `src/app/providers/auth/AuthProvider.tsx` (bootstrap/login/logout state machine)
- `src/app/providers/auth/AuthContext.tsx` / `authTypes.ts`
- `src/pages/LoginPage.tsx` (real login, stores session via provider)
- `src/components/auth/RequireAuth.tsx` (route guard)
- `src/components/domain/DashboardShell.tsx` (logout action)
- `vite.config.ts` (`/wp-json` proxy to `http://localhost/nivas`)

Backend (actual):
- `includes/REST/RestRegistrar.php`
- `includes/REST/BrokerAuthController.php` (login/register/verify/resend)
- `includes/REST/BrokerAccountController.php` (logout/me/password/profile/change-request/account routes; permission callbacks)
- `includes/Services/BrokerAccountService.php` (login sets cookie + returns `rest_nonce` and profile; logout calls `wp_logout()`; me validates eligible broker)
- `includes/Security/Nonce.php` (`wp_create_nonce('wp_rest')`, verify via `X-WP-Nonce`, rejects missing nonce for cookie-auth logged-in requests)
- `includes/Security/SafeError.php`
- `includes/REST/AbstractController.php` (permission_callback required)

## 3. Current nonce lifecycle (actual)

### A. Initial login
1. Frontend `AuthProvider.login()` calls `POST /broker/auth/login` with `{identifier,password}` via `api.post()` (`credentials:'include'`).
2. `BrokerAuthController::login()` -> `BrokerAccountService::login()`.
3. Service authenticates WP user, validates broker eligibility/capability, calls `wp_set_current_user()` + `wp_set_auth_cookie($auth->ID, true)`.
4. Service creates nonce: `wp_create_nonce('wp_rest')` and returns `200 nivas_login_ok` with `data.rest_nonce` and `data.profile`.
5. Frontend stores `profile` and `nonce` in memory only (`nonceRef` + React state). No localStorage/sessionStorage.

### B. Browser refresh / startup
1. `AuthProvider` mounts once, sets loading state, calls `GET /broker/me`.
2. Browser sends WP auth cookies (same-origin via Vite `/wp-json` proxy).
3. `BrokerAccountController::me()` permission: `auth_broker_permission_read` requires logged-in + `nivas_view_own_account` (no nonce required for read).
4. Service returns broker profile (`nivas_broker_me`).
5. Frontend marks session authenticated with profile, but **nonce remains null** because no endpoint returns it. `nonceMissingForSession` becomes true.

### C. Logout
1. DashboardShell calls `AuthProvider.logout()`.
2. Frontend currently blocks if nonce missing (throws `nivas_nonce_missing`, no server call, no false success).
3. If nonce exists, frontend calls `POST /broker/auth/logout` with `X-WP-Nonce`.
4. Controller permission `auth_broker_permission` requires logged-in + `nivas_manage_own_account` + `Nonce::verify_rest_request()` (nonce required for cookie-auth).
5. Service `logout()` calls `wp_logout()` and returns `nivas_logout_ok`.
6. Frontend clears in-memory auth state on confirmed success.

### D. Authenticated mutations
- Mutating broker routes use `auth_broker_permission()` (or equivalent) => logged-in + capability + REST nonce verification.
- `Nonce::verify_rest_request()` reads `X-WP-Nonce`; if missing for logged-in cookie-auth request, returns 403 `nivas_missing_nonce`; if invalid returns 403 `nivas_invalid_nonce`.
- Read routes use `*_permission_read()` (no nonce).

## 4. Root cause of refresh limitation

1. **Nonce is issued only at login response** (`rest_nonce` in `BrokerAccountService::login()`).
2. **Nonce is kept only in frontend memory** (by design, correct for CSRF token handling).
3. **Page refresh clears JS memory**; browser keeps WP cookies but not the nonce.
4. **`/broker/me` restores identity/profile only**; it does not issue a nonce.
5. **No dedicated nonce bootstrap endpoint exists** in Nivas REST registrar/controllers.
6. **Logout is mutation-protected** (`Nonce::verify_rest_request()` required), so missing nonce blocks safe logout.

This is an architectural gap, not a broken cookie session. Authentication cookie and REST nonce are separate artifacts.

## 5. WordPress nonce architecture (relevant facts)

- `wp_create_nonce('wp_rest')` creates a WP nonce tied to the current logged-in user context and nonce action (`wp_rest`).
- `wp_verify_nonce($nonce, 'wp_rest')` validates it for the current user/session context.
- WP REST cookie authentication expects `X-WP-Nonce` (or `_wpnonce`) for cookie-authenticated unsafe requests; this is CSRF protection.
- **Nonce is not an auth token/session replacement.** It does not authenticate the user; the WP auth cookie/session does.
- **Nonce lifetime is limited** (WP nonce tick lifecycle; can expire/age). It must be treated as refreshable.
- Nonce validity is user/session-context dependent; a nonce for one user must never be used for another.
- Cookie attributes (SameSite/Secure/HttpOnly) are controlled by WP/cookie config; local MAMP over HTTP differs from production HTTPS.

## 6. Bootstrap options comparison

### Option A — Reuse existing authenticated WP mechanism outside Nivas plugin
Examples considered: WP core nonce exposure patterns (admin-ajax/wp-api settings in WP context). 

| Criterion | Assessment |
|---|---|
| Auth requirement | Depends; some WP surfaces are not intended for this SPA contract. |
| Cookie/CSRF | Can be safe if same user cookie-auth, but endpoint semantics/response shape not Nivas-controlled. |
| Refresh behavior | Possible but brittle coupling to WP internals/page context. |
| Cross-origin/proxy | Vite proxy can pass cookies, but WP admin endpoints may behave differently. |
| Production | Risky coupling; CORS/cookie constraints remain. |
| Security | Acceptable only if strictly current-user, no user-id input, no leakage. |
| Backend files | None in plugin (but dependency on WP behavior). |
| Frontend files | `AuthProvider`, `api/client` (bootstrap call). |
| Tests | Integration tests still needed. |

**Conclusion:** Not preferred. Non-Nivas contract, brittle, less explicit.

### Option B — Dedicated read-only nonce bootstrap endpoint in Nivas plugin (recommended)
Proposed (design only): `GET /broker/auth/nonce` (or `GET /broker/session/nonce`) under existing namespace.

| Criterion | Assessment |
|---|---|
| Auth requirement | Must require logged-in broker (`nivas_view_own_account`) same as read auth; no public access. |
| Cookie behavior | Uses existing WP cookie auth via browser credentials; no new auth mechanism. |
| CSRF | Read-only endpoint returns nonce for already-authenticated current user; endpoint itself must not mutate state. Nonce still required for later mutations. |
| Refresh behavior | Solves refresh: startup can call `/broker/me` then `/broker/auth/nonce` (or combined flow) to obtain fresh nonce. |
| Session expiration | If cookie expired, permission returns 401/403 and frontend clears session. |
| Cross-origin/proxy | Works with existing Vite `/wp-json` proxy (same-origin). |
| Production | Same-site/controlled CORS compatible; no custom auth. |
| Security | Good when strictly current-user, no params, no-store, no logs. |
| Backend files affected | `BrokerAuthController.php` or `BrokerAccountController.php`, `RestRegistrar` unchanged, service method/small response helper, tests. |
| Frontend files affected | `AuthProvider.tsx` (bootstrap flow), `api/types.ts` (response type), maybe `client.ts` (no major change). |
| Tests | Unit/integration for auth required/nonce returned/current-user only/no-store. |

**Conclusion:** Preferred. Minimal, explicit, uses existing WP APIs and existing permission model.

### Option C — Nonce embedded in `/broker/me` response
Add `rest_nonce` to `me` response.

| Criterion | Assessment |
|---|---|
| Security | Same as B if only for current authenticated user and no-store. |
| Simplicity | Fewer requests (one bootstrap call). |
| Contract impact | Changes existing response shape (additive). |
| Separation of concerns | Mixes identity and CSRF bootstrap; still acceptable. |
| Refresh behavior | Solves refresh in one call. |

**Conclusion:** Viable alternative. Slightly simpler frontend, but couples concerns; Option B is clearer. Either is safer than A.

## 7. Recommended architecture (for owner decision)

**Recommend Option B** (dedicated read-only `GET /broker/auth/nonce`) with strict controls; **Option C** acceptable if owner prefers one-call bootstrap.

### Proposed contract (Option B, design only)
- Method/path: `GET /wp-json/nivas/v1/broker/auth/nonce`
- Permission: logged-in + `nivas_view_own_account` (same read gate as `/broker/me`), no nonce required.
- Request: no body, no user-id params, no nonce-selection params.
- Behavior: get current user from WP auth context; return `wp_create_nonce('wp_rest')` for that current user only.
- Success: `200` `{ code:"nivas_rest_nonce", message:"...", data:{ rest_nonce:"..." } }`
- Errors: 401 unauthenticated, 403 forbidden/not eligible.
- Headers: `Cache-Control: no-store`.

### Why preferred
- Explicit contract for CSRF bootstrap.
- Minimal backend surface; reuses WP nonce API.
- No custom auth/JWT.
- Works with current Vite proxy and cookie model.
- Preserves existing logout nonce requirement.

### Why alternatives less suitable
- A: brittle/inexact contract.
- C: acceptable but less explicit; B makes nonce lifecycle auditable.

## 8. Frontend startup flow (proposed)

1. App starts -> `AuthProvider` state = `loading`.
2. Call `GET /broker/me` with `credentials:'include'`.
3. If 401/403 -> clear session, set unauthenticated.
4. If 200 with profile -> call `GET /broker/auth/nonce` (Option B) OR read nonce from `me` (Option C).
5. If nonce endpoint returns 200 with nonce -> set `authenticated`, store profile+nonce in memory.
6. If nonce endpoint fails with 401/403 -> clear session (session not valid).
7. If nonce endpoint fails network/server -> set recoverable error state (do not expose protected data as authenticated mutation-capable; allow retry).
8. Protected routes render only when status is authenticated (or loading placeholder).

Additional rules:
- Deduplicate bootstrap (single in-flight promise/ref).
- Abort on unmount not required but safe.
- No automatic retry loop; manual retry button/action only.
- Multi-tab: each tab bootstraps independently; memory nonce is per-tab.
- Logout after refresh becomes possible once nonce bootstrapped.

## 9. API client design (proposed)

- Keep `credentials:'include'` and `X-WP-Nonce` injection.
- Add a nonce provider/callback (e.g. `getNonce()`) rather than hard-coding global mutable state where possible.
- For protected mutations: require nonce; if missing, fail with clear auth error (no unsafe request).
- On 401: clear auth state and redirect/login flow.
- On 403 `nivas_invalid_nonce`/`nivas_missing_nonce`: optionally attempt one nonce refresh (Option B) then retry **only idempotent-safe reads?** No — do not auto-retry unsafe mutations. For mutations, surface error and ask user to retry after nonce refresh; for safe GETs, one retry is acceptable.
- No automatic retry for POST/PATCH/DELETE except carefully designed idempotent renew with same idempotency key (future).
- Do not log nonce values.

## 10. Logout contract (proposed)

Preconditions: authenticated session known + current nonce available.

Sequence:
1. UI disables logout button.
2. Call `POST /broker/auth/logout` with cookie credentials + `X-WP-Nonce`.
3. On 200: clear in-memory profile/nonce/state; navigate to `/login`.
4. On 401: treat as already unauthenticated; clear local state; navigate to `/login` (do not claim "logged out on server" if uncertain; say session expired).
5. On 403 invalid/missing nonce: refresh nonce once, if refresh succeeds prompt/allow retry; do not loop.
6. On network failure: keep local state unchanged and show error (server logout not confirmed).

Never weaken nonce validation.

## 11. Security requirements checklist

- Authenticated WP session required: YES (permission callback).
- Nonce for current user only: YES (`wp_create_nonce` uses current user context).
- Correct action: `wp_rest`.
- No user ID accepted from browser: YES (no params).
- No bypass of cookie auth/permission checks: YES.
- CSRF preserved: YES.
- No nonce in logs/URLs: YES (POST response body/JSON only, no-store).
- Frontend memory only: YES.
- Expired/invalid session handled safely: YES.

## 12. Test strategy (design)

Backend (PHPUnit/integration, when authorized):
- Authenticated broker gets 200 + `rest_nonce`.
- Unauthenticated gets 401.
- Logged-in but lacking capability gets 403.
- Nonce verifies with `wp_verify_nonce($nonce,'wp_rest')` for current user.
- No-store header present.
- No user-id param accepted/influences result.
- Logout still fails without nonce and succeeds with valid nonce.

Frontend (manual now, automated later when test infra approved):
- Login stores nonce and profile.
- Refresh: `/broker/me` + nonce bootstrap restores authenticated+logout-ready state.
- Unauthenticated startup -> login redirect.
- Expired session during bootstrap -> cleared state.
- Logout after refresh succeeds.
- Logout with missing/invalid nonce shows safe error; no false success.
- 401 clears state; 403 nonce error prompts refresh/retry.
- Concurrent bootstrap deduped.

## 13. Production considerations

- Same-site deployment preferred (or strict CORS allowlist with credentials).
- HTTPS required for secure cookies in production.
- Vite dev proxy is local-dev only.
- Nonce endpoint must be no-store and not CDN-cached.
- Rate-limit not strictly necessary for read bootstrap but harmless; keep consistent.
- Monitor 401/403 nonce errors after deploy.

## 14. Owner decision register

| # | Decision | Recommendation | Alternatives | Security impact | Files affected (future) |
|---|---|---|---|---|---|
| N1 | Bootstrap mechanism | Option B: dedicated `GET /broker/auth/nonce` | Option C embed in `/broker/me`; Option A WP-native external | B/C safe if constrained; A brittle | Backend controller/service/registrar tests; frontend AuthProvider/types |
| N2 | Response shape | `{data:{rest_nonce}}` consistent with login | flat field | low | frontend type mapping |
| N3 | Admin nonce bootstrap | same endpoint pattern but admin capability gate when admin auth flow is implemented | broker-only now | medium | admin controllers/auth flow |
| N4 | 403 nonce auto-refresh policy | refresh once for safe GETs only; never auto-retry unsafe mutations | always retry | CSRF/duplicate action risk | `api/client.ts`, auth provider |
| N5 | Where to place endpoint | `BrokerAuthController` (`/broker/auth/nonce`) | `BrokerAccountController` | low | controller choice |

## 15. PASS / FAIL / BLOCKED counts

| Check | Result |
|---|---|
| Current nonce lifecycle traced (login/me/refresh/logout) | PASS |
| Root cause identified (nonce only in login response + memory; no bootstrap endpoint) | PASS |
| WordPress nonce architecture reviewed | PASS |
| Options A/B/C compared | PASS |
| Recommendation provided (Option B, C acceptable) | PASS |
| Frontend startup/logout/API client design documented | PASS |
| Security requirements/checklist documented | PASS |
| No source/config/DB/WordPress/runtime changes made | PASS |

**Totals:** 8 PASS, 0 FAIL, 0 BLOCKED.

## 16. Confirmation

- Confirmed: **read-only design only**.
- Confirmed: **no React/PHP/CSS/config/env/wp-config/DB/WordPress options/core files modified**.
- Confirmed: **no packages installed**.
- Confirmed: **no mutating endpoints invoked; no users created**.
- Confirmed: **no Hostinger access; no deployment; no git destructive operations**.

**Stop here. Do not implement nonce endpoint or Phase 39.2.2 without explicit owner authorization.**