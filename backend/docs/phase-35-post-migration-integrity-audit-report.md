# Phase 35 — Post-Migration Database Integrity Audit Report

**Status:** READ-ONLY AUDIT + ISOLATED TESTS COMPLETE. **No live DDL. No live business data modified.**  
**Date:** 2026-12-22 (local)  
**Environment:** Local MAMP / MySQL 5.7.24 / PHP 8.2.14  
**Scope:** Local `nivas_marketplace` read-only audit after Phase 34 Migration 0.2.0 execution.

## 1. Database identity (read-only)

| Check | Expected | Actual | Result |
|---|---|---|---|
| MySQL version | 5.7.24 | 5.7.24 | PASS |
| Dedicated marketplace DB | `nivas_marketplace` | `nivas_marketplace` | PASS |
| Global `$wpdb` DB | `nivas` | `nivas` | PASS |
| Dedicated session timezone | `+00:00` | `+00:00` | PASS |

No connection to Hostinger. No wp-config/WP core/frontend changes.

## 2. Migration version / history

| Check | Expected | Actual | Result |
|---|---|---|---|
| `nivas_marketplace_schema_version` | `0.2.0` | `"0.2.0"` | PASS |
| `nivas_marketplace_schema_history` | `["0.1.0","0.2.0"]` exactly | `["0.1.0","0.2.0"]` | PASS |
| Duplicate history entries | none | none | PASS |
| Registered migrations | 0.1.0, 0.2.0 | 2 registered | PASS |
| Applied count | 2 | 2 | PASS |
| `Migrations::status()` | 0.2.0 applied, 4 tables | current_version=0.2.0, applied_count=2, registered_count=2, tables_created=4 | PASS |
| `Migrations::run(false)` (non-executing) | `ok`, no DDL | `status=ok`, `current_version=0.2.0`, `applied=[]`, `migration_count=2`, `error=null` | PASS |

`Migrations::run(true)` was **not** called. No migration options modified.

## 3. Four-table SchemaInspector results

`SchemaInspector::verify_against_spec(Migration_0_2_0::expected_schema())` (cumulative 0.1.0+0.2.0):

| Field | Result |
|---|---|
| `ok` | `true` |
| `connected` | `true` |
| `checked_tables` | `4` |
| `missing_tables` | `[]` |
| `unexpected_tables` | `[]` |
| `mismatches` | `[]` |

`Migrations::schema_state()` (cumulative): missing tables none, unexpected tables none, missing indexes none.

## 4. Column verification

Live `information_schema.COLUMNS` audit (all 4 tables) matched expected schema (names/order/types/signedness/nullability/defaults/extra/generated expression).

### `nivas_broker_profile` (16 columns) — PASS
- PK: `broker_user_id` BIGINT UNSIGNED NOT NULL.
- Columns/types/null/defaults match 0.1.0 spec: phone/email/agency_name/office_address VARCHARs NOT NULL; verification_status ENUM default `pending`; account_status ENUM default `active`; verified/deactivated/reactivated/sync timestamps DATETIME(6) NULL as specified; verified_by_user_id BIGINT UNSIGNED NULL; wp_email_sync_status ENUM default `not_required`; wp_email_sync_attempts INT UNSIGNED NOT NULL default `0`; created_at/updated_at DATETIME(6) NOT NULL.

### `nivas_broker_profile_change_request` (13 columns) — PASS
- PK: `id` BIGINT UNSIGNED AUTO_INCREMENT.
- FK column `broker_user_id` BIGINT UNSIGNED NOT NULL.
- Requested fields nullable as specified; status ENUM default `pending`; submitted_at NOT NULL; decided/effective/rejection nullable as specified.
- `pending_key` BIGINT UNSIGNED NULL, `VIRTUAL GENERATED`, expression `if((\`status\` = 'pending'),\`broker_user_id\`,NULL)` (MySQL-normalized equivalent of approved expression). PASS.

### `nivas_listing` (22 columns) — PASS
- PK: `id` BIGINT UNSIGNED AUTO_INCREMENT.
- `broker_user_id` BIGINT UNSIGNED NOT NULL.
- Core fields match: title VARCHAR(190), description TEXT, property_type VARCHAR(60), city VARCHAR(100), area_locality VARCHAR(150), approx_map_cell VARCHAR(32) NOT NULL.
- `price_minor_units` BIGINT UNSIGNED NULL default NULL.
- `currency_code` CHAR(3) NOT NULL default `INR`.
- `details_json` JSON NULL.
- moderation/publication ENUMs with defaults `pending` / `unpublished`.
- moderation/publication/renewal timestamps nullable as specified; `renewal_count` INT UNSIGNED NOT NULL default `0`.
- `created_at`/`updated_at` DATETIME(6) NOT NULL.

### `nivas_listing_revision` (11 columns) — PASS
- PK: `id` BIGINT UNSIGNED AUTO_INCREMENT.
- `listing_id` BIGINT UNSIGNED NOT NULL.
- `submitted_by_user_id` BIGINT UNSIGNED NOT NULL.
- `revision_payload` JSON NOT NULL.
- `revision_notes` VARCHAR(500) NULL.
- status ENUM default `pending`.
- `submitted_at` DATETIME(6) NOT NULL; `decided_at` nullable.
- `decided_by_user_id` BIGINT UNSIGNED NULL.
- `rejection_reason` VARCHAR(500) NULL.
- `pending_key` BIGINT UNSIGNED NULL, `VIRTUAL GENERATED`, expression `if((\`status\` = 'pending'),\`listing_id\`,NULL)`. PASS.

## 5. Index verification

Live index audit matched expected names/uniqueness/column order. No missing/unexpected indexes.

| Table | Index | Unique | Columns (order) | Result |
|---|---|---:|---|---|
| nivas_broker_profile | PRIMARY | Yes | broker_user_id | PASS |
| nivas_broker_profile | uq_broker_phone | Yes | phone | PASS |
| nivas_broker_profile | idx_broker_status | No | account_status, verification_status | PASS |
| nivas_broker_profile | idx_broker_email_sync | No | wp_email_sync_status | PASS |
| nivas_broker_profile_change_request | PRIMARY | Yes | id | PASS |
| nivas_broker_profile_change_request | uq_profile_change_one_pending | Yes | pending_key | PASS |
| nivas_broker_profile_change_request | idx_profile_change_broker_status | No | broker_user_id, status | PASS |
| nivas_broker_profile_change_request | idx_profile_change_status_submitted | No | status, submitted_at | PASS |
| nivas_listing | PRIMARY | Yes | id | PASS |
| nivas_listing | idx_listing_broker | No | broker_user_id | PASS |
| nivas_listing | idx_listing_public | No | publication_status, moderation_status, expires_at | PASS |
| nivas_listing | idx_listing_city_area | No | city, area_locality | PASS |
| nivas_listing | idx_listing_property_type | No | property_type | PASS |
| nivas_listing | idx_listing_published_at | No | published_at | PASS |
| nivas_listing_revision | PRIMARY | Yes | id | PASS |
| nivas_listing_revision | uq_listing_one_pending | Yes | pending_key | PASS |
| nivas_listing_revision | idx_revision_listing | No | listing_id, submitted_at (ascending) | PASS |
| nivas_listing_revision | idx_revision_status_submitted | No | status, submitted_at | PASS |

Decision B confirmed: `idx_revision_listing` is ascending `(listing_id, submitted_at)`; no DESC in DDL. Newest-first must use query `ORDER BY submitted_at DESC`.

## 6. Foreign key verification

Live `information_schema` FK audit:

| Table | Constraint | Column | Referenced table.column | ON DELETE | ON UPDATE | Result |
|---|---|---|---|---|---|---|
| nivas_broker_profile_change_request | `fk_nbpcr_broker_user_id` | broker_user_id | nivas_broker_profile.broker_user_id | CASCADE | CASCADE | PASS (matches 0.1.0 spec) |
| nivas_listing | `fk_nl_broker_user_id` | broker_user_id | nivas_broker_profile.broker_user_id | RESTRICT | CASCADE | PASS |
| nivas_listing_revision | `fk_nlr_listing_id` | listing_id | nivas_listing.id | RESTRICT | CASCADE | PASS |

Checks:
- Missing FKs: none.
- Incorrect referenced columns/rules: none.
- Type compatibility: all FK columns BIGINT UNSIGNED matching referenced BIGINT UNSIGNED keys. PASS.
- Supporting indexes present (broker_user_id/listing_id indexed). PASS.

No live FK modifications.

## 7. Generated column verification

| Table | Column | Type | Nullable | Storage | Expression (MySQL normalized) | Unique index | Result |
|---|---|---|---|---|---|---|---|
| nivas_broker_profile_change_request | pending_key | bigint(20) unsigned | YES | VIRTUAL GENERATED | `if((\`status\` = 'pending'),\`broker_user_id\`,NULL)` | `uq_profile_change_one_pending` | PASS |
| nivas_listing_revision | pending_key | bigint(20) unsigned | YES | VIRTUAL GENERATED | `if((\`status\` = 'pending'),\`listing_id\`,NULL)` | `uq_listing_one_pending` | PASS |

Both match approved specs (VIRTUAL, exact logical IF expression, BIGINT UNSIGNED, unique pending index).

## 8. ON UPDATE CASCADE behavioural test (isolated)

New isolated test added and executed: `backend/wordpress/wp-content/plugins/nivas-marketplace/tests/phase-35-cascade.php`.

- Isolated temp DB only: `nivas_tmp_phase35_*` (created and dropped by test). 
- No use of `nivas` or `nivas_marketplace`.
- MySQL 5.7.24 confirmed.

Results:

| Test | Result |
|---|---|
| Create isolated temp DB + schema (0.1.0+0.2.0 DDL) | PASS |
| Broker FK cascade: insert broker/listing, update broker PK 100->200, child `broker_user_id` became 200 | PASS |
| Listing FK cascade: insert revision, update listing PK 1->500, child `listing_id` became 500 | PASS |
| Cleanup temp DB | PASS |

**ON UPDATE CASCADE runtime behavior: PASS (isolated).**

## 9. Delete RESTRICT test (isolated)

Same isolated script/temp DB:

| Test | Result |
|---|---|
| Delete referenced listing while revision exists | BLOCKED (errno 1451) PASS |
| Delete referenced broker while listing exists | BLOCKED (errno 1451) PASS |

**DELETE RESTRICT runtime behavior: PASS (isolated).**

## 10. Pending revision uniqueness test (isolated)

Same isolated script/temp DB:

| Test | Result |
|---|---|
| First pending revision for listing | ALLOWED PASS |
| Second pending revision for same listing | REJECTED (errno 1062, unique key) PASS |
| Pending revision for different listing | ALLOWED PASS |
| Multiple non-pending revisions for same listing (approved + rejected) | ALLOWED PASS |

**Pending revision uniqueness behavior: PASS (isolated).**

## 11. Existing row counts / data preservation

| Table | Phase 34 baseline | Phase 35 audit | Result |
|---|---:|---:|---|
| nivas_broker_profile | 0 | 0 | UNCHANGED |
| nivas_broker_profile_change_request | 0 | 0 | UNCHANGED |
| nivas_listing | 0 | 0 | UNCHANGED (new empty table) |
| nivas_listing_revision | 0 | 0 | UNCHANGED (new empty table) |

No live records inserted/updated/deleted.

## 12. Temporary database audit

Phase 32 leftover inspected (read-only):

| Field | Value |
|---|---|
| Name | `nivas_tmp_phase32_b397d3` |
| Exists | Yes |
| Tables | `nivas_broker_profile`, `nivas_broker_profile_change_request`, `nivas_listing`, `nivas_listing_revision` (4 tables) |
| Row counts (information_schema estimate) | 0 / 0 / 0 / 0 |
| Approx size | 288.00 KB |
| Contains only isolated test schema/data | Appears yes (temp schema only, zero rows) |
| Referenced by active test configuration | No evidence of reference in plugin code/tests; tests create their own `nivas_tmp_phase32_*`/`nivas_tmp_phase35_*` names dynamically |
| Action taken | **None. Not dropped. Not modified.** (requires separate owner approval) |

## 13. Regression test results

Safety check: all listed tests use synthetic wpdb fixtures and/or isolated temp DBs created/dropped by the tests. No live `nivas_marketplace`/`nivas` DDL or business-data mutation. `migration-0.2.0` and `phase-35-cascade.php` create/drop isolated temp DBs only.

| Test | Result |
|---|---:|
| `tests/run.php` | 136 passed, 0 failed |
| `tests/schema-inspection.php` | 78 passed, 0 failed |
| `tests/migration-0.1.0.php` | 70 passed, 0 failed |
| `tests/migration-0.2.0.php` | 78 passed, 0 failed |
| `tests/phase-30-1-recovery.php` | 21 passed, 0 failed |
| `tests/phase-30-2-recovery.php` | 36 passed, 0 failed |
| `tests/phase-32-recovery.php` | 21 passed, 0 failed |
| `tests/phase-35-cascade.php` (new isolated ON UPDATE CASCADE / RESTRICT / pending uniqueness) | 25 passed, 0 failed |

**Total: 465 passed, 0 failed, 0 skipped (within required set).**

Skipped/not run: `tests/wp-integration.php` (stale for migrated-state assumptions; not run).

## 14. Database isolation verification

- Global `$wpdb` remains connected to `nivas`: PASS
- Dedicated connection remains `nivas_marketplace`: PASS
- Dedicated timezone remains `+00:00`: PASS
- No WordPress core table changes: PASS (no WP DDL)
- No `wp-config.php` changes: PASS
- No frontend changes: PASS
- No Hostinger connection: PASS

## 15. Git status

```
 M backend/wordpress/wp-content/plugins/nivas-marketplace/includes/Database/DedicatedWpdb.php
 M backend/wordpress/wp-content/plugins/nivas-marketplace/includes/Database/Migrations.php
 M backend/wordpress/wp-content/plugins/nivas-marketplace/includes/Installer.php
?? backend/docs/
?? backend/wordpress/wp-content/plugins/nivas-marketplace/includes/Database/Migration_0_1_0.php
?? backend/wordpress/wp-content/plugins/nivas-marketplace/includes/Database/Migration_0_2_0.php
?? backend/wordpress/wp-content/plugins/nivas-marketplace/includes/Database/SchemaInspector.php
?? backend/wordpress/wp-content/plugins/nivas-marketplace/includes/Security/PhoneHashKeys.php
?? backend/wordpress/wp-content/plugins/nivas-marketplace/includes/Security/PhoneHasher.php
?? backend/wordpress/wp-content/plugins/nivas-marketplace/includes/Utils/
?? backend/wordpress/wp-content/plugins/nivas-marketplace/tests/
```

Includes untracked Phase 35 report/test artifacts under `backend/docs/` and `tests/` (and all prior uncommitted work). No commit/push/reset/clean/stash.

## 16. Warnings / blockers

- **Non-blocking leftover:** `nivas_tmp_phase32_b397d3` still exists (isolated temp schema, 0 rows, ~288 KB). Not dropped/modified; requires separate owner approval.
- **Skipped test:** `tests/wp-integration.php` stale for migrated-state assumptions; not run.
- **No schema mismatches found.** No blockers.

## 17. Final database integrity verdict

**PASS — Local marketplace DB integrity is verified after Migration 0.2.0.**

- DB identity/isolation correct (dedicated `nivas_marketplace`, global `$wpdb` `nivas`, TZ `+00:00`).
- Migration state correct (`0.2.0`, `["0.1.0","0.2.0"]`, no pending).
- Cumulative 0.2.0 schema verification passed (`ok=true`, 4 tables checked, no missing/unexpected/mismatches).
- All 4 tables/columns/indexes/FKs/generated columns/engine/collation match approved spec.
- ON UPDATE CASCADE and DELETE RESTRICT runtime behavior verified on isolated MySQL 5.7.24 temp DB.
- Pending revision uniqueness/runtime behavior verified on isolated MySQL 5.7.24 temp DB.
- Existing row counts unchanged.
- No live DDL, no live data modification, no migration history changes.

**STOP. Awaiting owner review before any cleanup or further development phase.**