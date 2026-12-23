# Phase 38.7C.1 — Migration 0.4.0 Code Implementation Report

**Status:** PHASE 38.7C.1 — CODE IMPLEMENTATION ONLY  
**Date:** 2026-12-22 (local)  
**Scope:** Code-only Migration 0.4.0 implementation (PHP + automated tests). No live DDL/DML. No migration execution. No renewal endpoint.

## 1. Objective / constraints honored

- Implemented Migration 0.4.0 code and automated tests for durable listing-renewal idempotency storage.
- Followed approved design: `backend/docs/phase-38-7c-0-migration-0-4-0-design-review-owner-approval.md`.
- Preserved approved 38.7.1 business rules (no rule changes).
- No renewal endpoint/service workflow integration, no route registration, no cleanup command/cron, no frontend/WP core/wp-config changes.
- No live DDL/DML executed against `nivas` or `nivas_marketplace`. No migration history updated.
- No Git commit/push/reset/clean/stash/checkout. Existing dirty/untracked worktree preserved.

## 2. Planned files (inspected before editing)

- Inspected: `includes/Database/Migrations.php`, `Migration_0_3_0.php`, `Repository.php`, `DedicatedWpdb.php`, `SchemaInspector.php`, migration test/fixture patterns.
- Created: `includes/Database/Migration_0_4_0.php`, `tests/fixtures/expected-schema-0.4.0.php`, `tests/migration-0.4.0.php`, `includes/Utils/RenewalIdempotency.php`, `includes/Repositories/ListingRenewalIdempotencyRepository.php`, `tests/phase-38-7c-1-renewal-idempotency-contract.php`, this report.
- Modified (in-scope): `includes/Database/Migrations.php` (register 0.4.0; no 0.1.0-0.3.0 class changes).

## 3. Implemented code

### Migration
- `includes/Database/Migration_0_4_0.php` (new): Migration 0.4.0 class.
  - Table: `nivas_listing_renewal_idempotency`.
  - Columns: `id` BIGINT UNSIGNED AI PK; `broker_user_id` BIGINT UNSIGNED NOT NULL; `listing_id` BIGINT UNSIGNED NOT NULL; `operation` VARCHAR(32) NOT NULL; `idempotency_key_hash` CHAR(64) ascii/ascii_bin NOT NULL; `request_fingerprint` CHAR(64) ascii/ascii_bin NOT NULL; `status` ENUM('in_progress','succeeded') NOT NULL DEFAULT 'in_progress'; `response_http_status` SMALLINT UNSIGNED NULL; `response_code` VARCHAR(64) NULL; `response_json` JSON NULL; `created_at` DATETIME(6) NOT NULL; `updated_at` DATETIME(6) NOT NULL; `completed_at` DATETIME(6) NULL.
  - Unique: `uq_listing_renewal_idem (broker_user_id, listing_id, operation, idempotency_key_hash)`.
  - Indexes: `idx_listing_renewal_idem_listing (listing_id, created_at)`, `idx_listing_renewal_idem_status_completed (status, completed_at)`.
  - FK: `fk_lr_idem_listing_id` -> `nivas_listing(id)` ON DELETE RESTRICT ON UPDATE CASCADE.
  - Broker FK: **OMIT** (owner decision). No broker FK added.
  - Safety: safe table name check; preflight existing-table mismatch detection (fails with manual recovery message); CREATE TABLE IF NOT EXISTS only when missing; post-create schema verification; no auto-drop/repair of incompatible schema.

### Registry
- `includes/Database/Migrations.php` (modified, pre-existing dirty file): registered 0.4.0 in registry/expected_tables/expected_indexes/tables_for_version/indexes_for_version/verify_migration_spec. No 0.1.0-0.3.0 migration class logic changed.

### Reusable code-only utilities (not wired to live renewal service/endpoint)
- `includes/Utils/RenewalIdempotency.php` (new): Idempotency-Key validation (header-only raw value, 16-128 chars, `[A-Za-z0-9._:-]`, no surrounding whitespace), SHA-256 key hash, canonical SHA-256 fingerprint over `operation, broker_user_id, listing_id` (server-derived IDs), deterministic JSON encoding, success response normalization/storage body helper.
- `includes/Repositories/ListingRenewalIdempotencyRepository.php` (new): scope lookup (`FOR UPDATE` + plain), insert in-progress claim, mark succeeded (guarded by in_progress), duplicate-key errno 1062 detection via mysqli errno / explicit numeric errno (no message parsing), outcome classification for replay/conflict/in_progress/anomaly, 1062-after-rollback reread outcome helper. Not integrated into ListingService or any REST route.

## 4. Tests

### New tests
- `tests/fixtures/expected-schema-0.4.0.php` (new): cumulative expected schema fixture (0.1.0-0.3.0 + 0.4.0 table/indexes/FK).
- `tests/migration-0.4.0.php` (new): migration shape/SQL, registry/index/version wiring, fixture load, synthetic preflight mismatch/conflict detection, disposable MySQL 5.7.24 temp-DB DDL/idempotency/schema/FK/unique-1062 checks.
- `tests/phase-38-7c-1-renewal-idempotency-contract.php` (new): key validation/length/charset/whitespace/hash, deterministic fingerprint, response JSON storage shape/determinism, 1062 errno detection (no message parsing), outcome mapping (replay/conflict/in-progress/anomaly), repository SQL shape (FOR UPDATE, no raw key in SQL).

### Syntax checks (passed)
- `php -l` passed for: `Migration_0_4_0.php`, `Migrations.php`, `RenewalIdempotency.php`, `ListingRenewalIdempotencyRepository.php`, `tests/migration-0.4.0.php`, `tests/phase-38-7c-1-renewal-idempotency-contract.php`, `tests/fixtures/expected-schema-0.4.0.php`.

### Test runs (safe/local)

| Test | Result |
|---|---:|
| `tests/phase-38-7c-1-renewal-idempotency-contract.php` | PASS (42 assertions, 0 failed) |
| `tests/migration-0.4.0.php` | PASS (90 assertions, 0 failed; includes disposable temp DB `nivas_tmp_phase38c1_*` on MySQL 5.7.24, created/dropped, identity-guarded) |
| `tests/migration-0.3.0.php` | PASS (40 assertions, 0 failed) |
| `tests/migration-0.2.0.php` | 76 passed, 3 failed (expected harness coupling to pre-0.4.0 registry order/latest-version; test not modified in this phase; failures: registry order expects 0.3.0 latest, case 5 expects latest 0.3.0/history through 0.3.0) |
| `tests/migration-0.1.0.php` | PASS (70 assertions, 0 failed) |
| `tests/phase-38-7a-broker-listing-withdraw-resubmit-routes.php` | PASS (66 passed, 0 failed) |
| `tests/phase-38-6-admin-listing-review-routes.php` | PASS (43 passed, 0 failed) |
| `tests/phase-38-5-broker-listing-revision-routes.php` | PASS (28 passed, 0 failed) |
| `tests/phase-38-4-broker-listing-routes.php` | PASS (40 passed, 0 failed) |
| `tests/phase-38-3-listing-foundation.php` | PASS (75 passed, 0 failed) |

**Totals (new tests):** 132 passed, 0 failed.  
**Regressions run:** 438 passed, 3 failed (all 3 are migration-0.2.0 test harness expectations due to legitimate 0.4.0 registry addition; no 0.2.0 migration class changed).

### Tests not run / limits
- No live migration execution. No DDL/DML against `nivas` or `nivas_marketplace`.
- No real runtime REST endpoint tests (renewal endpoint not implemented/enabled by design).
- No true concurrent HTTP race test (no endpoint; repo/contract tests cover 1062/conflict/replay mapping only).
- No cleanup job tests (cleanup not implemented).

## 5. Security / contract confirmations

- Idempotency key: header-only contract encoded in utility; raw key never persisted by repo SQL; SHA-256 hash stored/used.
- Fingerprint: SHA-256 over canonical JSON `operation, broker_user_id, listing_id`; broker/listing IDs are server-derived inputs to helper.
- 1062 handling: errno-based detection (`mysqli_errno` / explicit numeric errno), no arbitrary message parsing.
- Replay: stored original success response JSON + status/code; outcome helper returns stored payload without rebuilding from current listing state.
- Failed attempts: contract structured for tx rollback (claim insert happens in tx; no success persistence outside success path). No endpoint workflow wired.

## 6. Explicitly not done (by design)

- No `POST /broker/listings/{id}/renew` route/controller/registration.
- No ListingService renewal idempotency integration.
- No WP-CLI cleanup command, cron, scheduling, or retention deletion.
- No frontend changes.
- No migration 0.4.0 execution / no live DB schema changes / no migration history change.
- No changes to Migration 0.1.0/0.2.0/0.3.0 classes.

## 7. Files changed/created in this phase

### Created
- `backend/wordpress/wp-content/plugins/nivas-marketplace/includes/Database/Migration_0_4_0.php`
- `backend/wordpress/wp-content/plugins/nivas-marketplace/includes/Utils/RenewalIdempotency.php`
- `backend/wordpress/wp-content/plugins/nivas-marketplace/includes/Repositories/ListingRenewalIdempotencyRepository.php`
- `backend/wordpress/wp-content/plugins/nivas-marketplace/tests/fixtures/expected-schema-0.4.0.php`
- `backend/wordpress/wp-content/plugins/nivas-marketplace/tests/migration-0.4.0.php`
- `backend/wordpress/wp-content/plugins/nivas-marketplace/tests/phase-38-7c-1-renewal-idempotency-contract.php`
- `backend/docs/phase-38-7c-1-migration-0-4-0-code-implementation-report.md`

### Modified (in-scope)
- `backend/wordpress/wp-content/plugins/nivas-marketplace/includes/Database/Migrations.php` (registered 0.4.0; pre-existing dirty file preserved/extended in-scope)

### Not modified
- No Migration 0.1.0/0.2.0/0.3.0 class changes.
- No REST controllers/routes, no ListingService wiring, no frontend, no WP core, no wp-config.

## 8. Remaining work (requires separate explicit owner authorization)

- Owner review of this code-only implementation.
- Separate explicit authorization for any live Migration 0.4.0 execution (DDL) on local marketplace DB.
- After migration applied+verified: wire idempotent renewal service/controller/route (per approved rules), tests, and runtime smoke (separate authorization/phase).
- Future cleanup command/cron (architecture approved, not implemented).

## 9. Final status

PHASE 38.7C.1 — CODE IMPLEMENTATION ONLY
MIGRATION 0.4.0 — NOT EXECUTED
RENEWAL ENDPOINT — NOT ENABLED
LIVE DATABASE CHANGES — NONE