# Phase 38.7C.4.1 — Migration 0.4.0 Local Execution Report

**Status:** COMPLETED (local execution authorized and performed). **Migration 0.4.0 executed on local `nivas_marketplace` only.**  
**Date:** 2026-12-23 (local)  
**Project root:** `C:\Users\ASUS\Desktop\nivas`  
**WP root:** `C:\MAMP\htdocs\nivas`  
**PHP CLI:** `C:\MAMP\bin\php\php8.2.14\php.exe`

## 1. Explicit owner authorization scope

Owner explicitly authorized (this phase only):
- Execute Migration 0.4.0 on local `nivas_marketplace`.
- Allow ONLY the established migration runner's required WordPress option writes in `nivas` for `nivas_marketplace_db_version` and `nivas_marketplace_migrations`.
- All other `nivas` DB schema/data/options/records must remain unchanged.
- Migration history may advance to 0.4.0 only after successful post-migration schema verification.
- No other migration, no restore/backup overwrite, no renewal endpoint invocation, no Hostinger/production.

## 2. Backup checksum gate (pre-execution)

| File | Exists | SHA-256 | Expected | Result |
|---|---|---|---|---|
| `nivas-20261223-124831.sql` | Yes | `a78572ea655e89649ce583192ca69896f7e160fecabb27c27bd201029a98a246` | same | PASS |
| `nivas_marketplace-20261223-124831.sql` | Yes | `ee778a5e77360a0e537d47a89c76f955e00b3cc4853d84d8b4976554ba6b50d3` | same | PASS |

No backups overwritten/recreated/deleted.

## 3. Database identity / preflight gates

| Check | Result |
|---|---|
| MySQL version | PASS (`5.7.24`) |
| WordPress DB identity | PASS (`nivas`) |
| Marketplace DB identity | PASS (`nivas_marketplace`) |
| Migration version (pre) | PASS (`0.3.0`) |
| Migration history (pre) | PASS (`0.1.0,0.2.0,0.3.0` exact) |
| Target table `nivas_listing_renewal_idempotency` absent (pre) | PASS |
| Existing cumulative 0.3.0 schema verification | PASS (prior read-only preflight: SchemaInspector verify_against_spec for 0.3.0 OK; no missing/unexpected/mismatches) |
| No unexpected marketplace tables / drift detected | PASS (only 5 expected 0.1.0-0.3.0 tables) |

## 4. Authorized WordPress option-write boundary (code inspection)

Inspected `Migrations.php` (established runner): only WP option constants/functions used are `nivas_marketplace_db_version` (`VERSION_OPTION`) and `nivas_marketplace_migrations` (`HISTORY_OPTION`) via `get_option`/`add_option`/`update_option` at the runner's option-sync points. No `delete_option`, `set_transient`, `update_site_option`, or other option writes found. Marketplace DDL uses dedicated `Connection::get()` (`DedicatedWpdb` / marketplace connection), not global `$wpdb`.

**Conclusion:** runner's intended writes in `nivas` are limited to the two authorized option rows. No broader option/table/record write path identified.

## 5. Pre-migration state (captured)

### WordPress (`nivas`) option rows (authorized targets)
- `option_id=157` `nivas_marketplace_db_version` `autoload=off` `value_len=5` value=`0.3.0`
- `option_id=158` `nivas_marketplace_migrations` `autoload=off` `value_len=54` value=`a:3:{i:0;s:5:"0.1.0";i:1;s:5:"0.2.0";i:2;s:5:"0.3.0";}`
- `wp_options` total rows: `160`
- `wp_options` table: `InnoDB`, rows_est=`159`, collation=`utf8mb4_unicode_520_ci`

### Marketplace (`nivas_marketplace`) pre-state
Tables (5): `nivas_broker_email_verification`, `nivas_broker_profile`, `nivas_broker_profile_change_request`, `nivas_listing`, `nivas_listing_revision` (all InnoDB, `utf8mb4_unicode_520_ci`).

Row counts (pre): all `0` (`nivas_broker_email_verification=0`, `nivas_broker_profile=0`, `nivas_broker_profile_change_request=0`, `nivas_listing=0`, `nivas_listing_revision=0`).

Target table `nivas_listing_renewal_idempotency`: **absent**.

Indexes/FKs (pre): expected 0.1.0-0.3.0 indexes present (PK/unique/secondary as captured) and 4 expected FKs present (`fk_nbev_broker_user_id` CASCADE/CASCADE, `fk_nbpcr_broker_user_id` CASCADE/CASCADE, `fk_nl_broker_user_id` RESTRICT/CASCADE, `fk_nlr_listing_id` RESTRICT/CASCADE). No unexpected tables.

## 6. Execution

Method: established runner explicit apply mode via temporary local PHP script bootstrapping `wp-load.php` and calling `\Nivas\Marketplace\Database\Migrations::run(true)`. No manual DDL. No manual option/history edits.

Execution output (JSON):
```json
{
    "status": "ok",
    "current_version": "0.4.0",
    "applied": [
        "0.4.0"
    ],
    "migration_count": 4,
    "error": null
}
```

## 7. Post-migration schema verification (target table)

Target table: `nivas_listing_renewal_idempotency` (exists). Engine=`InnoDB`, collation=`utf8mb4_unicode_520_ci`.

| Column | Type | Null | Default | Extra/Key | Collation |
|---|---|---|---|---|---|
| `id` | bigint(20) unsigned | NO | NULL | auto_increment, PRI |  |
| `broker_user_id` | bigint(20) unsigned | NO | NULL | MUL |  |
| `listing_id` | bigint(20) unsigned | NO | NULL | MUL |  |
| `operation` | varchar(32) | NO | NULL |  | utf8mb4_unicode_520_ci |
| `idempotency_key_hash` | char(64) | NO | NULL |  | ascii_bin |
| `request_fingerprint` | char(64) | NO | NULL |  | ascii_bin |
| `status` | enum('in_progress','succeeded') | NO | in_progress | MUL | utf8mb4_unicode_520_ci |
| `response_http_status` | smallint(5) unsigned | YES | NULL |  |  |
| `response_code` | varchar(64) | YES | NULL |  | utf8mb4_unicode_520_ci |
| `response_json` | json | YES | NULL |  |  |
| `created_at` | datetime(6) | NO | NULL |  |  |
| `updated_at` | datetime(6) | NO | NULL |  |  |
| `completed_at` | datetime(6) | YES | NULL |  |  |

Indexes:
- PRIMARY (`id`) UNIQUE
- `uq_listing_renewal_idem` (`broker_user_id`,`listing_id`,`operation`,`idempotency_key_hash`) UNIQUE
- `idx_listing_renewal_idem_listing` (`listing_id`,`created_at`) NON_UNIQUE
- `idx_listing_renewal_idem_status_completed` (`status`,`completed_at`) NON_UNIQUE

Foreign key:
- `fk_lr_idem_listing_id` (`listing_id`) -> `nivas_listing`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE

No unapproved broker FK. No unexpected indexes/FKs on target table.

## 8. Cumulative schema verification (0.1.0–0.4.0)

`SchemaInspector::verify_against_spec(Migration_0_4_0::expected_schema())` against dedicated marketplace connection:
- `connected=true`
- `ok=true`
- `missing_tables=[]`
- `unexpected_tables=[]`
- `mismatches=[]`

## 9. Migration history verification

| Item | Before | After |
|---|---|---|
| `nivas_marketplace_db_version` | `0.3.0` | `0.4.0` |
| `nivas_marketplace_migrations` | `a:3:{i:0;s:5:"0.1.0";i:1;s:5:"0.2.0";i:2;s:5:"0.3.0";}` | `a:4:{i:0;s:5:"0.1.0";i:1;s:5:"0.2.0";i:2;s:5:"0.3.0";i:3;s:5:"0.4.0";}` |

History advanced to 0.4.0 only after successful runner apply+post-verification path (runner contract) and confirmed by post-state/cumulative verification.

## 10. Non-apply rerun

`Migrations::run(false)` result:
- `status=ok`
- `current_version=0.4.0`
- `applied=[]` (no pending migrations applied)
- `error=null`
- `migration_count=4`

Cumulative schema remained valid (ok=true, no mismatches). No DDL attempted/applied by rerun.

## 11. Marketplace row counts before/after

| Table | Before | After |
|---|---:|---:|
| `nivas_broker_email_verification` | 0 | 0 |
| `nivas_broker_profile` | 0 | 0 |
| `nivas_broker_profile_change_request` | 0 | 0 |
| `nivas_listing` | 0 | 0 |
| `nivas_listing_renewal_idempotency` | (did not exist) | 0 |
| `nivas_listing_revision` | 0 | 0 |

All pre-existing marketplace tables/data unchanged; only approved 0.4.0 table added.

## 12. WordPress (`nivas`) option/schema comparison

Authorized option rows (same IDs, same autoload, only expected values changed):
- `option_id=157 nivas_marketplace_db_version`: `0.3.0` -> `0.4.0` (authorized)
- `option_id=158 nivas_marketplace_migrations`: serialized 0.1.0-0.3.0 -> serialized 0.1.0-0.4.0 (authorized)

Other `nivas_marketplace_*` options present (not written by runner; no code path executed to modify them): `nivas_marketplace_activation_status` (option_id=155), `nivas_marketplace_activated_at` (option_id=192).

Evidence for no other `nivas` DB changes:
- `wp_options` total row count unchanged: `160` before and after.
- Only the 2 authorized option rows changed (same option_ids 157/158; expected new values).
- No other `nivas_marketplace_*` option names exist besides the 4 shown.
- `nivas` table count (information_schema): `12` after execution (no schema change observed; runner uses no DDL on `nivas`).
- Runner code inspection confirms only the two authorized option writes.

**Limitation:** a full before/after row-by-row hash of all `nivas` tables was not captured before execution; evidence above is based on option-row capture, row-count/table-count checks, and runner code-path inspection.

## 13. PASS / FAIL / BLOCKED counts

| ID | Check | Status |
|---|---|---|
| P1 | Backup checksums verified (both exact) | PASS |
| P2 | DB identities/version/history preflight verified | PASS |
| P3 | Target table absent before execution | PASS |
| P4 | Runner option-write boundary limited to 2 authorized options (code inspection) | PASS |
| P5 | Migration 0.4.0 executed via established runner (`Migrations::run(true)`) | PASS |
| P6 | Target table schema/engine/collation/JSON/DATETIME(6) verified | PASS |
| P7 | Target indexes verified (PK + unique + 2 secondary) | PASS |
| P8 | Target FK verified (listing_id RESTRICT/CASCADE; no broker FK) | PASS |
| P9 | Cumulative 0.1.0–0.4.0 schema verification OK | PASS |
| P10 | History/version advanced to 0.4.0 after successful verification path | PASS |
| P11 | Non-apply rerun: already applied/no pending apply/no DDL, schema still OK | PASS |
| P12 | Existing marketplace row counts unchanged | PASS |
| P13 | Only 2 authorized `nivas` option values changed; no other option row/count change evidence | PASS |
| P14 | No renewal endpoint invoked; no Hostinger/production; no unrelated migration | PASS |

**Counts:** PASS=14, FAIL=0, BLOCKED=0.

## 14. Explicit confirmations

- Migration 0.4.0 was executed **only on local `nivas_marketplace`**.
- Only the two authorized migration history/version options were written in `nivas`: `nivas_marketplace_db_version` and `nivas_marketplace_migrations`.
- No other `nivas` schema or data modification was intentionally performed; no other option/table/record changes were evidenced.
- No Hostinger or production access.
- No unrelated migration executed.
- Renewal endpoint was **not invoked**.
- No restore/backup overwrite/delete performed.
- No git destructive operations performed.
