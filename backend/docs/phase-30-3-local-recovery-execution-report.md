# Phase 30.3 — Local Partial Migration Recovery Execution Report

**Status:** Completed locally (narrow recovery executed). **No Hostinger. No WP DB changes. No frontend changes.**  
**Date:** 2026-12-22 (local)  
**Environment:** Local MAMP / MySQL 5.7.24 / PHP 8.2.14  
**Migration:** `0.1.0`

## 1. Fresh backup filenames and sizes

Fresh timestamped backups created before any DDL (not overwritten; no restore performed):

| DB | Backup file | Size (bytes) | Exists | Dump completed | DB marker | Readable |
|---|---|---:|:---:|:---:|:---:|:---:|
| `nivas` | `C:\Users\ASUS\Desktop\nivas-backups\nivas-20261222-114537.sql` | 1,039,115 | yes | yes | yes | yes |
| `nivas_marketplace` | `C:\Users\ASUS\Desktop\nivas-backups\nivas_marketplace-20261222-114537.sql` | 3,405 | yes | yes | yes | yes |

Backup gate: both files existed, non-zero, dump-completed marker present, DB marker present, readable. `mysqldump` exit code 0 for both. No backup overwritten. No restore performed.

## 2. Preflight database state

Read-only preflight (WP-loaded):

- Global WordPress DB (`$wpdb->dbname` / `DB_NAME`): `nivas` (unchanged)
- Dedicated marketplace DB: `nivas_marketplace`
- MySQL version: `5.7.24`
- Dedicated session timezone: `+00:00`
- `nivas_marketplace` tables (count 1): `nivas_broker_profile` only (`ENGINE=InnoDB`, `TABLE_COLLATION=utf8mb4_unicode_520_ci`)
- `nivas_broker_profile_change_request`: absent
- Unexpected marketplace tables: none
- Migration version: `0.0.0`
- Migration history: `[]`
- `Migrations::run(false)` (explicit guard, no DDL): `status=pending_recovery`, message: "Partial migration state is eligible for explicit recovery, but execution was not requested. No DDL executed."

### Existing `nivas_broker_profile` preflight verification (complete)

- SchemaInspector spec verification (broker-profile-only spec): **OK** (`ok=true`, no mismatches, no missing/unexpected)
- Engine/collation: InnoDB / utf8mb4_unicode_520_ci
- Columns/types/defaults/nullability/extra: matched approved spec (16 columns, including expected PK/enum/datetime(6)/defaults)
- Primary key/indexes present: `PRIMARY (broker_user_id)`, `uq_broker_phone (phone)`, `idx_broker_status (account_status, verification_status)`, `idx_broker_email_sync (wp_email_sync_status)`
- No foreign keys (as designed)
- Row count: `0`
- Data preview: no rows

## 3. Existing first-table preservation evidence

- Preflight: only `nivas_broker_profile` existed; spec-verified OK; row count 0.
- Recovery plan eligibility required exact existing first-table spec match, missing second table only, no unexpected tables, version `0.0.0`, empty history.
- Recovery used `Migration_0_1_0::apply_missing()` (missing-table-only DDL path; no DROP/TRUNCATE/ALTER/recreate).
- Post-execution: `nivas_broker_profile` still present (InnoDB/utf8mb4_unicode_520_ci), row count still `0`, full spec verification passed, broker-only spec also matches.

## 4. Recovery API and execution result

Executed explicit recovery API (existing implementation):

- Call: `\Nivas\Marketplace\Database\Migrations::run(true)` (WP-loaded, dedicated DB preconfirmed as `nivas_marketplace`, global `$wpdb` preconfirmed as `nivas`)
- Internal path: `run()` detected partial state, `recovery_plan()` returned eligible for known 0.1.0 partial state, `run_recovery()` re-verified preconditions, executed `Migration_0_1_0::apply_missing()` for missing table only, then post-verified before writing version/history.

Result:

```json
{
  "status": "ok",
  "current_version": "0.1.0",
  "applied": ["0.1.0"],
  "migration_count": 1,
  "error": null
}
```

## 5. Second-table creation result

Created only:

- `nivas_broker_profile_change_request`

Confirmed post-state:
- `nivas_broker_profile` — InnoDB, utf8mb4_unicode_520_ci
- `nivas_broker_profile_change_request` — InnoDB, utf8mb4_unicode_520_ci

No other tables created. No existing table recreated/altered/dropped/truncated.

## 6. Full SchemaInspector verification

Full 0.1.0 spec verification (`SchemaInspector::verify_against_spec(Migration_0_1_0::expected_schema())`):

- `ok=true`
- `checked_tables=2`
- `missing_tables=[]`
- `unexpected_tables=[]`
- `mismatches=[]`

Verified details (observed):
- Both exact table names present.
- All columns/types/nullability/defaults match (including `datetime(6)`, enums, unsigned ints).
- Primary keys present (`broker_user_id`, `id`).
- Unique indexes present (`uq_broker_phone`, `uq_profile_change_one_pending`).
- Ordinary indexes present with expected columns (`idx_broker_status`, `idx_broker_email_sync`, `idx_profile_change_broker_status`, `idx_profile_change_status_submitted`).
- `pending_key` is VIRTUAL generated (`extra=VIRTUAL GENERATED`, `generation_storage=VIRTUAL`).
- Generated expression observed as MySQL-normalized equivalent: `if((\`status\` = 'pending'),\`broker_user_id\`,NULL)` (matches approved expression semantics; spec verification passed).
- Foreign key present: `fk_nbpcr_broker_user_id` (`broker_user_id` -> `nivas_broker_profile.broker_user_id`, `ON DELETE CASCADE`, `ON UPDATE CASCADE`).
- Engines/collations: InnoDB / utf8mb4_unicode_520_ci for both tables.
- No unexpected tables.

## 7. Migration version/history

- Pre-execution: version `0.0.0`, history `[]`
- Post-execution: version `0.1.0`, history `["0.1.0"]`
- Version/history updated only by the recovery implementation after successful post-verification.

## 8. Regression test results

Safe tests run after recovery (no live DDL by tests):

| Test | Result |
|---|---:|
| `tests/run.php` | 135 passed, 0 failed |
| `tests/schema-inspection.php` | 78 passed, 0 failed |
| `tests/migration-0.1.0.php` | 68 passed, 0 failed |
| `tests/phase-30-1-recovery.php` | 21 passed, 0 failed (includes isolated MySQL 5.7.24 temp-DB DDL matrix; temp DB only) |
| `tests/phase-30-2-recovery.php` | 36 passed, 0 failed |

**`tests/wp-integration.php`: not run.** Safety check: it does not perform destructive operations and does not request migration execution (`Migrations::run()` called with no args), so it would not execute DDL/destructive ops. However, it contains stale Phase 28/29 baseline assertions (expects 0 marketplace tables, version `0.0.0`, pending/no-apply state, health/admin baseline strings) that are now invalid for the fully migrated DB; running it would produce false failures/noise. It should be updated in a later phase if still needed.

## 9. Global $wpdb isolation

- `$wpdb->dbname` remained `nivas` before and after recovery.
- No WordPress core tables modified.
- No `wp-config.php` modified.
- Dedicated connection remained pointed at `nivas_marketplace` with session timezone `+00:00`.

## 10. Git status

```
 M backend/wordpress/wp-content/plugins/nivas-marketplace/includes/Database/DedicatedWpdb.php
 M backend/wordpress/wp-content/plugins/nivas-marketplace/includes/Database/Migrations.php
 M backend/wordpress/wp-content/plugins/nivas-marketplace/includes/Installer.php
?? backend/docs/
?? backend/wordpress/wp-content/plugins/nivas-marketplace/includes/Database/Migration_0_1_0.php
?? backend/wordpress/wp-content/plugins/nivas-marketplace/includes/Database/SchemaInspector.php
?? backend/wordpress/wp-content/plugins/nivas-marketplace/includes/Security/PhoneHashKeys.php
?? backend/wordpress/wp-content/plugins/nivas-marketplace/includes/Security/PhoneHasher.php
?? backend/wordpress/wp-content/plugins/nivas-marketplace/includes/Utils/
?? backend/wordpress/wp-content/plugins/nivas-marketplace/tests/
```

Worktree is dirty/uncommitted (includes prior phase artifacts). No commit/push performed.

## 11. Warnings and remaining blockers

- Local recovery was executed successfully; this was a real DDL operation on local `nivas_marketplace` (per owner instruction).
- The pre-recovery local DB was in the known partial state (only `nivas_broker_profile` existed). Fresh pre-DDL backups were taken for both `nivas` and `nivas_marketplace`.
- `wp-integration.php` is stale for migrated-state expectations and was not run (safe/no DDL, but would false-fail). Consider updating it in a later phase.
- No Hostinger action performed.
- No further migrations executed. Next steps (if owner approves) are outside Phase 30.3 scope.
