# Phase 39.7.2.4 — Authentication Session Persistence & Logout Bug Audit

**Scope:** READ-ONLY audit. No source/tests/DB/config/secrets/cookie/session changes made.

## 1. Authentication architecture overview (verified)

- **Frontend:** React 19 + TS + Vite SPA. Auth state is in-memory React state (`AuthProvider`) with no localStorage/sessionStorage token persistence. Session restoration is attempted on bootstrap by calling backend.
- **Backend:** WordPress custom plugin REST routes under `nivas/v1` (`/wp-json/nivas/v1/...`). Broker login uses `wp_authenticate()` + `wp_set_auth_cookie($auth->ID, true)` and returns a REST nonce + profile in JSON. Protected routes use WP cookie-auth identity (`is_user_logged_in()`, `get_current_user_id()`, capabilities) plus REST nonce for mutating cookie-auth requests.
- **No JWT/custom token system** observed.

Key files (verified):
- `src/main.tsx` — wraps app in `AuthProvider`.
- `src/app/providers/auth/AuthProvider.tsx` — login/bootstrap/logout/session state.
- `src/app/providers/auth/AuthContext.tsx` / `authTypes.ts` — hook/types.
- `src/api/client.ts` — `fetch` wrapper, `credentials:'include'`, optional `X-WP-Nonce`, base `/wp-json/nivas/v1`.
- `src/pages/LoginPage.tsx` — login form, calls `useAuth().login()`.
- `src/components/auth/RequireAuth.tsx` — route gate.
- `src/components/domain/DashboardShell.tsx` — sign-out button calls `logout()`.
- `src/app/router.tsx` — protected seller/admin routes wrapped by `RequireAuth`.
- `vite.config.ts` — `/wp-json` proxy to `http://localhost/nivas`.
- `backend/.../REST/BrokerAuthController.php` — login/nonce routes.
- `backend/.../REST/BrokerAccountController.php` — me/logout/profile/password routes.
- `backend/.../Services/BrokerAccountService.php` — login/logout/me eligibility/session logic.
- `backend/.../Security/Nonce.php` — nonce verification for cookie-authenticated mutations.

## 2. Login request/response flow (verified)

Frontend (`LoginPage.submit()`):
1. Validates email/password locally.
2. Calls `AuthProvider.login(identifier=email, password)`.
3. On success navigates to `from` or `/seller/dashboard`.

`AuthProvider.login()` (`AuthProvider.tsx`):
- `POST /broker/auth/login` body `{identifier,password}` via `api.post()` (no nonce). `api.post()` uses `credentials:'include'`.
- Expects `res.data.profile` and `res.data.rest_nonce`.
- If profile missing => throws `nivas_invalid_login_response`.
- If nonce missing => attempts `fetchFreshNonce()` (`GET /broker/auth/nonce`) fallback; on failure throws.
- Stores `{status:'authenticated', profile, nonce}` in memory only (`useState`/`useRef`). No cookie/localStorage write.

Backend (`BrokerAuthController::login()` -> `BrokerAccountService::login()`):
- Rate-limited by IP/subject.
- Resolves user by identifier, authenticates with `wp_authenticate()`.
- Generic 401 `nivas_auth_invalid` on failures/ineligible states (no enumeration).
- On success: checks broker profile eligibility and `nivas_manage_own_account` capability.
- Calls `wp_set_current_user($auth->ID); wp_set_auth_cookie($auth->ID, true);`
- Creates nonce `wp_create_nonce('wp_rest')` and returns `200` with `{rest_nonce, profile}`.

## 3. Cookie and nonce flow (verified)

- API client sends `credentials:'include'` for all requests (`apiRequest`). It sends `X-WP-Nonce` only when `options.nonce` is provided.
- Login response nonce is stored in memory (`nonceRef` + state). It is **not** sent on normal GETs (overview/me) because GET callers do not pass `nonce`.
- Mutations pass nonce explicitly (e.g. logout passes `{nonce}`; change-password path in panels also passes nonce).
- Backend mutation permission (`BrokerAccountController::auth_broker_permission()`) requires logged-in + `nivas_manage_own_account` + `Nonce::verify_rest_request()` (nonce required for cookie-authenticated requests).
- Backend read permission (`auth_broker_permission_read()`) requires logged-in + `nivas_view_own_account` only (no nonce check in plugin). `/broker/dashboard/overview` uses the same read pattern (`BrokerListingController::auth_broker_read_permission()`).
- `Nonce::verify_rest_request()` accepts `X-WP-Nonce`; if missing and request is cookie-authenticated/logged-in with no Authorization header, returns 403 `nivas_missing_nonce`.

## 4. AuthProvider bootstrap flow (verified)

On mount (`useEffect` once): `refreshSession()`:
1. Sets `status='loading'`.
2. Calls `GET /broker/me` (no nonce passed).
3. If no profile in response => clears session to unauthenticated.
4. If profile exists => calls `GET /broker/auth/nonce` via `fetchFreshNonce()` (also no nonce passed) to obtain fresh REST nonce.
5. On nonce success => sets authenticated with profile+nonce.
6. On nonce failure: if 401/403 => clears session (unauthenticated). Otherwise sets `status='error'` with message.
7. On `/broker/me` failure: if 401/403 => clears session (unauthenticated). Otherwise sets `status='error'`.

`RequireAuth` behavior (verified): loading spinner; on error shows "Could not verify your session" + retry; on unauthenticated redirects to `/login` with `from` state.

## 5. Logout request/response flow (verified)

Frontend (`DashboardShell.handleLogout()`): calls `AuthProvider.logout()`; on success navigates to `/login`; on error shows `logoutError` banner.

`AuthProvider.logout()`:
- Uses in-memory nonce; if missing tries `fetchFreshNonce()` (`GET /broker/auth/nonce`).
- If nonce bootstrap fails with 401/403: clears local session and throws "Your session has expired. Please sign in again."
- If nonce bootstrap fails otherwise: throws "Could not obtain a REST nonce..." (does not clear session).
- Calls `POST /broker/auth/logout` with `{nonce}`.
- On 200: clears local session.
- On 401: clears local session and throws "session expired".
- On 403: throws "Logout was not completed..." and **does not** clear session.

Backend (`BrokerAccountController` -> `BrokerAccountService::logout()`): permission requires logged-in + `nivas_manage_own_account` + valid nonce. Service calls `wp_logout()` and returns 200 `nivas_logout_ok`.

## 6. Vite proxy and origin findings (verified)

`vite.config.ts`:
```ts
server: { proxy: { '/wp-json': { target: 'http://localhost/nivas', changeOrigin: false, secure: false } } }
```
- Frontend origin is `http://localhost:5173`.
- Proxy forwards `/wp-json` to local WP. `changeOrigin:false` keeps host as frontend host.
- API base default is `/wp-json/nivas/v1` (same-origin relative URL). No `.env`/`.env.local`/`.env.development` present overriding it.

**WP cookie path/site (verified by local read-only PHP/wp-load check):**
- `home=http://localhost/nivas`
- `siteurl=http://localhost/nivas`
- `COOKIEPATH=/nivas/`
- `SITECOOKIEPATH=/nivas/`
- `PLUGINS_COOKIE_PATH=/nivas/wp-content/plugins`
- `ADMIN_COOKIE_PATH=/nivas/wp-admin`

**Implication (verified):** WordPress auth cookies are scoped to path `/nivas/`. Frontend requests are made to `/wp-json/...` on `http://localhost:5173` (not under `/nivas/`). Browsers will not attach cookies whose Path is `/nivas/` to `/wp-json/...` requests. Therefore WP auth cookies set by proxied login responses are not sent on subsequent SPA API requests.

## 7. Root cause of each reported problem

### A. "Cookie check failed" message appears
- **Verified contributing mechanics:** WP core REST cookie auth returns `rest_cookie_invalid_nonce` / "Cookie check failed" (403) when a logged-in WP cookie is present but REST nonce is missing/invalid. The frontend Overview displays API error `message` directly (`SellerBrokerOverview` shows `err.message`).
- **Verified context:** With current cookie path (`/nivas/`), WP auth cookies should not be sent to `/wp-json/...` requests; in that case plugin permission callbacks return 401 `Authentication is required` (not WP core "Cookie check failed"). 
- **Assessment (hypothesis, not fully provable from static evidence alone):** the owner-observed "Cookie check failed" is likely the surfaced REST auth failure message seen during the broken session flow (same incident as B), or may occur when WP cookies are present in a browser context where WP core evaluates cookie+nonce before/around the request. The exact string shown depends on which endpoint/error body was surfaced. The codebase definitely surfaces server `message` values to users.

### B. Overview API returns "Authentication is required."
- **Verified root cause:** `/broker/dashboard/overview` is called by `SellerBrokerOverview` as `api.get('/broker/dashboard/overview')` with no nonce and relies on cookie auth. Because WP auth cookies are set for path `/nivas/` but SPA calls `/wp-json/...` (different path), the browser does not send auth cookies. WP sees no logged-in user; `BrokerListingController::auth_broker_read_permission()` returns `SafeError::unauthorized()` => 401 `nivas_unauthorized` / "Authentication is required." 
- This matches the reported symptom exactly.

### C. Logout not working correctly
- **Verified root causes (multiple):**
  1. **Server-side logout cannot authenticate in this setup:** logout requires a valid cookie-authenticated session + nonce (`auth_broker_permission()` checks `is_user_logged_in()` then nonce). Since cookies are not sent due to `/nivas/` path mismatch, the logout POST reaches backend unauthenticated and fails (401 from permission callback).
  2. **Frontend logout behavior on 401:** `AuthProvider.logout()` clears local session and throws "Your session has expired. Please sign in again." for 401. `DashboardShell` catches and displays error but does not navigate on failure path; however `RequireAuth` will also react to unauthenticated state and redirect to login. This produces confusing UX (error/redirect/failure to confirm server logout).
  3. **If nonce missing, fallback bootstrap also fails:** `fetchFreshNonce()` calls `GET /broker/auth/nonce` with no nonce and (in broken setup) no cookies, so it also fails.
- **Net effect:** server session is not reliably invalidated by the UI action in this broken-cookie environment; UI behavior is confusing.

### D. Authentication lost after browser refresh
- **Verified root cause:** `AuthProvider` stores auth only in memory. On refresh it bootstraps by calling `GET /broker/me` (no nonce) expecting cookie session. Due to cookie path mismatch, cookies are not sent => 401. `refreshSession()` treats 401/403 as unauthenticated and calls `clearSession()`. `RequireAuth` then redirects to `/login`.
- Secondary factor: bootstrap also requires a second GET `/broker/auth/nonce` (no nonce) after `/broker/me`; that would also fail under the same cookie/nonce transport issue even if `/broker/me` were somehow reachable.

## 8. Relevant source file and method references (verified)

- `src/api/client.ts` — `getApiBaseUrl()` default `/wp-json/nivas/v1`; `apiRequest()` always `credentials:'include'`, adds `X-WP-Nonce` only when passed.
- `src/app/providers/auth/AuthProvider.tsx` — `refreshSession()` (`api.get('/broker/me')`, then `fetchFreshNonce()` -> `api.get('/broker/auth/nonce')`), `login()`, `logout()` (POST `/broker/auth/logout` with nonce), `clearSession()`.
- `src/components/auth/RequireAuth.tsx` — redirects unauthenticated to `/login`; shows session error state.
- `src/components/domain/DashboardShell.tsx` — logout button -> `logout()` then navigate `/login` only on success.
- `src/pages/LoginPage.tsx` — calls `login()`, navigates to `/seller/dashboard`.
- `src/components/seller-dashboard/SellerBrokerOverview.tsx` — `api.get('/broker/dashboard/overview')` with no nonce.
- `vite.config.ts` — proxies `/wp-json` to `http://localhost/nivas`, `changeOrigin:false`.
- `backend/.../REST/BrokerAuthController.php` — `/broker/auth/login` (public), `/broker/auth/nonce` (auth+cap, no nonce).
- `backend/.../REST/BrokerAccountController.php` — `/broker/auth/logout` (auth+cap+nonce), `/broker/me` (auth+cap, no nonce).
- `backend/.../REST/BrokerListingController.php` — `/broker/dashboard/overview` auth+cap, no nonce.
- `backend/.../Services/BrokerAccountService.php` — `login()` sets WP auth cookie + returns nonce/profile; `logout()` calls `wp_logout()`; `me()` requires eligible broker.
- `backend/.../Security/Nonce.php` — enforces nonce for cookie-authenticated mutation requests.
- WP local config (read-only): `COOKIEPATH=/nivas/`, `SITECOOKIEPATH=/nivas/`.

## 9. Security implications

- The failures do **not** indicate the backend granted unauthorized access; they indicate auth/session transport fails closed (401/403).
- Cookie path mismatch prevents browser credential attachment, which breaks usability but does not weaken server-side checks.
- Logout currently cannot invalidate server-side WP session in this broken dev setup (bad for session hygiene if cookies were ever present).
- Any fix must preserve WP cookie auth + REST nonce requirements, capability checks, and broker eligibility rules. Do not disable nonce checks or treat 403 cookie failures as authenticated.

## 10. Smallest safe proposed fix (design only, not implemented)

**Primary fix (smallest, addresses A/B/C/D): make cookie path compatible with proxied SPA API calls in local dev.**
- Option 1 (preferred local-dev config): define `COOKIEPATH`/`SITECOOKIEPATH` to `/` (and matching admin/plugins cookie paths as appropriate) for the local MAMP environment only, so cookies set by WP are sent to `/wp-json/...` requests on localhost:5173. Scope to local/dev only; do not affect production.
- Option 2: proxy/serve WP so API and cookie path align (e.g. proxy `/nivas` and use `/nivas/wp-json/...` base, or make frontend calls under `/nivas/wp-json` via proxy) — requires careful frontend base/proxy alignment.
- Option 3: run frontend under same path/origin context as WP.

**Secondary robustness (only after primary):**
- Ensure AuthProvider bootstrap/fetches handle WP cookie+nonce behavior consistently. If WP core returns `rest_cookie_invalid_nonce` for cookie-auth GETs missing nonce, either send nonce on bootstrap reads where appropriate or add a narrowly scoped server-side auth/nonce handling adjustment for read endpoints — but this is risky and must not weaken CSRF protection. Prefer fixing cookie transport first.
- Make logout UX clearer when server logout cannot be confirmed (already partially present) but do not claim success.

**Not recommended:** JWT replacement, disabling `rest_cookie_check_errors`, broad nonce bypasses, or weakening permission callbacks.

## 11. Test and acceptance criteria (for future fix phase)

Tests/validation to run after an approved fix:
- Frontend: `npx vitest run`, `npx tsc --noEmit -p tsconfig.app.json`, `npm run lint`, `npm run build`.
- Backend relevant: `phase-37-2-registration.php`, `phase-37-3-account.php`, and any auth-focused tests.
- Manual/local acceptance (safe test account, no broker 54/55 changes): login sets session; `/broker/me` succeeds after login; overview loads real data; browser refresh preserves session; logout invalidates session and next refresh requires login; no "Cookie check failed" / spurious "Authentication is required" for valid session.

Acceptance:
- Login persists across refresh on localhost dev setup.
- Overview API authenticates with same session.
- Logout succeeds server-side and clears frontend state.
- No security regression (nonce still required for mutations, caps enforced, no token leakage).

## Evidence / commands run (read-only)

- `git status --short` (before/after doc creation): worktree already dirty; only this audit doc added.
- Inspected frontend/backend source files listed above.
- Read-only local WP constants check via `php -r` + `wp-load.php` (printed COOKIEPATH/SITECOOKIEPATH/home/siteurl only; no secrets).
- Existing tests run (read-only, temp DBs): `phase-37-2-registration.php` => 70 passed, 0 failed; `phase-37-3-account.php` => 54 passed, 0 failed.
- Frontend tests were previously run in this session: 6 files passed, 28 tests passed (no code changes in this audit phase).

## Stop condition

Audit complete. No fixes implemented. No source/tests/DB/config/secret/cookie/session changes made.