# Phase 33 — Migration 0.2.0 Local Preflight & Execution Readiness Report

**Status:** READ-ONLY PREFLIGHT COMPLETE. **No Migration 0.2.0 executed. No DDL executed. No live data modified.**  
**Date:** 2026-12-22 (local)  
**Environment:** Local MAMP / MySQL 5.7.24 / PHP 8.2.14  
**Target:** Migration `0.2.0` (`nivas_listing`, `nivas_listing_revision`) — **NOT EXECUTED**

## 1. Backup details

Fresh timestamped SQL backups were created before any preflight DB inspection actions that could mutate state (no DDL/restore performed; inspection used read-only queries and WP option reads).

| DB | Path | Size (bytes) | Exit code | Dump completed marker | DB marker | Readable | Existing backup overwritten |
|---|---|---:|---:|---:|---:|---:|---:|
| `nivas` | `C:\Users\ASUS\Desktop\nivas-backups\nivas-20261222-123254.sql` | 1,039,133 | 0 | Yes | Yes | Yes | No |
| `nivas_marketplace` | `C:\Users\ASUS\Desktop\nivas-backups\nivas_marketplace-20261222-123254.sql` | 5,419 | 0 | Yes | Yes | Yes | No |

Verification:
- Both files exist.
- Both non-zero size.
- `-- Dump completed` marker present in both.
- Both readable.
- No restore performed.
- Prior backups remain present (not overwritten): `nivas-20261222-114537.sql`, `nivas_marketplace-20261222-114537.sql`, and earlier 162943 files.

Backup command used `mysqldump` via MAMP MySQL (`C:\MAMP\bin\mysql\bin\mysqldump.exe`) with `--single-transaction --quick --routines --triggers --databases ...`; credentials were read from local `wp-config.php` and not recorded in this report.

## 2. Database identity

Read-only verification (WP bootstrap + dedicated connection):

| Check | Expected | Actual | Result |
|---|---|---|---|
| MySQL version | 5.7.24 | 5.7.24 | PASS |
| Dedicated marketplace connection DB | `nivas_marketplace` | `nivas_marketplace` | PASS |
| Global `$wpdb` DB | `nivas` | `nivas` | PASS |
| Dedicated session timezone | `+00:00` | `+00:00` | PASS |

No connection to Hostinger. No WP DB mutation.

## 3. Current schema verification

### Physical tables (dedicated `nivas_marketplace`)

| Table | Engine | Collation | Expected now |
|---|---|---|---|
| `nivas_broker_profile` | InnoDB | `utf8mb4_unicode_520_ci` | Yes |
| `nivas_broker_profile_change_request` | InnoDB | `utf8mb4_unicode_520_ci` | Yes |

- Table count: **2**
- `nivas_listing`: **absent** (expected)
- `nivas_listing_revision`: **absent** (expected)
- Unexpected marketplace tables (`nivas_*`): **none**

### Cumulative 0.1.0 schema verification (SchemaInspector, read-only)

`SchemaInspector::verify_against_spec(Migration_0_1_0::expected_schema())`:

- `ok`: **true**
- `connected`: true
- `missing_tables`: []
- `unexpected_tables`: []
- `mismatches`: []
- `checked_tables`: 2

This confirms the existing 0.1.0 tables/indexes/columns/FKs/generated column match the expected 0.1.0 spec (including the approved VIRTUAL `pending_key` deviation).

### Cumulative registry/schema state (read-only)

`Migrations::schema_state()` (cumulative expected registry):

- expected tables: `nivas_broker_profile`, `nivas_broker_profile_change_request`, `nivas_listing`, `nivas_listing_revision`
- present tables: `nivas_broker_profile`, `nivas_broker_profile_change_request`
- missing tables: `nivas_listing`, `nivas_listing_revision` (both 0.2.0 tables only)
- unexpected tables: []
- missing indexes: only indexes for the missing 0.2.0 tables (no missing indexes on present 0.1.0 tables)

## 4. Migration version/history

| Check | Expected | Actual | Result |
|---|---|---|---|
| `nivas_marketplace_schema_version` option | `0.1.0` | `"0.1.0"` | PASS |
| `nivas_marketplace_schema_history` option | `["0.1.0"]` exactly | `["0.1.0"]` | PASS |
| `Migrations::status()` current_version | `0.1.0` | `0.1.0` | PASS |
| Registered migrations | includes 0.1.0, 0.2.0 | registered_count=2 | PASS |
| Applied count | 1 | 1 | PASS |

No migration version/history was modified during this phase.

## 5. State A recovery eligibility (non-executing inspection only)

### Inspection method (safe)

- Called only `Migrations::run(false)` (explicit non-executing path). **Did NOT call** `Migrations::run(true)` and **did NOT call** `apply_missing()`.
- Also inspected `Migrations::status()`, `Migrations::schema_state()`, and `SchemaInspector` verification (read-only).
- Reviewed `Migrations.php` State A / clean-pending logic.

### `run(false)` result (actual)

```json
{
  "status": "pending",
  "current_version": "0.1.0",
  "applied": [],
  "migration_count": 2,
  "error": "Pending migrations are registered but explicit execution was not requested. No DDL executed."
}
```

### Interpretation

- This is the expected **clean next-migration State A** path (0.1.0 applied/verified; 0.2.0 pending; both 0.2.0 tables absent). In code, this is handled by `is_clean_pending_state()` and falls through to the normal pending path (not a partial-recovery `pending_recovery` state).
- It is **eligible for an explicit future execution** (`run(true)`) only after owner approval; no DDL was executed now.
- Not reported as `pending_recovery` because there is no partial 0.2.0 table state.

### State A eligibility checks

| Check | Result |
|---|---|
| 0.1.0 schema verifies completely | PASS |
| Version/history consistent (`0.1.0` / `["0.1.0"]`) | PASS |
| Both 0.2.0 tables absent (`nivas_listing`, `nivas_listing_revision`) | PASS |
| No schema drift / no mismatches on 0.1.0 | PASS |
| No unexpected marketplace tables | PASS |
| Pending migration is 0.2.0 (registered after 0.1.0) | PASS |
| `run(false)` made no DDL / no history changes | PASS (status=pending, DB unchanged) |

**State A verdict:** **ELIGIBLE (clean pending migration path).** Execution still requires explicit owner approval.

### Post-inspection DB state (unchanged)

After `run(false)`, read-only recheck confirmed:
- version: `"0.1.0"`
- history: `["0.1.0"]`
- tables: only `nivas_broker_profile`, `nivas_broker_profile_change_request`

## 6. Temporary test database status

Inspected `information_schema.SCHEMATA` for exact prefix `nivas_tmp_phase32_` only (read-only). No DB dropped/modified.

| Temp DB found | Status |
|---|---|
| `nivas_tmp_phase32_b397d3` | Present (leftover from Phase 32 isolated test run) |

No other `nivas_tmp_phase32_*` databases found. No action taken.

## 7. Technical compatibility checks (code/fixture review)

Reviewed: `Migration_0_2_0.php`, `Migrations.php`, `SchemaInspector.php` (inspection path), `expected-schema-0.2.0.php`, Phase 30.3 report, Phase 32 report.

| Check | Evidence | Result |
|---|---|---|
| `pending_key` is `BIGINT UNSIGNED` VIRTUAL | `Migration_0_2_0` DDL: `` `pending_key` BIGINT UNSIGNED GENERATED ALWAYS AS ... VIRTUAL ``; fixture type `bigint unsigned`, `generation_storage=VIRTUAL` | PASS |
| Exact approved generated expression | `IF(status = 'pending', listing_id, NULL)` in DDL and fixture | PASS |
| `uq_listing_one_pending` unique index | DDL `UNIQUE KEY \`uq_listing_one_pending\` (\`pending_key\`)`; fixture unique index present | PASS |
| Ascending `idx_revision_listing(listing_id, submitted_at)` | DDL `KEY \`idx_revision_listing\` (\`listing_id\`, \`submitted_at\`)` (no DESC); fixture index columns in order | PASS |
| No `DESC` in revision index DDL | Confirmed by code inspection (`submitted_at DESC` absent in migration DDL) | PASS |
| Query-time `ORDER BY submitted_at DESC` rule | No listing/revision query code exists yet in plugin includes; rule is documented (Phase 31/32) and must be enforced when queries are implemented. No conflicting index-order assumption found. | PASS (N/A - no query code yet; rule documented) |
| Broker FK RESTRICT/CASCADE | `fk_nl_broker_user_id` FK (`broker_user_id`) -> `nivas_broker_profile(broker_user_id)` `ON DELETE RESTRICT ON UPDATE CASCADE` | PASS |
| Listing FK RESTRICT/CASCADE | `fk_nlr_listing_id` FK (`listing_id`) -> `nivas_listing(id)` `ON DELETE RESTRICT ON UPDATE CASCADE` | PASS |
| Explicit-only execution | `Migrations::run(false)` returns pending/no DDL; `run(true)` required for execution; no activation DDL path | PASS |
| Dedicated DB only / no global `$wpdb` DDL | Migrations use dedicated `Connection::get()` (`nivas_marketplace`); global `$wpdb` verified as `nivas` | PASS |

## 8. ON UPDATE CASCADE test coverage

### Coverage present (isolated tests / schema assertions)

- `tests/migration-0.2.0.php` asserts DDL contains `ON DELETE RESTRICT ON UPDATE CASCADE` for both 0.2.0 FKs (broker and listing FKs).
- `tests/migration-0.2.0.php` asserts fixture FK rules include `on_delete=RESTRICT`, `on_update=CASCADE` for both 0.2.0 tables.
- `tests/migration-0.1.0.php` similarly asserts 0.1.0 FK DDL/rules include `ON UPDATE CASCADE`.
- `tests/fixtures/expected-schema-0.2.0.php` includes `on_update => CASCADE` for both 0.2.0 FKs.
- `SchemaInspector` verifies FK referenced table/columns and delete/update rules against spec (read-only inspection path).

### Coverage gap (reported, not executed)

- **No runtime/behavioral ON UPDATE CASCADE test** was found (no test updates a referenced parent PK and asserts child FK value cascades). Existing isolated MySQL 5.7 temp-DB behavioral test covers RESTRICT deletes and pending-key uniqueness, but **does not** exercise ON UPDATE CASCADE.
- This is a **test-coverage gap**, not evidence of schema mismatch. Schema/DDL/spec assertions do confirm CASCADE is declared.

**Recommendation (future, owner-approved only):** add an isolated temp-DB behavioral ON UPDATE CASCADE assertion to migration tests before/alongside future schema changes. Do not run against live DBs.

## 9. Git status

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

No commit, no push, no reset/clean/stash.

## 10. Final execution readiness verdict

**READY FOR OWNER-APPROVED EXPLICIT EXECUTION (Phase 34 candidate), with noted caveats.**

Readiness evidence:
- Fresh backups for both `nivas` and `nivas_marketplace` created and verified.
- Live DB identity/state verified: MySQL 5.7.24, dedicated `nivas_marketplace`, global `$wpdb` `nivas`, TZ `+00:00`.
- Migration state is clean and consistent: version `0.1.0`, history `["0.1.0"]`.
- 0.1.0 cumulative schema verifies exactly (SchemaInspector OK, no mismatches/drift/unexpected tables).
- 0.2.0 tables are absent; no unexpected tables; missing indexes correspond only to missing 0.2.0 tables.
- `Migrations::run(false)` (non-executing) reports `pending` with no DDL/no changes; DB state unchanged after inspection.
- State A (clean next migration) eligibility: **PASS**.
- 0.2.0 compatibility checks: **PASS** (VIRTUAL BIGINT pending_key, exact expression, unique pending index, ascending revision index, no DESC in DDL, RESTRICT/CASCADE FKs declared).
- No live DDL executed. No migration executed. No version/history modified.

Caveats / blockers to acknowledge before execution:
- `nivas_tmp_phase32_b397d3` temp DB remains (leftover test DB). Not blocking; **not dropped** in this phase.
- ON UPDATE CASCADE has schema/DDL/spec assertion coverage but no runtime behavioral cascade test.
- `tests/wp-integration.php` is stale for migrated-state assertions (known).
- Execution still requires explicit owner approval and must use the approved explicit path (`run(true)`) with pre/post verification discipline.

**STOP. Awaiting owner review and explicit approval before any Migration 0.2.0 execution.**
