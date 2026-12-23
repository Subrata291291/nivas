# Phase 39.2 — Frontend API Client & Authentication Integration (Implementation Report)

**Status:** Implemented (frontend only) with a documented nonce-bootstrap blocker for refreshed sessions. No backend/PHP/DB/wp-config/WordPress core changes.

## 1. Scope implemented

- Central typed API client (`fetch`-based).
- Vite dev proxy for `/wp-json` -> `http://localhost/nivas`.
- WordPress cookie-auth integration (`credentials: 'include'`).
- REST nonce header injection for mutations (`X-WP-Nonce`) when nonce is available.
- Auth provider/context (memory-only state).
- Login integration (existing login page, preserved layout).
- Logout integration (DashboardShell sign-out action).
- Session restoration via `GET /broker/me`.
- Protected route handling for broker/admin routes.
- Basic auth error handling.

Not implemented (out of scope): registration, email verification, password reset wiring, property listing integration, public listing APIs, backend changes.

## 2. Files created / modified

### Created
- `src/api/types.ts` — API error/type contracts (`ApiError`, broker profile, login/me/logout response types).
- `src/api/client.ts` — central API client (`apiRequest`, `api.get/post/patch`), base URL resolution, JSON handling, credentials, nonce/idempotency headers, error normalization, AbortSignal/network handling.
- `src/app/providers/auth/authTypes.ts` — auth state/context types.
- `src/app/providers/auth/AuthContext.tsx` — auth context + `useAuth` hook.
- `src/app/providers/auth/AuthProvider.tsx` — auth bootstrap/login/logout/session restore logic.
- `src/components/auth/RequireAuth.tsx` — route guard.

### Modified
- `src/app/router.tsx` — wrapped broker/admin routes with `RequireAuth`; protected `/mobile/seller/properties/new` as broker-only.
- `src/main.tsx` — added `AuthProvider`.
- `vite.config.ts` — added dev proxy (`/wp-json` -> `http://localhost/nivas`, `changeOrigin:false`, `secure:false`).
- `src/pages/LoginPage.tsx` — wired real login to backend (`identifier` + `password`), loading/error handling, redirect on success; preserved existing layout/structure.
- `src/components/domain/DashboardShell.tsx` — added minimal sign-out button + safe error display for authenticated sessions (additive, no layout redesign).

## 3. API client architecture

- Base URL: `VITE_NIVAS_API_BASE_URL` (trimmed) or default same-origin `/wp-json/nivas/v1` (works with Vite proxy).
- Uses `fetch` with `credentials: 'include'` by default.
- JSON body/response handling; empty/non-JSON-safe handling.
- Adds `Content-Type: application/json` when body present.
- Adds `X-WP-Nonce` when provided.
- Adds `Idempotency-Key` when provided (support for future renew flow).
- Normalizes errors to `ApiError` (status/code/message/details/isNetworkError). Network/abort mapped safely.
- Supports `AbortSignal`.

## 4. Vite proxy configuration

`vite.config.ts` server proxy:
- `/wp-json` -> `http://localhost/nivas`
- `changeOrigin: false`
- `secure: false`

Purpose: same-origin dev requests so WP cookie auth works without CORS changes. Existing frontend routes/assets unaffected.

## 5. Cookie authentication / nonce behavior

- Login uses real backend contract: `POST /broker/auth/login` with `{ identifier, password }`.
- Login success stores in memory: `profile` and `rest_nonce` from response (`data.rest_nonce`).
- Browser WP auth cookie is set by backend and sent via `credentials:'include'`.
- Session restoration: on app startup, AuthProvider calls `GET /broker/me` (cookie-auth). If valid, session becomes authenticated.
- Logout: calls `POST /broker/auth/logout` with `X-WP-Nonce` when nonce is available, then clears in-memory auth state.

### Nonce bootstrap blocker (reported)
- Backend login returns `rest_nonce`; `/broker/me` does not return a nonce; no safe supported nonce bootstrap endpoint exists.
- After page refresh, an existing WP cookie session can be restored via `/broker/me`, but the in-memory nonce is unavailable.
- Because logout requires nonce and backend changes are not authorized, refreshed sessions cannot perform server-side logout securely without a fresh login.
- Implemented handling: logout is blocked with explicit message (`nivas_nonce_missing`) and **does not claim server logout succeeded**. No CSRF weakening.

## 6. Login/logout integration

- Login form preserved visually; now submits real credentials as `identifier/password`.
- Validation kept (email format + password required).
- States: submitting, invalid credentials/generic auth failure (401/403 mapped), rate limit (429), network/server errors.
- On success: navigates to intended route (`location.state.from`) or `/seller/dashboard`.
- Logout: DashboardShell sign-out button (authenticated only) calls backend logout when nonce exists; on failure shows safe error.

## 7. Route protection

- Broker-protected: `/seller/dashboard`, `/seller/properties/new`, `/mobile/seller/properties/new`.
- Admin-protected (UI gate): `/admin/*`.
- Guard behavior: loading state renders session-check message (no redirect flicker), unauthenticated/error redirects to `/login` with `from`.
- Backend remains authoritative for authorization. Admin role verification is limited by lack of admin session endpoint/contract in this scope (see limitations).

## 8. Security checks

- No passwords logged.
- No auth tokens/nonces stored in localStorage/sessionStorage (memory only).
- No secrets added to frontend env/VITE variables.
- API requests use `credentials:'include'` for intended API calls.
- Nonce attached to authenticated mutation when available (logout).
- CSRF protection not weakened.
- Backend authorization unchanged/authoritative.

## 9. Tests / verification

### Automated tests
- **BLOCKED**: no existing frontend automated test framework/script in `package.json` (no vitest/jest). Did not install dependencies.

### Commands run
- `npm run build` — PASS (TypeScript build + Vite production build)

### Result
- TypeScript/Vite build: **PASS**

## 10. UI preservation verification

- Existing routes preserved.
- Login page layout preserved (same structure/components; demo credential prefill removed, real wiring added).
- Seller Dashboard tabs preserved in dashboard component (Overview/My properties/Buyer leads/Plans & featured/Payment history/Profile & KYC) — unchanged.
- No Add Property tab reintroduced to Seller Dashboard tabs.
- Add-property routes preserved; `/mobile/seller/properties/new` additionally protected (broker auth).
- Public pages unaffected.

## 11. Backend unchanged confirmation

- No PHP/backend source modified.
- No DB/migrations/wp-config/WordPress core touched.
- No Hostinger access.

## 12. Known limitations / blockers

1. **Nonce bootstrap blocker (important):** refreshed authenticated sessions cannot obtain REST nonce (no backend bootstrap endpoint). Server logout requires nonce; client blocks logout and asks for fresh sign-in. No backend change made.
2. **Admin session verification limited:** no admin-specific session/me contract used; admin route guard is minimal and backend authorization remains authoritative.
3. **No automated frontend tests** in repo; only build/typecheck executed.
4. Register/email verification/reset/password/listing integrations not implemented (next phases).

## 13. Remaining integration work (future phases)

- 39.3: registration + email verification + reset flows (contract reconciliations D1-D5).
- 39.4: broker profile/dashboard real data.
- 39.5: listing CRUD/renew wiring (idempotency key) + field mapping.
- 39.6: admin review integrations.
- 39.7: public listing API + frontend integration (if approved).
- 39.8: E2E acceptance.

## 14. Counts

| Check | Result |
|---|---|
| API client created | PASS |
| Vite `/wp-json` proxy configured | PASS |
| Auth provider/context/session restore (`/broker/me`) | PASS |
| Login integration (real contract `identifier`/`password`) | PASS |
| Logout integration (nonce-protected when nonce available) | PASS |
| Protected route handling (broker/admin guard) | PASS |
| Build/typecheck (`npm run build`) | PASS |
| Automated frontend tests | BLOCKED (no test infra) |
| Nonce bootstrap for refreshed sessions | BLOCKED (backend limitation; no safe mechanism) |
| Backend unchanged | PASS |

**Totals:** 8 PASS, 0 FAIL, 2 BLOCKED.