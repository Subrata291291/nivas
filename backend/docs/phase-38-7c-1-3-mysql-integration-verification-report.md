# Phase 38.7C.1.3 — MySQL 5.7.24 Disposable Integration Verification Report

**Status:** PASS (disposable-DB verification complete)  
**Date/time:** 2026-12-23 (local)  
**Scope:** Verification-only rerun. No production PHP changes. No live migration execution.

## 0. Rerun context (distinguished from previous attempt)

- **Previous attempt (same day, earlier):** STOPPED at preflight — MAMP MySQL unreachable (`connection refused`). No disposable DB created, no migrations run. See prior section history in this report's git record if needed.
- **This rerun:** Owner authorization explicitly granted. MAMP MySQL was running; preflight passed; disposable DB verification completed and cleaned up.

## 1. Preflight

| Check | Result |
|---|---|
| PHP CLI | `C:\MAMP\bin\php\php8.2.14\php.exe` (PHP 8.2.14 ZTS) |
| MySQL connectivity (wp-config host via TCP 127.0.0.1:3306) | OK |
| `SELECT VERSION()` | `5.7.24` |
| MySQL process | MAMP `mysqld.exe` running, listening 3306 |
| `localhost:3306` | Reachable |
| `127.0.0.1:3306` | Reachable |
| `::1:3306` | Unavailable (not used) |
| WordPress bootstrap | `require wp-load.php` OK (`C:\MAMP\htdocs\nivas\wp-load.php`) |
| Active WP DB (`DB_NAME`) | `nivas` |
| Marketplace DB config (`NIVAS_DB_*`) | resolves to `nivas_marketplace` (host localhost; credentials defined, not printed) |
| WP DB connection | OK (read-only check) |
| Marketplace DB connection (existing Connection) | OK (read-only check; active DB `nivas_marketplace`) |
| Disposable DB name unique / not exists before create | Yes |
| Disposable DB name not `nivas` / `nivas_marketplace` | Yes |

## 2. Disposable database

- **Name:** `nivas_tmp_phase38c13_20261223_061927_1756f8`
- **Created:** yes (explicitly created after preflight)
- **Identity verification:** `SELECT DATABASE()` returned exact disposable name before migration chain, after chain, and before cleanup.
- **Isolation:** migrations executed using a new `DedicatedWpdb` instance pointed only at the disposable DB (not `Connection::get()` singleton, not `Migrations::run()`). No fallback to `nivas` or `nivas_marketplace`.

## 3. Migration execution (disposable DB only)

Used existing migration classes directly (`Migration_0_1_0..0_4_0::apply($db)`) + existing `SchemaInspector`/`Migrations` verification helpers. `Migrations::run()` was intentionally not used because it writes WP options/history to the live WordPress DB (`nivas`); using it would violate the "no DDL/DML against live DB" constraint.

| Migration | apply() | stage | schema spec verify | verify_expected_for_versions (in-memory history) | missing/unexpected tables after | missing indexes after |
|---|---|---|---|---|---|---|
| 0.1.0 | ok | ddl_complete | ok | ok | missing=[listing, listing_revision, broker_email_verification, listing_renewal_idempotency] (expected at this point) | expected missing for not-yet-applied tables |
| 0.2.0 | ok | ddl_complete | ok | ok | missing=[broker_email_verification, listing_renewal_idempotency] | expected missing for not-yet-applied tables |
| 0.3.0 | ok | ddl_complete | ok | ok | missing=[listing_renewal_idempotency] | expected missing for not-yet-applied table |
| 0.4.0 | ok | ddl_complete | ok | ok | [] | [] |

**In-memory migration history (cumulative):** `["0.1.0","0.2.0","0.3.0","0.4.0"]`  
**All applied:** yes

## 4. Schema / index / FK verification

Cumulative `SchemaInspector::verify_against_spec(Migration_0_4_0::expected_schema(), $db)` on disposable DB:

- `ok`: yes
- `checked_tables`: 6
- `missing_tables`: []
- `unexpected_tables`: []
- `mismatches`: []

Tables verified (cumulative): `nivas_broker_profile`, `nivas_broker_profile_change_request`, `nivas_listing`, `nivas_listing_revision`, `nivas_broker_email_verification`, `nivas_listing_renewal_idempotency`.

Migration 0.4.0 table (`nivas_listing_renewal_idempotency`) verified by cumulative spec including:
- all expected columns/types/nullability/defaults/enum (`status` enum `in_progress`,`succeeded`, default `in_progress`)
- `response_json` JSON nullable
- `idempotency_key_hash` / `request_fingerprint` CHAR(64)
- DATETIME(6) timestamps
- PRIMARY `id`
- UNIQUE `uq_listing_renewal_idem` (`broker_user_id`, `listing_id`, `operation`, `idempotency_key_hash`)
- INDEX `idx_listing_renewal_idem_listing` (`listing_id`, `created_at`)
- INDEX `idx_listing_renewal_idem_status_completed` (`status`, `completed_at`)
- FK `fk_lr_idem_listing_id` -> `nivas_listing(id)` ON DELETE RESTRICT ON UPDATE CASCADE
- no broker_user_id FK (only listing FK present)

## 5. Recovery / idempotency checks (disposable DB only)

| Check | Result |
|---|---|
| Reapply 0.1.0 | ok (stage `ddl_complete`, idempotent) |
| Reapply 0.2.0 | ok (stage `ddl_complete`, idempotent) |
| Reapply 0.3.0 | ok (stage `ddl_complete`, idempotent) |
| Reapply 0.4.0 | ok (stage `already_applied`) |
| Schema after reapplies | missing=[], unexpected=[], missing_indexes=[] |
| Unexpected object detection | created `nivas_unexpected_test` in disposable DB -> `unexpected_tables` reported, `detect_partial_failure` = yes |
| After dropping unexpected object (disposable DB only) | unexpected=[] (clean) |
| `detect_partial_failure` (clean cumulative state) | no |
| `verify_expected_for_versions(['0.1.0','0.2.0','0.3.0','0.4.0'])` | ok |
| Pending-equivalent (all expected tables/indexes present, no unexpected) | none |

## 6. Regression tests (MySQL up)

| Test | Result |
|---|---:|
| `tests/migration-0.1.0.php` | PASS (70 passed, 0 failed) |
| `tests/migration-0.2.0.php` | PASS (80 passed, 0 failed) |
| `tests/migration-0.3.0.php` | PASS (40 passed, 0 failed) |
| `tests/migration-0.4.0.php` | PASS (96 passed, 0 failed) |
| `tests/phase-38-7c-1-renewal-idempotency-contract.php` | PASS (42 passed, 0 failed) |
| `tests/phase-38-7a-broker-listing-withdraw-resubmit-routes.php` | PASS (66 passed, 0 failed) |
| `tests/phase-38-6-admin-listing-review-routes.php` | PASS (43 passed, 0 failed) |
| `tests/phase-38-5-broker-listing-revision-routes.php` | PASS (28 passed, 0 failed) |
| `tests/phase-38-4-broker-listing-routes.php` | PASS (40 passed, 0 failed) |
| `tests/phase-38-3-listing-foundation.php` | PASS (75 passed, 0 failed) |

**Total:** 580 passed, 0 failed, 0 skipped.

## 7. Disposable DB cleanup

- Target confirmed before drop: `nivas_tmp_phase38c13_20261223_061927_1756f8`
- Exists before drop: yes
- Dropped: yes (only this DB)
- Exists after drop: **no**

## 8. Safety confirmations

- No migrations executed against `nivas`.
- No migrations executed against `nivas_marketplace`.
- No DDL/DML against either live database.
- No `Migrations::run()` call (avoided live WP option/history DML); existing migration classes + existing schema verification architecture used against disposable DB only.
- No production PHP / migration code / registry / test implementation modified.
- No wp-config / WP core / frontend changes.
- No renewal endpoint enabled; no cleanup command/cron implemented.
- No secrets exposed.
- No Hostinger/production access.
- No Git actions. Existing dirty/untracked worktree preserved.

## 9. Limitations / notes

- `Migrations::run(false)` was not invoked because it reads/writes live WP options and uses live marketplace connection singleton; equivalent isolation-safe checks were performed (`schema_state`, `verify_expected_for_versions`, `detect_partial_failure`, cumulative spec verification, reapply idempotency).
- Migration history was verified as in-memory cumulative sequence for the disposable run; live WP migration history/options were not touched.
- MySQL 5.7.24 confirmed; `::1` unavailable (IPv4/localhost used).

## Final status

PHASE 38.7C.1.3 — DISPOSABLE MYSQL INTEGRATION VERIFICATION
LIVE MIGRATION 0.4.0 — NOT EXECUTED
LIVE DATABASE CHANGES — NONE
RENEWAL ENDPOINT — NOT ENABLED