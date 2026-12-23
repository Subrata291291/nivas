# Phase 38.7C.5.7 — Migration 0.5.0 Live Execution + WordPress REST Runtime Acceptance Report

**Status:** COMPLETED (local MAMP only).  
**Migration 0.5.0 applied to local `nivas_marketplace` (authorized). Live REST runtime acceptance passed on synthetic data. Synthetic data cleaned up.**

## 1. Authorization / scope

Owner-authorized (this phase only):
- Migration 0.5.0 execution on `nivas_marketplace` only (established runner).
- Required WP option writes in `nivas` only: `nivas_marketplace_db_version`, `nivas_marketplace_migrations`.
- Real local WordPress bootstrap (`wp-load.php`) + REST runtime acceptance (`rest_do_request()` / REST server dispatch) using synthetic data only.
- Cleanup of synthetic data created for this phase.

Not performed: manual DDL, unrelated DB writes, wp-config/core/frontend/Hostinger changes, git destructive actions, backup restore.

## 2. Worktree safety

- `git status` inspected before start; dirty/untracked worktree preserved.
- No stash/reset/clean/checkout/revert/commit/push.

## 3. Backups (same-window, verified)

Created before migration:

| DB | Path | Size (bytes) | SHA256 |
|---|---|---:|---|
| nivas | `C:\Users\ASUS\Desktop\nivas-backups\nivas-20261223-153113.sql` | 254560 | `4D3761F9CA729B9B89517B8C8F5441295BDC50042D2B0927B6CCEA3F44BC1677` |
| nivas_marketplace | `C:\Users\ASUS\Desktop\nivas-backups\nivas_marketplace-20261223-153113.sql` | 26296 | `C266889B67833CE2A74E54A8633BDF1DD5C43F7BD9FF4F0BDF01FE8192BFDD2E` |

Backup files existed and SHA256 re-verified. No restore/overwrite performed.

## 4. Read-only preflight

- MySQL: `5.7.24` (MAMP local).
- WP DB: `nivas`. Marketplace DB: `nivas_marketplace`.
- Migrations status (wp-load read-only): `current_version=0.4.0`, `applied_count=4`, `registered_count=5`, `tables_created=6`.
- Options: `nivas_marketplace_db_version="0.4.0"`, `nivas_marketplace_migrations=["0.1.0","0.2.0","0.3.0","0.4.0"]`.
- `response_body` column existed: **no**. `nivas_listing_renewal_idempotency` column count: 13.
- `SchemaInspector::verify_against_spec(Migration_0_4_0::expected_schema())`: OK (`missing_tables=[]`, `unexpected_tables=[]`, `mismatches=[]`).
- Indexes/FK on idempotency table matched 0.4.0 (PK, `uq_listing_renewal_idem`, `idx_listing_renewal_idem_listing`, `idx_listing_renewal_idem_status_completed`, FK `fk_lr_idem_listing_id` -> `nivas_listing.id`).
- Baseline actual row counts (marketplace): all 6 tables = 0 (`nivas_broker_email_verification=0`, `nivas_broker_profile=0`, `nivas_broker_profile_change_request=0`, `nivas_listing=0`, `nivas_listing_renewal_idempotency=0`, `nivas_listing_revision=0`).
- Baseline `nivas.wp_options` row count: 145.

## 5. Migration 0.5.0 execution

Executed only via established runner (wp-load + `Migrations::run(true)`):

```json
{"status":"ok","current_version":"0.5.0","applied":["0.5.0"],"migration_count":5,"error":null}
```

No manual DDL. No alternative runner.

## 6. Post-migration verification

- `Migrations::run(false)`: `{"status":"ok","current_version":"0.5.0","applied":[],"migration_count":5,"error":null}`.
- Options: `nivas_marketplace_db_version="0.5.0"`, `nivas_marketplace_migrations=["0.1.0","0.2.0","0.3.0","0.4.0","0.5.0"]`.
- `SchemaInspector::verify_against_spec(Migration_0_5_0::expected_schema())`: OK (no missing/unexpected/mismatches).
- `response_body` column: `longtext`, nullable `YES`, default `NULL`, charset `utf8mb4`, collation `utf8mb4_unicode_520_ci`, positioned after `response_json`.
- `response_json` remains `json`. Existing indexes unchanged. Existing FK unchanged. No unexpected schema changes.
- Marketplace row counts unchanged (all 0). `nivas.wp_options` count unchanged (145).

## 7. Exact authorized wp_options changes

Only these two options changed (values shown before -> after):
- `nivas_marketplace_db_version`: `"0.4.0"` -> `"0.5.0"`
- `nivas_marketplace_migrations`: `a:4{0.1.0..0.4.0}` -> `a:5{0.1.0..0.5.0}`

No other wp_options intentionally changed. During runtime acceptance, 8 temporary `nivas_rl_*` rate-limit transient options were created and then deleted; final wp_options count returned to 145.

## 8. Real WordPress REST runtime acceptance (synthetic only)

Method: real `wp-load.php`, `rest_do_request()` / `rest_get_server()->dispatch()`, synthetic WP users + synthetic broker profiles + synthetic marketplace listings, internal only (no external/public endpoints). Raw-body replay bytes captured by invoking `rest_pre_serve_request` on dispatched response with output buffering (actual served bytes).

### Exact replay proof (active listing)

- First successful renewal: `200`, code `nivas_listing_renewed`, valid nonce, eligible verified/active broker, approved/published listing, valid `Idempotency-Key`.
- `response_body` populated in `nivas_listing_renewal_idempotency`.
- Stored `response_body` length = 642 bytes; original served body length = 642 bytes.
- **`stored response_body === original served bytes`: PASS.**
- Replay (same key/broker/listing): `200`, same code, **`original bytes === replay bytes`: PASS** (642/642), raw-body hook served = `true`.
- Exactly 1 idempotency row; no double renewal (`renewal_count` stayed 1).

### Other runtime checks

- Active renewal extended `expires_at` by +720h from existing future expiry: PASS.
- Expired renewal started from current UTC (+720h window, >= now+719h): PASS.
- `published_at` unchanged on renewal: PASS.
- Missing Idempotency-Key -> 400: PASS.
- Invalid Idempotency-Key -> 400: PASS.
- Query parameter key -> 400: PASS.
- Body parameter key -> 400: PASS.
- Unknown request parameter -> 400: PASS.
- Unauthorized (no logged-in user) -> 401/403: PASS (401).
- Invalid REST nonce -> 403: PASS.
- Unverified broker denied -> 403: PASS.
- Inactive broker denied -> 403: PASS.
- Cross-broker ownership denied -> 404/403: PASS (404 not found).
- Withdrawn listing cannot renew -> 409: PASS.
- Rejected listing cannot renew -> 409: PASS.
- In-progress duplicate -> 409 `nivas_renewal_in_progress`: PASS.
- Rate limit 429 after threshold: PASS (11th request 429, `nivas_rate_limited`).
- Unrelated REST endpoint (`GET /nivas/v1/broker/listings`) unaffected, no raw-body leak, not 500: PASS.
- Cache-Control `no-store` present on renewal response: PASS.

### Legacy compatibility

- Synthetic succeeded idempotency row with `response_body=NULL` and valid `response_json`: replay returned 200 with preserved code and no double renewal. **Semantic fallback PASS. Byte-identical replay NOT claimed for legacy row.**

## 9. Rollback regression (disposable DB only)

`tests/phase-38-7c-5-6-rollback-fault-injection.php` executed during runtime acceptance: **39 passed, 0 failed**. No triggers/fault injection in live DB.

## 10. Cleanup evidence

- Synthetic WP users removed (5 users; `wp_delete_user()`), synthetic broker profiles/listings/revisions/idempotency rows removed.
- Temporary rate-limit transients removed.
- Post-cleanup sanity: no `nivas_rt_*` / `nivas_dbg_*` users; all 6 marketplace tables count = 0; wp_options count = 145.
- Migration 0.5.0 remained applied (version/history still 0.5.0). No migration rollback.

Note: an initial runtime script attempt failed due to a test-script cleanup bug (`wp_delete_user()` not loaded) and nonce/user-handling mistakes in the harness; synthetic artifacts from that attempt were immediately cleaned up and verified before rerun. Final corrected run passed and was cleaned up.

## 11. Exact PASS / FAIL / BLOCKED counts

| Check | Passed | Failed | Blocked |
|---|---:|---:|---:|
| Preflight (version/history/schema/no response_body/0.4.0 spec) | PASS | 0 | 0 |
| Migration 0.5.0 runner execution | PASS | 0 | 0 |
| Post-migration schema/spec/history/run(false)/counts | PASS | 0 | 0 |
| REST runtime acceptance script (corrected final run) | 40 | 0 | 0 |
| Rollback fault-injection regression (disposable DB) | 39 | 0 | 0 |

**Total recorded automated checks: 79 PASS / 0 FAIL / 0 BLOCKED** (plus preflight/migration/post-migration verifications all PASS).

## 12. Known limitations

- Runtime acceptance used internal REST dispatch (`rest_do_request()` / `rest_get_server()->dispatch()` + `rest_pre_serve_request` filter capture), not an external HTTP client. This proves controller/service/raw-body hook behavior in real WP runtime; a separate HTTP-level smoke can be done later if desired.
- Legacy pre-0.5.0 rows (response_body NULL) use semantic replay fallback; byte-identical replay is not claimed for those rows.
- Fingerprint conflict remains defensive-only for parameterless renewal contract (existing design constraint).
- Local MAMP only; no Hostinger deployment/migration.

## 13. Confirmations

- Hostinger untouched.
- Frontend untouched.
- No Git destructive operations used.
- No wp-config/core changes.
- No unrelated wp_options/DB writes.
- No real broker/customer data used.
- Backup files created and verified; no restore performed.