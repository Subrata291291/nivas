# Phase 34 — Local Migration 0.2.0 Execution Report

**Status:** COMPLETED (local execution successful).  
**Date:** 2026-12-22 (local)  
**Environment:** Local MAMP / MySQL 5.7.24 / PHP 8.2.14  
**Scope:** Local `nivas_marketplace` only. Migration `0.2.0` only.

## 1. Owner authorization scope

Owner explicitly approved: **Phase 34 — Local Migration 0.2.0 Execution**.

Authorized scope:
- Local MAMP only
- Database: `nivas_marketplace`
- Migration: `0.2.0`
- Tables: `nivas_listing`, `nivas_listing_revision`

Not authorized / not performed:
- Hostinger / remote / production
- WordPress DB schema modifications / core tables
- Frontend modifications
- Other migrations
- Manual DDL / manual history updates / destructive repair

## 2. Fresh backup filenames and sizes

Fresh timestamped backups created before any live DDL (no overwrite, no restore).

| DB | Path | Size (bytes) | Exit code | Dump completed | DB marker | Readable |
|---|---|---:|---:|---:|---:|---:|
| `nivas` | `C:\Users\ASUS\Desktop\nivas-backups\nivas-20261222-124150.sql` | 1,039,133 | 0 | Yes | Yes | Yes |
| `nivas_marketplace` | `C:\Users\ASUS\Desktop\nivas-backups\nivas_marketplace-20261222-124150.sql` | 5,419 | 0 | Yes | Yes | Yes |

Backup verification passed. No backup was overwritten.

## 3. Preflight database identity

| Check | Expected | Actual | Result |
|---|---|---|---|
| MySQL version | 5.7.24 | 5.7.24 | PASS |
| Dedicated marketplace DB | `nivas_marketplace` | `nivas_marketplace` | PASS |
| Global `$wpdb` DB | `nivas` | `nivas` | PASS |
| Dedicated session timezone | `+00:00` | `+00:00` | PASS |

## 4. Preflight schema verification

### Migration state (preflight)

| Check | Expected | Actual | Result |
|---|---|---|---|
| Current migration version | `0.1.0` | `"0.1.0"` | PASS |
| Migration history | `["0.1.0"]` | `["0.1.0"]` | PASS |
| Registered migrations include 0.1.0 and 0.2.0 | yes | registered_count=2 | PASS |
| 0.1.0 applied | yes | applied_count=1 | PASS |

### Physical schema (preflight)

Existing tables (only):
- `nivas_broker_profile` (InnoDB, utf8mb4_unicode_520_ci)
- `nivas_broker_profile_change_request` (InnoDB, utf8mb4_unicode_520_ci)

Absent (expected): `nivas_listing`, `nivas_listing_revision`.  
Unexpected tables: none.

### 0.1.0 schema verification (SchemaInspector)

`SchemaInspector::verify_against_spec(Migration_0_1_0::expected_schema())`:
- `ok=true`, `connected=true`
- `missing_tables=[]`, `unexpected_tables=[]`, `mismatches=[]`
- `checked_tables=2`

### Existing row counts (preservation baseline)

- `nivas_broker_profile`: 0
- `nivas_broker_profile_change_request`: 0

## 5. State A eligibility

Non-executing inspection (`Migrations::run(false)`) before execution:

```json
{
  "status": "pending",
  "current_version": "0.1.0",
  "applied": [],
  "migration_count": 2,
  "error": "Pending migrations are registered but explicit execution was not requested. No DDL executed."
}
```

Eligibility assessment (actual DB, not assumed from Phase 33):
- 0.1.0 schema fully verified: PASS
- Version/history consistent (`0.1.0` / `["0.1.0"]`): PASS
- Both 0.2.0 tables absent: PASS
- No schema drift: PASS
- No unexpected tables: PASS
- Clean pending migration 0.2.0 (State A normal pending path): PASS

**State A eligible.**

## 6. Migration execution result

Execution method: existing explicit API only — `Migrations::run(true)` (no manual DDL, no manual `apply_missing()`, no registry bypass).

Result:

```json
{
  "status": "ok",
  "current_version": "0.2.0",
  "applied": ["0.2.0"],
  "migration_count": 2,
  "error": null
}
```

Before/after identity checks (same execution context):
- Global `$wpdb`: `nivas` (before/after)
- Dedicated DB: `nivas_marketplace` (before/after)
- Dedicated TZ: `+00:00` (before/after)
- Version: `0.1.0` -> `0.2.0`
- History: `["0.1.0"]` -> `["0.1.0","0.2.0"]`

## 7. Actual recovery/execution path used

- Normal explicit migration execution path (clean State A pending). 
- **No recovery path used. No `apply_missing()` manually called.**
- `Migrations::run(true)` applied pending migration `0.2.0` via registered migration callback (`Migration_0_2_0::apply()`).
- DDL creation order per implementation: `nivas_listing` then `nivas_listing_revision`.
- Post-migration schema verification passed before version/history update (handled by existing migration implementation).

## 8. Both table creation results

| Table | Created | Engine | Collation |
|---|---:|---|---|
| `nivas_listing` | Yes | InnoDB | `utf8mb4_unicode_520_ci` |
| `nivas_listing_revision` | Yes | InnoDB | `utf8mb4_unicode_520_ci` |

Both present in final physical schema. No partial-state recovery required.

## 9. Complete SchemaInspector result

`SchemaInspector::verify_against_spec(Migration_0_2_0::expected_schema())` (cumulative 0.1.0+0.2.0):

- `ok=true`
- `connected=true`
- `checked_tables=4`
- `missing_tables=[]`
- `unexpected_tables=[]`
- `mismatches=[]`

Post-migration `Migrations::schema_state()` also reports no missing tables, no unexpected tables, no missing indexes.

Post-migration non-executing inspection (`run(false)`): `status=ok`, `current_version=0.2.0`, no DDL executed.

Note: `verify_against_spec(Migration_0_1_0::expected_schema())` after 0.2.0 returns `ok=false` with `unexpected_tables` = `nivas_listing`, `nivas_listing_revision` because the 0.1.0-only spec expects only 0.1.0 tables. This is expected and not a drift/failure; the cumulative 0.2.0 spec (which includes 0.1.0) passed fully.

## 10. Generated column verification

`nivas_listing_revision.pending_key` (from information_schema):
- `COLUMN_TYPE`: `bigint(20) unsigned`
- `IS_NULLABLE`: `YES`
- `COLUMN_DEFAULT`: `NULL`
- `EXTRA`: `VIRTUAL GENERATED`
- `GENERATION_EXPRESSION`: `if((\`status\` = 'pending'),\`listing_id\`,NULL)` (MySQL-normalized equivalent of approved expression)

Matches approved decision: BIGINT UNSIGNED, VIRTUAL, exact approved logical expression `IF(status = 'pending', listing_id, NULL)`.

## 11. Index verification

### `nivas_listing`
- `PRIMARY` (id), unique
- `idx_listing_broker` (broker_user_id)
- `idx_listing_public` (publication_status, moderation_status, expires_at)
- `idx_listing_city_area` (city, area_locality)
- `idx_listing_property_type` (property_type)
- `idx_listing_published_at` (published_at)

### `nivas_listing_revision`
- `PRIMARY` (id), unique
- `uq_listing_one_pending` (pending_key), unique
- `idx_revision_listing` (listing_id, submitted_at) — ascending, no DESC in DDL
- `idx_revision_status_submitted` (status, submitted_at)

All match expected schema.

## 12. FK verification

| Table | Constraint | Column | References | ON DELETE | ON UPDATE |
|---|---|---|---|---|---|
| `nivas_listing` | `fk_nl_broker_user_id` | `broker_user_id` | `nivas_broker_profile.broker_user_id` | RESTRICT | CASCADE |
| `nivas_listing_revision` | `fk_nlr_listing_id` | `listing_id` | `nivas_listing.id` | RESTRICT | CASCADE |

Both match approved schema.

## 13. Existing 0.1.0 table preservation

- `nivas_broker_profile`: present, schema verified as part of cumulative 0.2.0 spec, row count = 0 (unchanged)
- `nivas_broker_profile_change_request`: present, schema verified as part of cumulative 0.2.0 spec, row count = 0 (unchanged)
- No 0.1.0 table dropped/truncated/altered/recreated.
- No broker data modified.

## 14. Final migration version/history

| Check | Expected | Actual | Result |
|---|---|---|---|
| Current version | `0.2.0` | `0.2.0` | PASS |
| History | `["0.1.0","0.2.0"]` | `["0.1.0","0.2.0"]` | PASS |
| Exactly 2 history entries | yes | yes | PASS |
| No duplicate history entry | yes | yes | PASS |
| Migration status reports 0.2.0 applied | yes | current_version=0.2.0, applied_count=2, registered_count=2, tables_created=4 | PASS |
| Subsequent non-executing inspection does not execute DDL | yes | `run(false)` returned `status=ok` | PASS |

Version/history updated by existing migration implementation only after successful post-verification (not manually written).

## 15. Regression test results

All tests below were inspected for safety before running: they use synthetic wpdb fixtures or isolated temporary DBs (created/dropped by test), not live `nivas_marketplace` DDL/data mutation. `migration-0.2.0` case 9 uses local MySQL credentials only to create/drop an isolated temp DB (`nivas_tmp_phase32_*`), not `nivas`/`nivas_marketplace`.

| Test | Result |
|---|---:|
| `tests/run.php` | 136 passed, 0 failed (exit 0) |
| `tests/schema-inspection.php` | 78 passed, 0 failed (exit 0) |
| `tests/migration-0.1.0.php` | 70 passed, 0 failed (exit 0) |
| `tests/migration-0.2.0.php` | 78 passed, 0 failed (exit 0) |
| `tests/phase-30-1-recovery.php` | 21 passed, 0 failed (exit 0) |
| `tests/phase-30-2-recovery.php` | 36 passed, 0 failed (exit 0) |
| `tests/phase-32-recovery.php` | 21 passed, 0 failed (exit 0) |

**Total: 440 passed, 0 failed.**

## 16. Global $wpdb isolation

- Global `$wpdb` DB after migration: `nivas` (unchanged)
- Dedicated marketplace DB: `nivas_marketplace` (unchanged)
- Dedicated timezone: `+00:00` (unchanged)
- WordPress core tables: not modified
- `wp-config.php`: not modified
- Frontend: not modified
- Hostinger: no connection
- Unrelated DB tables: none modified

## 17. Git status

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

No commit, no push, no reset/clean/stash. Previous phase artifacts preserved.

## 18. Any warning or skipped tests

- **Skipped:** `tests/wp-integration.php` — stale for migrated-state assertions (known from prior phases); not run to avoid false-fail/noise. It was not required by Phase 34 and is not safe to interpret against migrated assumptions.
- **Warning (known, non-blocking):** leftover temp DB `nivas_tmp_phase32_b397d3` was reported in Phase 33; not dropped/touched in Phase 34. `migration-0.2.0` isolated temp-DB test creates/drops its own temp DB.
- **Coverage note (known):** ON UPDATE CASCADE is verified by DDL/spec/SchemaInspector assertions but has no runtime behavioral cascade test (RESTRICT and pending-key uniqueness are behavior-tested in isolated temp DB).
- No errors, no partial state, no manual history updates, no destructive actions.

## Final stop condition

Phase 34 complete. No Phase 35 actions taken. No further migration executed. Awaiting owner review.