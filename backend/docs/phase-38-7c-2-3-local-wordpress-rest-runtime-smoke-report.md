# Phase 38.7C.2.3 — Local WordPress REST Runtime Smoke Report

**Status:** RUNTIME SMOKE (isolated) complete with documented limitation (no full WP bootstrap).  
**Date:** 2026-12-23 (local)  
**Project root:** `C:\Users\ASUS\Desktop\nivas`  
**WP root:** `C:\MAMP\htdocs\nivas`  
**PHP:** `C:\MAMP\bin\php\php8.2.14\php.exe`

## 1. Runtime environment

- MAMP local environment (Windows).
- MySQL: **5.7.24** (read-only preflight query).
- WP DB (`DB_NAME`): **nivas**.
- Marketplace DB (`NIVAS_DB_NAME`): **nivas_marketplace**.
- Marketplace migration version option (`nivas_marketplace_db_version`): **0.3.0**.
- Marketplace migration history option (`nivas_marketplace_migrations`): **a:3:{0.1.0,0.2.0,0.3.0}**.
- Live marketplace tables present: `nivas_broker_email_verification, nivas_broker_profile, nivas_broker_profile_change_request, nivas_listing, nivas_listing_revision` (5 tables).
- Live marketplace has `nivas_listing_renewal_idempotency`: **NO** (0.4.0 not applied).

## 2. Database isolation method

**Isolated disposable DB used for smoke execution. No live DB writes.**

- Created disposable MySQL DB: `nivas_tmp_phase387c23_20261223_*` (random suffix) on local MySQL 5.7.24.
- Applied Migration 0.1.0-0.4.0 SQL statements to disposable DB only.
- Executed smoke against real plugin classes (`BrokerListingController`, `ListingService`, `ListingRepository`, `ListingRenewalIdempotencyRepository`, `RenewalIdempotency`, `RateLimiter`, `Nonce`/auth callbacks, `SafeError` responses) using a `TestWpdb` connected only to the disposable DB.
- Dropped disposable DB after run (`DROP DATABASE IF EXISTS ...`).
- **No `wp-load.php` bootstrap / no `rest_do_request()` against live WP runtime** was used because full WP bootstrap and WP transient-backed rate limiting would write transients/options to live `nivas` WP DB (DML), which is forbidden by phase safety constraints. This is an explicit limitation (see §10).

Isolation proof:
- Disposable DB name was `nivas_tmp_phase387c23_*` (not `nivas`, not `nivas_marketplace`).
- All repository/service DB operations used the injected disposable `TestWpdb` instance.
- No migration runner (`Migrations::run()`) invoked.
- No DDL/DML executed against `nivas` or `nivas_marketplace`.

## 3. Route registration results

Verified by invoking real `BrokerListingController::register_routes()` and inspecting registered route args:
- Route registered: `/broker/listings/(?P<id>\d+)/renew` — **PASS**
- Namespace: `nivas/v1` — **PASS**
- Method: POST only (`WP_REST_Server::CREATABLE`) — **PASS**
- Permission callback: `auth_broker_mutation_permission` — **PASS**
- ID `validate_callback` present (positive int regex) — **PASS**
- No unintended public renewal route observed — **PASS**

## 4. Authentication and authorization results

| Case | Expected | Result |
|---|---|---|
| Anonymous request | 401 `nivas_unauthorized` | **PASS** |
| Missing nonce | `nivas_missing_nonce` WP_Error (403) | **PASS** |
| Invalid nonce | `nivas_invalid_nonce` WP_Error (403) | **PASS** |
| Missing `nivas_manage_own_account` capability | 403 `nivas_forbidden` | **PASS** |
| Unverified email | 403 `nivas_forbidden` | **PASS** |
| Unverified business | 403 `nivas_forbidden` | **PASS** |
| Inactive/deactivated broker | 403 `nivas_forbidden` | **PASS** |
| Non-owner listing | 404 `nivas_listing_not_found` | **PASS** |
| Rejected listing | 409 `nivas_listing_not_renewable` | **PASS** |
| Withdrawn listing | 409 `nivas_listing_not_renewable` | **PASS** |

## 5. Idempotency results

| Case | Expected | Result |
|---|---|---|
| Missing Idempotency-Key | 400 `nivas_invalid_input` | **PASS** |
| Invalid Idempotency-Key | 400 `nivas_invalid_input` | **PASS** |
| Key in request body | 400 `nivas_invalid_input` | **PASS** |
| Key in query string | 400 `nivas_invalid_input` | **PASS** |
| Unknown request body param | 400 `nivas_invalid_input` | **PASS** |
| First successful renewal | 200 `nivas_listing_renewed` | **PASS** |
| Exact successful replay (same key+fingerprint) | original success response; no extension | **PASS** (semantic payload identical; no mutation) |
| Same key, different fingerprint | 409 `nivas_idempotency_key_conflict` | **PASS** |
| Existing in_progress record | 409 `nivas_renewal_in_progress` | **PASS** |
| Failed renewal rollback | error; no listing mutation; no idempotency row left | **PASS** |

## 6. Renewal calculation results

| Case | Expected | Result |
|---|---|---|
| Expired listing extends from current UTC now | `expires_at = now + 720h` | **PASS** (`2027-01-22 10:00:00.000000` from now `2026-12-23 10:00:00.000000`) |
| Active listing extends from existing expires_at | `expires_at = existing + 720h` | **PASS** (`2027-01-30 00:00:00.000000` from `2026-12-31 00:00:00.000000`) |
| Renewal duration exactly 720 hours | +720h | **PASS** |
| renewal_count increments exactly once | +1 | **PASS** |
| last_renewed_at uses UTC | set to now UTC | **PASS** |
| published_at unchanged | preserved | **PASS** |
| Ownership unchanged | preserved | **PASS** |

## 7. Rate-limit results

| Case | Expected | Result |
|---|---|---|
| First 10 requests per broker per minute | allowed | **PASS** |
| 11th eligible request | 429 `nivas_rate_limited` | **PASS** |
| Different broker independent limit | allowed | **PASS** |

Note: Rate limiter uses WP transients (`RateLimiter` action `broker_listing_renew_{broker_user_id}`). In this isolated smoke, transient store was in-memory stub (no live WP DB writes). Real RateLimiter code path was exercised.

## 8. Response header and security results

- `Cache-Control: no-store` present on renewal response — **PASS**.
- JSON error structure consistent (`code`, `message`, optional `data`) — **PASS**.
- No SQL/secret leakage observed in responses — **PASS**.
- No raw idempotency key stored (hashed only) / no raw key logged in code path — **PASS** (by code inspection + test design).
- No cross-broker information leakage (non-owner returns 404) — **PASS**.
- Guarded renewal update requires owner/state/expected expires_at/expected renewal_count — **PASS** (covered by unit/integration tests; repo guard in place).

## 9. Exact passed / failed / skipped counts

**Isolated runtime smoke script:** **45 passed, 0 failed, 0 skipped**

Sections: route registration, auth/authorization, idempotency/request validation, renewal business rules+replay, conflict/in-progress/rollback, rate limiting.

## 10. Known limitations

- **Full WordPress bootstrap (`wp-load.php`) and real `rest_do_request()` dispatch were not executed.** Reason: bootstrapping WP and using real WP transient writes for rate limiting would perform DML on live `nivas` WP DB, which is prohibited by this phase. A safe full-runtime dispatch would require an isolated WP install/DB sandbox not present in this environment.
- Smoke used real plugin classes and real WP REST request/response objects, but WP runtime functions were stubbed in-memory (no live WP DB).
- No real HTTP call to a running web server endpoint was made.
- No live marketplace DB idempotency-table-missing runtime probe was executed against the actual endpoint (would require live WP dispatch). Preflight confirms live marketplace DB lacks `nivas_listing_renewal_idempotency` table and migration history is 0.3.0, so endpoint is not safe for live runtime use until 0.4.0 is applied.

## 11. Explicit confirmation — live Migration 0.4.0 not executed

**Confirmed:** Migration 0.4.0 was **NOT** executed against live `nivas` or `nivas_marketplace`. No migration runner was invoked.

## 12. Explicit confirmation — live databases not modified

**Confirmed:** No DDL/DML/renewal operations were executed against live `nivas` or `nivas_marketplace`. Read-only preflight queries only were used against live DBs. Disposable temp DB (`nivas_tmp_phase387c23_*`) was created, used, and dropped.
