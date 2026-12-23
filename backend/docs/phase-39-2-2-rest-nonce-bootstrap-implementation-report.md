# Phase 39.2.2 — Dedicated WordPress REST Nonce Bootstrap Implementation (Option B)

**Status:** Implemented (minimal, Option B). No DB/config/wp-core changes. No deployment. No git destructive actions.

## 1. Implementation summary

Implemented owner-approved Option B from Phase 39.2.1:

- Added read-only backend endpoint: `GET /wp-json/nivas/v1/broker/auth/nonce`
- Endpoint requires authenticated WP cookie session + existing capability `nivas_view_own_account`, uses `wp_create_nonce('wp_rest')` for current user only, returns no-store response.
- Frontend AuthProvider startup now restores session via `GET /broker/me` then bootstraps a fresh REST nonce via `GET /broker/auth/nonce` (memory only).
- Login still uses nonce returned by login response (no unnecessary bootstrap call after successful login).
- Logout attempts controlled nonce bootstrap only when needed, sends logout with `X-WP-Nonce`, clears state only on confirmed success; handles 401/403/network failures safely.
- Protected route guard shows safe loading/error states (no protected content before bootstrap completes).

## 2. Backend files changed

- `backend/wordpress/wp-content/plugins/nivas-marketplace/includes/REST/BrokerAuthController.php`
  - Added route `GET /broker/auth/nonce` (`READABLE`, permission `auth_broker_nonce_permission`).
  - Added `auth_broker_nonce_permission()`: denies anonymous (`401`), requires `nivas_view_own_account` (`403`), no user selector.
  - Added `nonce()` callback: returns fresh `wp_create_nonce('wp_rest')` for current user only; response includes `success:true`, `code:nivas_rest_nonce`, `data.rest_nonce`; `Cache-Control: no-store`.

## 3. Frontend files changed

- `src/api/types.ts` — added `NonceResponse` type.
- `src/app/providers/auth/AuthProvider.tsx` — added deduped nonce bootstrap (`/broker/auth/nonce`), startup flow (`/broker/me` -> nonce bootstrap), controlled logout nonce refresh, safe error handling.
- `src/components/auth/RequireAuth.tsx` — added safe bootstrap error UI with retry (no protected content; no silent unsafe auth).

(Phase 39.2 files already present/modified in worktree were preserved: `src/api/client.ts`, `src/app/providers/auth/*`, `src/main.tsx`, `src/app/router.tsx`, `src/pages/LoginPage.tsx`, `src/components/domain/DashboardShell.tsx`, `vite.config.ts`.)

## 4. Endpoint contract

### `GET /wp-json/nivas/v1/broker/auth/nonce`

- Auth: WordPress cookie-authenticated session required.
- Capability: `nivas_view_own_account` (existing).
- Input: none (no user_id/user selector accepted or used).
- Success (200, no-store):

```json
{
  "success": true,
  "code": "nivas_rest_nonce",
  "message": "REST nonce issued.",
  "data": { "rest_nonce": "<fresh-wordpress-rest-nonce>" }
}
```

- Errors: 401 `nivas_unauthorized` when not logged in; 403 `nivas_forbidden` when capability missing.

## 5. Authentication and permission behavior

- Permission callback checks `is_user_logged_in()` then `current_user_can('nivas_view_own_account')`.
- Uses current WP user context only; no request param selects user.
- Does not bypass `Nonce::verify_rest_request()` for protected mutations.
- No anonymous access.

## 6. Nonce lifecycle

- Login: backend login still returns `rest_nonce`; frontend stores it in memory.
- Refresh/bootstrap: frontend calls `/broker/me` (cookie session check) then `/broker/auth/nonce` to obtain fresh nonce; stores in memory only.
- Mutations: API client attaches `X-WP-Nonce` when nonce provided.
- Logout: uses in-memory nonce; if missing, attempts one controlled bootstrap; sends `/broker/auth/logout` with credentials + nonce.

## 7. Browser refresh behavior

- On app start, AuthProvider enters loading.
- `/broker/me` validates cookie session.
- If authenticated, `/broker/auth/nonce` fetches fresh nonce.
- On success: authenticated state established with profile+nonce.
- On 401/403: session cleared (unauthenticated).
- On network/bootstrap failure: safe error state shown with retry; protected routes not rendered.

## 8. Logout behavior

- Success: server logout confirmed (`200`) -> frontend clears in-memory auth state.
- Missing nonce: controlled bootstrap attempted; if it fails, logout is not claimed successful.
- 401: session treated as expired; local state cleared; user informed.
- 403: nonce/authorization error surfaced; server logout not claimed.
- Network failure: error surfaced; local state not falsely cleared as server logout.

## 9. Security review

- No nonce exposed in URL params.
- No nonce logged.
- No nonce in localStorage/sessionStorage.
- No user_id accepted.
- Current-user only nonce generation (`wp_create_nonce('wp_rest')`).
- `Cache-Control: no-store` set on success response.
- Existing nonce verification for mutations unchanged.
- No JWT/custom auth.

## 10. Tests / checks executed

### Frontend
- `npm run build` (tsc -b + vite build): **PASS** (built; existing chunk-size warning only).

### Backend (safe local wp-load, read-only)
- Route registration check (`/nivas/v1/broker/auth/nonce`, GET, permission callback present): **PASS**.
- Anonymous `GET /broker/auth/nonce` via `rest_do_request` (no auth): **PASS** (401, `nivas_unauthorized`).
- Authenticated current-user check (local admin, capability `nivas_view_own_account=yes`, read-only): **PASS** (200, `success:true`, `code:nivas_rest_nonce`, nonce present, `Cache-Control: no-store`, `wp_verify_nonce(...,'wp_rest')=yes`).

### Existing tests
- `php tests/run.php` (offline/synthetic, plugin test suite): **PASS** (137 assertions passed, 0 failed).

## 11. Build results

- Frontend build: PASS.
- PHP existing offline test suite: PASS.

## 12. Known limitations

- No PHPUnit/WordPress integration test framework in repo for REST permission matrix; authenticated test used local wp-load admin context (read-only) and anonymous REST dispatch. A dedicated automated REST test for "broker with capability vs logged-in without capability" would require test user fixtures/DB setup not authorized here.
- Admin nonce bootstrap is not a separate admin-specific endpoint; endpoint is capability-gated and works for any authenticated user with `nivas_view_own_account` (current behavior).
- Dev proxy remains local-only (`/wp-json` -> `http://localhost/nivas`).

## 13. Git status before / after

**Before (recorded):** dirty worktree with many pre-existing modified/untracked files (backend plugin files/docs/tests and frontend seller dashboard/router/main/login/vite changes). No reset/clean/stash/checkout.

**After:** same pre-existing dirty/untracked worktree, plus this phase's minimal changes:
- Modified: `backend/.../REST/BrokerAuthController.php` (nonce endpoint), `src/app/providers/auth/AuthProvider.tsx`, `src/components/auth/RequireAuth.tsx`, `src/api/types.ts`.
- Untracked created by this phase: `backend/docs/phase-39-2-2-rest-nonce-bootstrap-implementation-report.md`.

All pre-existing modifications preserved.

## 14. No DB/configuration changes

- No migrations run.
- No DB schema/row changes.
- No wp-config.php changes.
- No WordPress options changes.
- No WordPress core changes.
- No Hostinger access/deploy.

## 15. PASS / FAIL / BLOCKED counts

| Check | Result |
|---|---|
| Dedicated GET `/broker/auth/nonce` implemented (Option B) | PASS |
| Anonymous access denied | PASS |
| Authenticated current-user nonce returned | PASS |
| Current-user isolation (no user selector; uses WP current user) | PASS |
| Cache-Control: no-store on success | PASS |
| Browser refresh flow coded (`/broker/me` -> `/broker/auth/nonce`) | PASS (code+build) |
| Nonce memory-only (no storage) | PASS (code review) |
| Logout after refresh path supported (controlled bootstrap) | PASS (code+build) |
| Existing CSRF/nonce verification unchanged | PASS |
| Existing login behavior preserved | PASS (unchanged) |
| Frontend build | PASS |
| Existing PHP offline tests (`tests/run.php`) | PASS (137/0) |
| Full automated REST integration matrix (no-capability user fixture) | BLOCKED (no test framework/authorized fixtures) |

**Totals:** 12 PASS, 0 FAIL, 1 BLOCKED.