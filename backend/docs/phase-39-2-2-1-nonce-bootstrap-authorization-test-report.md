# Phase 39.2.2.1 — Nonce Bootstrap Authorization Test Completion (Security Testing Only)

**Status:** Completed. No production source (PHP/React) modified. No DB schema/migration/config/wp-core changes.

## 1. Objective

Complete the blocked authorization test from Phase 39.2.2 for:

`GET /wp-json/nivas/v1/broker/auth/nonce`

Focus: no-capability authenticated WordPress user is denied (403), while eligible current-user gets nonce.

## 2. Test environment

- Local MAMP WordPress: `C:\MAMP\htdocs\nivas` / `http://localhost/nivas/`
- Project: `C:\Users\ASUS\Desktop\nivas`
- PHP CLI: `C:\MAMP\bin\php\php8.2.14\php.exe`
- Endpoint implementation inspected (read-only): `backend/wordpress/wp-content/plugins/nivas-marketplace/includes/REST/BrokerAuthController.php`
- Tests executed via local `wp-load.php` + `rest_do_request()` (read-only endpoint calls). No external HTTP mutation.

## 3. Test isolation approach

- Used isolated temporary WordPress users (unique login/email `tmp_p39221_*@example.invalid`) created only for test.
- No real user credentials used. No existing real users modified.
- For the eligible-user case, capability `nivas_view_own_account` was added **only to the temporary test user** (isolated), then the user was deleted.
- No global role definitions changed. No broker profiles/marketplace business data changed.
- Cleanup executed in `finally` block; temp users deleted and verified absent.

Note: first test script had a harness bug (stale current-user after cap grant) producing false 403s; it was discarded and replaced with corrected script. Both temporary users were cleaned up (IDs 50 and 52).

## 4. Results

### A. Anonymous user
Request: `GET /wp-json/nivas/v1/broker/auth/nonce` (no auth)

- Status: `401` — **PASS**
- Code: `nivas_unauthorized` — **PASS**

### B. Authenticated user WITHOUT `nivas_view_own_account`
(temporary subscriber, no nivas cap)

- Status: `403` — **PASS**
- Code: `nivas_forbidden` — **PASS**
- No `rest_nonce` returned — **PASS**
- `user_id=1` param supplied: still `403`, no nonce returned (param ignored; no user selection) — **PASS**

### C. Authenticated user WITH `nivas_view_own_account`
(same temp user, capability granted only to that temp user)

- Status: `200` — **PASS**
- `success: true` — **PASS**
- `data.rest_nonce` present (len 10) — **PASS**
- `Cache-Control: no-store` — **PASS**
- `wp_verify_nonce(nonce, 'wp_rest')` valid for current user — **PASS**
- Current user confirmed as temp user (not admin) — **PASS**

### D. Admin access
(local administrator account, verified capability present)

- `nivas_view_own_account` capability present: **PASS** (admin_id=1)
- Status: `200` — **PASS**
- Nonce present — **PASS**
- `Cache-Control: no-store` — **PASS**
- `wp_verify_nonce` valid for current admin user — **PASS**

## 5. Security observations

- Endpoint denies anonymous and no-capability authenticated users.
- No nonce leakage on denied requests.
- No user-id parameter influences result.
- Nonce is generated for current authenticated user context (`wp_rest`) and is verifiable.
- No production source/capability/role changes required.

## 6. Regression results

- Plugin offline tests (`php tests/run.php`): **PASS** — 137 assertions passed, 0 failed.
- Frontend build (`npm run build`): **PASS** (Vite build completed; existing chunk-size warning only).

## 7. Cleanup confirmation

- Temp user 50 deleted: yes; exists after cleanup: no.
- Temp user 52 deleted: yes; exists after cleanup: no.
- No real users modified. No broker profiles/marketplace data changed.

## 8. Git status before / after

**Before:** dirty/untracked worktree with pre-existing modified and untracked files (backend plugin files/docs/tests + frontend 39.2 files). No git destructive actions.

**After:** same pre-existing dirty/untracked worktree; this phase added only:
- `backend/docs/phase-39-2-2-1-nonce-bootstrap-authorization-test-report.md` (this report)

No production PHP/React source changes.

## 9. Exact PASS / FAIL / BLOCKED counts

| Test | Result |
|---|---|
| Anonymous returns 401 `nivas_unauthorized` | PASS |
| No-capability authenticated user returns 403 `nivas_forbidden` | PASS |
| No-capability response contains no nonce | PASS |
| No-capability with `user_id` param still denied/no nonce | PASS |
| Eligible authenticated user (isolated temp, capability granted only to temp) returns 200 | PASS |
| Eligible response has `success:true` and `rest_nonce` | PASS |
| Eligible response `Cache-Control: no-store` | PASS |
| Eligible nonce verifies for current user (`wp_rest`) | PASS |
| Admin (capability verified) returns 200 + nonce + no-store + verifies | PASS |
| Existing offline PHP tests | PASS (137/0) |
| Frontend build | PASS |
| Temp user cleanup | PASS (both deleted) |

**Totals:** 12 PASS, 0 FAIL, 0 BLOCKED. (Phase 39.2.2 blocked item resolved.)