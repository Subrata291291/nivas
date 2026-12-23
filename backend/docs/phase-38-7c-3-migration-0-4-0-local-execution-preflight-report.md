# Phase 38.7C.3 — Migration 0.4.0 Local Execution Preflight & Owner-Approval Report

**Status:** READ-ONLY PREFLIGHT ONLY. **Migration 0.4.0 NOT executed.**  
**Date:** 2026-12-23 (local)  
**Project root:** `C:\Users\ASUS\Desktop\nivas`  
**WP root:** `C:\MAMP\htdocs\nivas`  
**PHP CLI:** `C:\MAMP\bin\php\php8.2.14\php.exe`

## 1. Environment and database identities

| Check | Result | Evidence (read-only) |
|---|---|---|
| MySQL version | **PASS** | `SELECT VERSION()` = `5.7.24` |
| WordPress DB identity | **PASS** | `wp-config.php` `DB_NAME='nivas'`; live DB queried: `nivas` |
| Marketplace DB identity | **PASS** | `wp-config.php` `NIVAS_DB_NAME='nivas_marketplace'`; live DB queried: `nivas_marketplace` |
| Marketplace migration version option | **PASS** | `nivas_marketplace_db_version = 0.3.0` |
| Marketplace migration history option | **PASS** | `nivas_marketplace_migrations = a:3:{i:0;s:5:"0.1.0";i:1;s:5:"0.2.0";i:2;s:5:"0.3.0";}` (exactly 0.1.0,0.2.0,0.3.0) |
| 0.4.0 idempotency table absent | **PASS** | `nivas_listing_renewal_idempotency` not present in `nivas_marketplace` |
| Migrations::run() apply mode invoked | **PASS (not invoked)** | No migration runner invoked; no DDL/DML executed |

## 2. Current migration history / live schema audit (read-only)

### Live marketplace tables (information_schema)
Only expected 0.1.0–0.3.0 tables present (5): `nivas_broker_email_verification`, `nivas_broker_profile`, `nivas_broker_profile_change_request`, `nivas_listing`, `nivas_listing_revision`. All `InnoDB`, `utf8mb4_unicode_520_ci`.  
Unexpected `nivas_*` tables: **NONE**. Missing expected 0.1.0–0.3.0 tables: **NONE**.

### Row counts (baseline, read-only)
- `nivas_broker_email_verification`: 0
- `nivas_broker_profile`: 0
- `nivas_broker_profile_change_request`: 0
- `nivas_listing`: 0
- `nivas_listing_revision`: 0

### Index/FK spot-check (information_schema)
- `nivas_broker_profile`: PK `broker_user_id`; unique `uq_broker_phone`, `uq_broker_email`; indexes `idx_broker_status(account_status,verification_status)`, `idx_broker_email_sync(wp_email_sync_status)`.
- `nivas_broker_email_verification`: PK `id`; unique `uq_email_verification_token_hash`; indexes `idx_email_verification_broker_created`, `idx_email_verification_expires`; FK `fk_nbev_broker_user_id -> nivas_broker_profile.broker_user_id` ON DELETE CASCADE ON UPDATE CASCADE.
- `nivas_broker_profile_change_request`: PK `id`; unique `uq_profile_change_one_pending(pending_key)`; indexes `idx_profile_change_broker_status`, `idx_profile_change_status_submitted`; FK `fk_nbpcr_broker_user_id -> nivas_broker_profile.broker_user_id` ON DELETE CASCADE ON UPDATE CASCADE.
- `nivas_listing`: PK `id`; indexes `idx_listing_broker`, `idx_listing_public`, `idx_listing_city_area`, `idx_listing_property_type`, `idx_listing_published_at`; FK `fk_nl_broker_user_id -> nivas_broker_profile.broker_user_id` ON DELETE RESTRICT ON UPDATE CASCADE.
- `nivas_listing_revision`: PK `id`; unique `uq_listing_one_pending(pending_key)`; indexes `idx_revision_listing`, `idx_revision_status_submitted`; FK `fk_nlr_listing_id -> nivas_listing.id` ON DELETE RESTRICT ON UPDATE CASCADE.

### Cumulative schema verification (read-only)
`SchemaInspector::verify_against_spec(Migration_0_3_0::expected_schema())` against live `nivas_marketplace`: **CONNECTED=yes, OK=yes, MISSING_TABLES=none, UNEXPECTED_TABLES=none, MISMATCHES=0**.

## 3. Migration 0.4.0 code audit results

Inspected: `Migration_0_4_0.php`, `Migrations.php`, `SchemaInspector.php`, expected schema fixture `tests/fixtures/expected-schema-0.4.0.php` (referenced by migration), 38.7C.0/38.7C.1/38.7C.1.1/38.7C.1.2/38.7C.1.3 reports.

| Check | Result | Notes |
|---|---|---|
| Target table name | **PASS** | `nivas_listing_renewal_idempotency` |
| Columns/data types match approved design | **PASS** | `id` BIGINT UNSIGNED AI PK; `broker_user_id` BIGINT UNSIGNED NOT NULL; `listing_id` BIGINT UNSIGNED NOT NULL; `operation` VARCHAR(32) NOT NULL; `idempotency_key_hash` CHAR(64) ascii_bin NOT NULL; `request_fingerprint` CHAR(64) ascii_bin NOT NULL; `status` ENUM('in_progress','succeeded') NOT NULL DEFAULT 'in_progress'; `response_http_status` SMALLINT UNSIGNED NULL; `response_code` VARCHAR(64) NULL; `response_json` JSON NULL; `created_at`/`updated_at` DATETIME(6) NOT NULL; `completed_at` DATETIME(6) NULL |
| MySQL 5.7.24 compatibility | **PASS** | InnoDB, DATETIME(6), JSON, composite unique index, FK supported; no 8.0-only features |
| InnoDB + charset/collation | **PASS** | `ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_520_ci` |
| JSON `response_json` | **PASS** | JSON NULL |
| DATETIME(6) timestamps | **PASS** | `created_at`, `updated_at`, `completed_at` |
| Unique idempotency index | **PASS** | `uq_listing_renewal_idem (broker_user_id, listing_id, operation, idempotency_key_hash)` |
| Listing FK | **PASS** | `fk_lr_idem_listing_id` FK (`listing_id`) REFERENCES `nivas_listing`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE |
| No unapproved broker FK | **PASS** | No broker FK present (owner decision: omit) |
| Required secondary indexes | **PASS** | `idx_listing_renewal_idem_listing (listing_id, created_at)`, `idx_listing_renewal_idem_status_completed (status, completed_at)` |
| Cumulative schema verification | **PASS** | `apply()` verifies against cumulative expected schema (0.1.0–0.4.0) on already-applied and post-create paths (38.7C.1.2 fix) |
| Reapplication/idempotent behavior | **PASS** | If table exists and full cumulative spec verifies => returns `already_applied` ok; if exists but mismatch => fail closed |
| History recorded only after successful post-verification | **PASS** | `Migrations::run()` updates version/history only after migration returns ok and post-state verification passes |
| Unexpected schema drift fails closed | **PASS** | Preflight mismatch/post-create verification failure returns error; `SchemaInspector::verify_against_spec` fails on missing/unexpected/mismatched objects |
| Recovery behavior | **PASS (limited/known)** | Runner detects partial/inconsistent states and blocks unsafe retry; no 0.4.0-specific recovery plan exists in `recovery_plan()` (0.1.0-0.3.0 covered). Manual inspection/recovery required for unexpected 0.4.0 partial state. |

## 4. Backup inventory and integrity status

Directory inspected (read-only): `C:\Users\ASUS\Desktop\nivas-backups\`

| File | Size (bytes) | Modified | Readable/non-empty (header check) |
|---|---:|---|---|
| `nivas_marketplace-20261222-192056.sql` | 9,479 | 2026-12-22 19:20:57 | Yes |
| `nivas-20261222-192056.sql` | 1,037,574 | 2026-12-22 19:20:57 | Yes |
| `nivas_marketplace-20261222-124150.sql` | 5,419 | 2026-12-22 18:11:50 | Yes |
| `nivas-20261222-124150.sql` | 1,039,133 | 2026-12-22 18:11:50 | Yes |
| `nivas_marketplace-20261222-123254.sql` | 5,419 | 2026-12-22 18:02:54 | Yes |
| `nivas-20261222-123254.sql` | 1,039,133 | 2026-12-22 18:02:54 | Yes |
| `nivas_marketplace-20261222-114537.sql` | 3,405 | 2026-12-22 17:15:38 | Yes |
| `nivas-20261222-114537.sql` | 1,039,115 | 2026-12-22 17:15:38 | Yes |
| `nivas_marketplace-20261222-162943.sql` | 1,494 | 2026-12-22 16:29:45 | Yes |
| `nivas-20261222-162943.sql` | 1,039,115 | 2026-12-22 16:29:45 | Yes |

**Backup readiness conclusion:** **CONDITIONAL / NOT FULLY VERIFIED.**
- Both DBs have multiple same-timestamp backup pairs (latest pair: 20261222-192056, both present, readable, non-empty).
- Files are readable and non-empty by read-only inspection.
- **Not proven fresh for execution now** (latest is 2026-12-22; execution would be on a later date). Fresh same-window backups for both DBs must be confirmed immediately before any authorized execution.
- **Integrity not fully established** (no restore test performed; read-only header/size check only). No backup overwritten/deleted/created.

## 5. Recovery and failure analysis

MySQL 5.7 DDL causes implicit commits; CREATE TABLE cannot be rolled back transactionally.

| Scenario | Safe handling (plan only; no action taken) |
|---|---|
| Fails before creating table | No table created; migration history/version should remain 0.3.0. Inspect error/logs and schema; do not retry blindly without understanding failure. |
| Table created but post-verification fails | `Migration_0_4_0::apply()`/runner returns error; version/history not advanced. Table may exist partially/mismatched. Inspect actual schema against expected 0.4.0 cumulative spec; do **not** blindly drop table. Manual reconciliation required. |
| Migration partially completes | Treat as partial/inconsistent schema. Block retries until inspected. Because 0.4.0 has no dedicated `recovery_plan()` entry, automatic recovery is not available; manual DB-admin recovery/restore from verified backup may be required. |
| Table exists but history remains 0.3.0 | If schema exactly matches cumulative 0.4.0 spec, `apply()` returns `already_applied` and runner can advance history only after successful verification (explicit run). If schema mismatches, runner fails closed; do not force history. |
| History is 0.4.0 but schema verification fails | Inconsistent/dangerous state. Block further migration execution; inspect schema vs expected spec; restore/reconcile manually. Do not drop table blindly. |
| Duplicate/unexpected schema objects exist | Fail closed. Inspect unexpected objects; do not auto-delete. Determine whether object is stray or conflicting before any manual action. |

**Never recommended:** blindly dropping `nivas_listing_renewal_idempotency`, forcing version/history options, or running repair DDL without schema inspection.

## 6. Renewal endpoint safety assessment

- Route is registered in code (`RestRegistrar` registers `BrokerListingController`; controller registers `POST /broker/listings/{id}/renew`).
- Service/repo workflow expects `nivas_listing_renewal_idempotency` table (Migration 0.4.0 contract).
- Live marketplace migration is 0.3.0 and live DB does **not** have `nivas_listing_renewal_idempotency`.

**Assessment:** **NOT SAFE TO INVOKE ON LIVE MARKETPLACE DB.**  
Reasoning (code-based, no live invocation): renewal path will attempt idempotency table reads/inserts; missing table will cause DB error. Service catches throwable and returns controlled 500 (`nivas_listing_renew_failed`) after rollback, but request cannot succeed and would produce avoidable errors/noise. Also rate-limit check/hit uses WP transients (WP DB side effect) before full success. Endpoint must remain effectively unavailable for real use until 0.4.0 is applied and verified on live marketplace DB.

## 7. Proposed execution sequence (separate owner-authorized phase only)

**Preflight (before execution):**
1. Confirm DB identities (`nivas`, `nivas_marketplace`) and MySQL 5.7.24.
2. Confirm fresh backups of **both** `nivas` and `nivas_marketplace` from same maintenance window.
3. Verify backup readability/non-empty and record filenames/sizes/timestamps (and integrity evidence available).
4. Capture pre-migration schema/index/FK snapshot and migration version/history (`0.3.0` / 0.1.0-0.3.0 expected).
5. Confirm no unexpected schema drift and no `nivas_listing_renewal_idempotency` exists.

**Execution (only after separate explicit owner authorization):**
6. Apply Migration 0.4.0 only via approved explicit runner path.
7. Verify table/columns/indexes/FK/engine/collation match 0.4.0 spec.
8. Verify cumulative schema (0.1.0–0.4.0) passes.
9. Verify migration history/version advances to 0.4.0 only after successful post-verification.
10. Re-run migration in non-apply/verification mode (or safe idempotent check) to confirm no drift.
11. Verify existing row counts/unrelated schema unchanged.

**Post-migration (separate, after successful verification):**
12. Run renewal endpoint smoke only on disposable/isolated data or carefully controlled local test path; do not modify real broker/listing data.

## 8. PASS / FAIL / BLOCKED findings

| ID | Finding | Status |
|---|---|---|
| P1 | MySQL 5.7.24 confirmed | PASS |
| P2 | WP DB is `nivas`, marketplace DB is `nivas_marketplace` | PASS |
| P3 | Live marketplace migration version is 0.3.0; history exactly 0.1.0-0.3.0 | PASS |
| P4 | `nivas_listing_renewal_idempotency` does not exist on live marketplace DB | PASS |
| P5 | Cumulative 0.3.0 schema verification OK (no missing/unexpected/mismatches) | PASS |
| P6 | No unexpected `nivas_*` tables / no detected drift | PASS |
| P7 | Migration 0.4.0 code matches approved design (table/cols/indexes/FK/JSON/DATETIME6/cumulative verify) | PASS |
| P8 | Migrations runner records history only after successful post-verification | PASS |
| P9 | Backup files for both DBs exist, same-timestamp pairs exist, readable/non-empty | PASS (inventory/readability only) |
| B1 | Backup freshness for execution not confirmed (latest pair 2026-12-22) | BLOCKED (for execution) |
| B2 | Backup integrity not fully proven (no restore validation) | BLOCKED (for full integrity signoff) |
| B3 | Migration 0.4.0 has no dedicated automatic recovery_plan branch (0.1.0-0.3.0 do) | BLOCKED/RISK for unattended recovery |
| B4 | Live renewal endpoint not safe to invoke before 0.4.0 applied (missing idempotency table) | BLOCKED (for live endpoint use) |
| R1 | MySQL 5.7 implicit DDL commit means partial create cannot be transactionally rolled back | RISK (known/managed by preflight+backup+manual recovery) |

**Counts:** PASS=9, FAIL=0, BLOCKED=4 (plus 1 noted risk).

## 9. Explicit owner decisions still required

1. **Authorize a separate migration-execution phase** for Migration 0.4.0 on local `nivas_marketplace` (explicit go/no-go). This preflight does not grant execution.
2. **Confirm fresh backups** of both `nivas` and `nivas_marketplace` immediately before execution (same maintenance window) and accept backup-integrity evidence level.
3. **Accept recovery posture** for 0.4.0 partial failure (manual inspection/recovery/restore; no dedicated 0.4.0 auto-recovery path in runner).
4. **Authorize post-migration endpoint smoke scope** (disposable/isolated only; no real broker/listing data mutation) after successful migration verification.

## 10. Safety confirmations

- Migration 0.4.0 was **NOT** executed.
- No other migration was executed.
- No DDL/DML was executed.
- No backup creation/restore/deletion/overwrite was performed.
- No renewal API requests were executed.
- No rate-limit transient-writing operations were executed.
- No PHP implementation/migration registry/schema/DB records/wp-config/core/frontend unrelated reports were modified.
- No Hostinger access. No git destructive operations.
