# Phase 39.7.2.5.1 — Secure WordPress REST Nonce Bootstrap Design

**Scope:** DESIGN/DOCUMENTATION ONLY. No implementation. No source/tests/DB/config/cookie/secret changes.

## 1. Current authentication architecture (verified)

### Frontend
- `src/main.tsx`: wraps app in `AuthProvider`.
- `src/app/providers/auth/AuthProvider.tsx`: in-memory auth state (`status/profile/nonce/error/nonceMissingForSession`), no localStorage/sessionStorage persistence.
- `src/app/providers/auth/AuthContext.tsx` + `authTypes.ts`: `useAuth()` hook/context.
- `src/api/client.ts`: `fetch` wrapper, `credentials:'include'` always, `X-WP-Nonce` only when `options.nonce` passed; base URL from `VITE_NIVAS_API_BASE_URL` or dev default `/nivas/wp-json/nivas/v1` (Phase 39.7.2.5) / prod default `/wp-json/nivas/v1`.
- `src/pages/LoginPage.tsx`: validates form, calls `login(identifier,password)`, navigates to `/seller/dashboard`.
- `src/components/auth/RequireAuth.tsx`: gates protected routes; loading/error/unauthenticated handling.
- `src/components/domain/DashboardShell.tsx`: sign-out button calls `logout()` then navigates `/login` on success; shows logout error on failure.
- `src/components/seller-dashboard/SellerBrokerOverview.tsx`: `api.get('/broker/dashboard/overview')` (no nonce) on mount.
- `vite.config.ts` (Phase 39.7.2.5): proxies `/nivas/wp-json` -> `http://localhost` and `/wp-json` -> `http://localhost/nivas`, `changeOrigin:false`.

### Backend
- `BrokerAuthController.php`: `POST /broker/auth/login` (public), `POST /broker/register`, `POST /broker/email/verify`, `POST /broker/email/verification/resend` (public), `GET /broker/auth/nonce` (`auth_broker_nonce_permission`: logged-in + `nivas_view_own_account`, no nonce check in plugin callback).
- `BrokerAccountController.php`: `POST /broker/auth/logout` (logged-in + `nivas_manage_own_account` + `Nonce::verify_rest_request()`), `GET /broker/me` and `GET /broker/profile` (logged-in + `nivas_view_own_account`, no nonce check in plugin callback), password/profile routes.
- `BrokerListingController.php`: `GET /broker/dashboard/overview` (logged-in + `nivas_view_own_account`, no nonce check in plugin callback).
- `BrokerAccountService.php`: `login()` authenticates via `wp_authenticate()`, checks broker eligibility/cap, calls `wp_set_current_user()` + `wp_set_auth_cookie($auth->ID, true)`, returns `rest_nonce` (`wp_create_nonce('wp_rest')`) + profile. `logout()` calls `wp_logout()`. `me()` returns profile for eligible broker.
- `Security/Nonce.php`: `verify_rest_request()` requires `X-WP-Nonce` for cookie-authenticated logged-in requests without `Authorization` header; rejects missing/invalid nonce.

### Verified current flow
- Login: frontend POSTs credentials (no nonce) -> backend sets WP auth cookie + returns nonce/profile -> frontend stores in memory.
- Bootstrap/refresh: frontend GET `/broker/me` (no nonce) -> if profile ok GET `/broker/auth/nonce` (no nonce) -> stores nonce.
- Logout: frontend POST `/broker/auth/logout` with nonce.
- All requests use `credentials:'include'`.

## 2. Root cause and nonce bootstrap deadlock (verified)

### Root cause A (fixed for transport by 39.7.2.5)
- WP local cookie paths: `COOKIEPATH=/nivas/`, `SITECOOKIEPATH=/nivas/` (verified by read-only wp-load check). Old SPA calls to `/wp-json/...` were outside `/nivas/`, so browser did not send WP auth cookies.
- Phase 39.7.2.5 aligned dev path/proxy to `/nivas/wp-json/...` so cookies can be sent. This is necessary.

### Root cause B (remaining deadlock)
- WP core REST cookie authentication enforces nonce presence/validity for cookie-authenticated requests (`rest_cookie_check_errors()` -> `rest_authentication_errors`; missing/invalid cookie nonce => `rest_cookie_invalid_nonce`, 403 "Cookie check failed"). This is WP core behavior (verified by WP docs/behavior; consistent with observed symptom).
- Once cookies are actually sent (after 39.7.2.5 path fix), any authenticated REST GET/POST without a valid `X-WP-Nonce` is rejected by WP core before/at REST auth layer.
- Frontend currently sends nonce on mutations only when explicitly passed; it does **not** send nonce on GETs (`/broker/me`, `/broker/auth/nonce`, `/broker/dashboard/overview`).
- After refresh, frontend memory nonce is empty. It cannot call `/broker/auth/nonce` to obtain one because that call itself is cookie-authenticated and lacks nonce -> deadlock.
- Therefore cookie-path fix alone is insufficient; nonce lifecycle must be completed.

## 3. WordPress core behavior findings (verified / design-relevant)

- **Verified in codebase:** login sets WP auth cookie via `wp_set_auth_cookie()` and creates nonce with `wp_create_nonce('wp_rest')`. Plugin nonce verification uses `wp_verify_nonce()` action `wp_rest` and expects `X-WP-Nonce`.
- **Verified in codebase:** plugin read endpoints do not check nonce; mutation endpoints do. But WP core may still reject cookie-auth requests missing nonce.
- **WP core behavior (standard, relied on by design):** for cookie-authenticated REST requests, WP requires `X-WP-Nonce`/`_wpnonce` (`wp_rest`). Missing/invalid nonce causes `rest_cookie_invalid_nonce` (403). This applies regardless of our plugin permission callback unless the auth error is filtered.
- **WP core behavior:** `wp_create_nonce('wp_rest')` is user-specific and time-bounded (WP nonce tick lifecycle). It can be generated server-side for the current authenticated user.
- **CORS/same-origin:** Browser blocks cross-origin reading of responses unless server allows permissive CORS. Project does not add permissive CORS; dev uses same-origin Vite proxy.

## 4. Alternatives evaluated

### A1. Keep current bootstrap (GET /broker/me then GET /broker/auth/nonce, no nonce)
- Security: unchanged.
- CSRF: n/a.
- Refresh works: **No** once cookies are sent (WP core blocks missing nonce).
- Backend/frontend changes: none.
- **Reject.**

### A2. Send stored nonce on all authenticated GETs; keep login-returned nonce
- Security: good; aligns with WP core cookie+nonce model.
- CSRF: strong (nonce required).
- Refresh works: **Only after nonce is obtained**; does not solve bootstrap deadlock.
- Changes: frontend API client/AuthProvider callers.
- **Required partial measure, not sufficient alone.**

### A3. Public/unauthenticated nonce endpoint
- Security: bad/confused. Nonce for user 0 is meaningless for broker auth; endpoint could be abused/misused. Also does not prove cookie session.
- Refresh works: no for real user session.
- **Reject.**

### A4. Narrow backend bypass of `rest_cookie_invalid_nonce` for exact GET `/broker/auth/nonce` only
- Security: narrowly scoped. Endpoint remains same-origin, GET, no side effects, requires logged-in + `nivas_view_own_account` in permission callback, returns nonce only for current user. Cross-origin attacker cannot read response without permissive CORS (not present). Browser-triggered GET has no state mutation.
- CSRF: acceptable if CORS not permissive and endpoint is read-only; does not weaken mutation nonce checks.
- Refresh works: **Yes** (cookie-authenticated GET can obtain fresh nonce).
- Changes: small backend filter + keep existing endpoint.
- Proxy compatibility: yes (same route path).
- **Recommended.**

### A5. New dedicated bootstrap endpoint returning {nonce, profile}
- Security: similar to A4 if same narrow bypass.
- Refresh works: yes, one round trip.
- Changes: backend new endpoint + frontend bootstrap.
- Adds endpoint surface; not necessary because existing endpoints can be reused.
- **Acceptable fallback; not preferred over reusing existing endpoint.**

### A6. Return profile+nonce from `/broker/me` and bypass nonce for `/broker/me`
- Security: larger response; bypass on profile endpoint broader than needed.
- Refresh works: yes.
- Changes: backend response shape/filter + frontend.
- **Less preferred (larger bypass surface).**

### A7. Embed nonce in WP-rendered HTML / admin-ajax
- Not compatible with separate Vite SPA architecture.
- **Reject.**

### A8. JWT/custom token
- Explicitly forbidden; weakens/changes security model.
- **Reject.**

## 5. Recommended architecture

### Recommendation (safe, smallest compatible)
Combine **A2 + A4 + existing login nonce + existing cookie-path fix**:

1. **Keep dev cookie-path alignment** (Phase 39.7.2.5): dev base `/nivas/wp-json/nivas/v1`, Vite proxy `/nivas/wp-json`.
2. **Always attach X-WP-Nonce to authenticated API requests when a nonce is available**, including GETs. (Frontend API client/AuthProvider integration.)
3. **Reuse `/broker/auth/nonce` as the sole refresh bootstrap endpoint.** Backend adds a narrowly scoped `rest_authentication_errors` (or equivalent) exemption only for `rest_cookie_invalid_nonce` on exact route `GET /nivas/v1/broker/auth/nonce` (namespace/route match) so cookie-authenticated users can obtain a fresh nonce without already having one. The route's permission callback still requires logged-in + `nivas_view_own_account`; response remains nonce-only for current user.
4. **Refresh/bootstrap sequence:** call `GET /broker/auth/nonce` (credentials included, no nonce). On success, store nonce in memory, then call `GET /broker/me` with `X-WP-Nonce` and credentials to restore profile. (Two calls; both existing endpoints; no new endpoint.)
5. **Login sequence:** keep existing login response nonce; after login store nonce+profile; subsequent requests include nonce.
6. **Logout:** POST `/broker/auth/logout` with cookie + `X-WP-Nonce`; clear frontend state only according to confirmed response rules.

This keeps WP cookie auth + REST nonce for all normal authenticated API calls, solves refresh deadlock with a minimal, auditable exception, and avoids new endpoints.

## 6. Exact endpoint/request flow

### A. Login
1. Frontend `POST /broker/auth/login` `{identifier,password}` (no nonce, credentials included).
2. Backend authenticates, sets WP auth cookie, returns `{data:{rest_nonce, profile}}`.
3. Frontend stores `profile` + `nonce` in memory; sets `authenticated`.
4. Protected requests use `X-WP-Nonce` + cookies.

### B. Browser refresh (recommended)
1. AuthProvider mounts, status `loading`.
2. Frontend `GET /broker/auth/nonce` (credentials included, no nonce). Dev path under `/nivas/wp-json/...` so cookie is sent.
3. Backend narrow bypass allows WP core cookie-nonce deadlock for this exact GET route only; permission callback verifies logged-in + `nivas_view_own_account`; returns fresh nonce.
4. Frontend stores nonce in memory.
5. Frontend `GET /broker/me` with `X-WP-Nonce` + credentials.
6. Backend validates nonce (WP core + plugin as applicable) and returns profile.
7. Frontend sets `authenticated` with profile+nonce.

Failure handling:
- Step 2 returns 401/403 from permission callback (not logged in / no cap / invalid cookie session): clear session -> unauthenticated.
- Step 5 returns 401/403: clear session -> unauthenticated.
- Network/5xx: set error state (retryable) without falsely claiming unauthenticated unless clearly auth failure.

### C. Authenticated GET requests
- `/broker/me`, `/broker/profile`, `/broker/dashboard/overview`, `/broker/listings`, etc. all send credentials and `X-WP-Nonce` when nonce exists.
- If nonce missing but session is supposed to be authenticated, trigger single bootstrap (coalesced) before/for request or fail safely to session re-bootstrap.

### D. Logout
1. Frontend ensures nonce exists (use stored nonce; optionally bootstrap only if missing and not known-unauthenticated).
2. Frontend `POST /broker/auth/logout` with `X-WP-Nonce` + credentials.
3. Backend verifies auth+cap+nonce; calls `wp_logout()`; returns 200.
4. Frontend clears in-memory profile/nonce/state only on confirmed 200 (or on confirmed 401 session-gone per existing safe policy) and redirects to `/login`.
5. On 403/nonce failure: do not claim logout success; may refresh nonce once and retry once (bounded) or show error.
6. After clear, protected requests have no nonce/state and cookies should be invalidated by WP.

## 7. Frontend API client design (proposal)

- Keep single `api` client.
- Add a request option/default mechanism to attach current nonce automatically for protected requests (e.g. `auth:true` or client-level nonce getter), while allowing public requests to omit.
- `getApiBaseUrl()` remains as 39.7.2.5 (dev/prod alignment).
- Attach `X-WP-Nonce` for GET/POST/PATCH/PUT/DELETE when nonce is available and request is marked/auth-default.
- **401/403 handling:**
  - 401: treat as unauthenticated/session expired; clear session state.
  - 403 with WP nonce/cookie-nonce codes (`rest_cookie_invalid_nonce`, `nivas_invalid_nonce`, `nivas_missing_nonce`): attempt one nonce refresh/bootstrap + retry once, only for idempotent/safe requests or carefully for mutations with idempotency; if still failing, surface error (do not loop).
  - 403 authorization/capability (`nivas_forbidden`): do not treat as nonce problem; surface error.
- **No infinite retries:** max one bootstrap + one replay per request.
- **Concurrency:** single shared `bootstrapPromise` (already present pattern in AuthProvider) for nonce/session bootstrap; all callers await same promise.
- **State:** clear in-memory nonce/profile on confirmed auth invalidation.
- Do not store nonce in localStorage.

## 8. Logout and session invalidation design

Responsibilities:
- **Backend:** verify auth cookie + cap + nonce; call `wp_logout()` to destroy WP session/cookies server-side; return explicit success/failure.
- **Frontend:** send cookie+nonce; clear in-memory auth state only on confirmed success (or confirmed already-unauthenticated 401 where appropriate); never claim server logout succeeded on 403/network error.
- **WP auth cookie invalidation:** performed by WP `wp_logout()`/`wp_clear_auth_cookie()` on server.
- **REST nonce invalidation:** WP nonces become invalid when auth session/token changes/logout occurs; frontend must discard old nonce.
- **Error behavior:** 403 nonce error => no logout confirmation, no local clear except maybe keep session; 401 => session already gone, clear local state and redirect to login; network => show error, keep local state.

## 9. Security/CSRF analysis

- Preserves WP cookie auth + REST nonce for mutations and (recommended) for authenticated GETs.
- Narrow bypass for `/broker/auth/nonce` GET only: no state mutation, requires authenticated user+cap, same-origin only, no permissive CORS, returns only current-user nonce. Attacker cannot read cross-origin response.
- Do not bypass nonce for profile/listing/overview/mutation endpoints.
- 403 nonce errors trigger at most one controlled refresh; no blind retry loops.
- No JWT, no token in localStorage, no public auth data.

## 10. Acceptance test plan

1. Login returns usable nonce and profile; frontend stores in memory.
2. Authenticated GETs include `X-WP-Nonce` (overview/me/profile/listings).
3. Browser refresh: bootstrap obtains fresh nonce via `/broker/auth/nonce` with cookie, then `/broker/me` succeeds.
4. Overview loads after refresh.
5. Profile GET succeeds after refresh.
6. Mutations include nonce and succeed when valid.
7. Missing nonce on protected mutation rejected.
8. Invalid nonce rejected.
9. Logout with valid cookie+nonce succeeds; server confirms.
10. Frontend clears state only after confirmed logout/401 as designed.
11. Protected requests fail after logout.
12. Expired/invalid session => 401 handled, state cleared, login required.
13. No infinite bootstrap/retry loop (bounded to 1).
14. Concurrent bootstraps coalesced.
15. No cross-broker data exposure (ownership checks unchanged).
16. Dev proxy path `/nivas/wp-json/...` sends cookies (path match).
17. Production path unchanged (`/wp-json/...`).

## 11. Implementation sequence (next authorized phase)

1. Keep 39.7.2.5 proxy/base changes (already present in worktree).
2. Backend: add narrow `rest_authentication_errors` bypass for exact GET `/broker/auth/nonce` cookie-nonce deadlock only; keep permission callback/cap checks.
3. Frontend: centralize nonce attachment in API client/AuthProvider; send nonce on authenticated GETs.
4. Frontend: change bootstrap to nonce-first (`/broker/auth/nonce`) then `/broker/me` with nonce; coalesce bootstrap.
5. Frontend: bounded 403-nonce retry/refresh logic.
6. Tests: update/add AuthProvider/client tests; add backend test for nonce bootstrap route behavior.
7. Manual local runtime validation with authorized test account (no broker 54/55 changes).

## 12. Remaining risks and dependencies

- **Risk:** Narrow auth-error bypass must be exact-route only; overly broad filter would weaken CSRF. Needs code review/tests.
- **Risk:** WP core behavior/version nuances around `rest_cookie_check_errors` in local MAMP WP version; validate manually.
- **Dependency:** 39.7.2.5 cookie-path alignment must remain (or equivalent) for localhost dev.
- **Dependency:** Browser/runtime validation needs an existing authorized test account credential (not available in this audit).
- **Risk:** 403 classification must distinguish nonce errors from capability/authorization errors to avoid logout/session confusion.
- **Residual:** Login endpoint is public (by design) and rate-limited; no change.

## Confirmation

Design only. No frontend/backend/tests/DB/config/cookie constants/wp-config/WordPress core changed. No implementation started.