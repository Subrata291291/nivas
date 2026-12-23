# Nivas Marketplace — Migration Recovery Runbook (MySQL 5.7)

**Status:** Phase 28.2 preparation only. No business migration has been executed; `nivas_marketplace` contains `0` tables and `nivas_marketplace_db_version = '0.0.0'`.

**Scope:** safe recovery procedures for future versions (`0.1.0` onward) on the dedicated `nivas_marketplace` database. Approved schema reference: `backend/docs/phase-27-database-schema-design.md`. Foundation implementation: `includes/Database/Migrations.php`, `includes/Database/SchemaInspector.php`, `includes/Database/DedicatedWpdb.php`.

---

## 1. Core rule: MySQL 5.7 DDL is not transactional

- On MySQL 5.7.24, `CREATE TABLE`, `ALTER TABLE`, `CREATE INDEX`, `DROP TABLE`, and `ADD CONSTRAINT` cause **implicit commits**.
- `START TRANSACTION` / `ROLLBACK` **cannot** roll back earlier DDL. A failure halfway through a migration leaves committed schema objects behind.
- `Migrations::run()` therefore does **not** wrap DDL in a transaction. Each migration must be **idempotent** and use guarded "create/alter only if absent" steps after inspecting current schema state.
- Never assume DDL rollback. **No destructive automatic recovery is implemented or permitted.**

## 2. Prerequisites: backups, connection, and permissions

Before any migration:
1. Take a verified backup of **`nivas_marketplace`** and of WordPress options in **`nivas`** (`nivas_marketplace_db_version`, `nivas_marketplace_migrations`), plus a full `nivas` backup. Confirm restore works on staging **[Hosting verification]**.
2. Confirm `NIVAS_DB_NAME`, `NIVAS_DB_USER`, `NIVAS_DB_PASSWORD`, `NIVAS_DB_HOST` point to the dedicated database and least-privilege user. Never print credentials.
3. Confirm dedicated connection session timezone is `+00:00` (`DedicatedWpdb::session_time_zone()`), and global `$wpdb` still targets `nivas`.
4. Confirm `Migrations::status()` reports `0.0.0` (or the expected previously verified version) and `get_option('nivas_marketplace_migrations')` matches actual applied versions.
5. Confirm no active writers to `nivas_marketplace` during the migration window.

## 3. Read-only inspection before any action

Use `SchemaInspector` (parameterized `information_schema`, read-only `SELECT`) and `Migrations::schema_state()`:

- `SchemaInspector::inspect()` → tables, columns (type, nullability, default, `EXTRA`, `GENERATION_EXPRESSION`), primary key, unique indexes, ordinary indexes with `SEQ_IN_INDEX` column order, foreign keys with `DELETE_RULE` / `UPDATE_RULE`, generated columns.
- `SchemaInspector::describe_table('nivas_broker_profile')` → one safe `nivas_` table.
- `SchemaInspector::verify_against_spec(require 'tests/fixtures/expected-schema-0.1.0.php')` → exact spec diff without modifying the database.
- `Migrations::detect_partial_failure($state)` → flags any unexpected `nivas_` table, missing expected table/index, or unverifiable connection.
- `Migrations::run()` currently **blocks** with a generic error when partial DDL is detected; it never drops or overwrites objects.

Equivalent manual read-only checks on the dedicated connection (no `SELECT *` on application PII):

```sql
SELECT TABLE_NAME, ENGINE, TABLE_COLLATION
FROM information_schema.TABLES
WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME LIKE 'nivas_%'
ORDER BY TABLE_NAME;

SELECT COLUMN_NAME, COLUMN_TYPE, IS_NULLABLE, COLUMN_DEFAULT, EXTRA, GENERATION_EXPRESSION
FROM information_schema.COLUMNS
WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'nivas_broker_profile'
ORDER BY ORDINAL_POSITION;

SELECT INDEX_NAME, NON_UNIQUE, SEQ_IN_INDEX, COLUMN_NAME
FROM information_schema.STATISTICS
WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'nivas_broker_profile_change_request'
ORDER BY INDEX_NAME, SEQ_IN_INDEX;

SELECT k.CONSTRAINT_NAME, k.COLUMN_NAME, k.REFERENCED_TABLE_NAME,
       k.REFERENCED_COLUMN_NAME, r.DELETE_RULE, r.UPDATE_RULE
FROM information_schema.KEY_COLUMN_USAGE k
JOIN information_schema.REFERENTIAL_CONSTRAINTS r
  ON r.CONSTRAINT_SCHEMA = k.CONSTRAINT_SCHEMA
 AND r.TABLE_NAME = k.TABLE_NAME
 AND r.CONSTRAINT_NAME = k.CONSTRAINT_NAME
WHERE k.TABLE_SCHEMA = DATABASE()
  AND k.REFERENCED_TABLE_SCHEMA = DATABASE()
  AND k.REFERENCED_TABLE_NAME IS NOT NULL
  AND k.TABLE_NAME LIKE 'nivas_%';
```

## 4. Failure scenarios and recovery criteria

| Scenario | What MySQL 5.7 may have committed | Safe resume criteria | Manual intervention required when |
|---|---|---|---|
| **Partial `CREATE TABLE`** (e.g. first table created, second fails; server timeout, disk quota, lock wait) | Complete first table; possibly no second table, or second table exists with partial definition only if later `ALTER`s failed | First table matches the expected spec exactly; second table absent; option version/history still at previous version; no data written | Second table exists but differs from spec (missing/extra columns, wrong types, missing generated column); any corrupting/foreign schema object; failure cause unknown → stop and inspect/restore |
| **Partial index creation** (`CREATE INDEX` / `ADD UNIQUE KEY` / `ALTER TABLE` fails mid-statement or after earlier indexes succeeded) | Earlier indexes committed; remaining indexes absent | Table row/column definition matches spec; missing indexes are the only gap; no duplicate existing data violating the missing unique key (e.g. duplicate `phone` for `uq_broker_phone`, duplicate pending `pending_key`) | Duplicate data prevents unique index creation; index exists with wrong columns/order or unexpected name; partially created generated column/index inconsistency → manual data/DDL reconciliation or verified backup restore |
| **Foreign-key creation failure** (e.g. `ADD CONSTRAINT` fails due to type/collation mismatch, engine not InnoDB, orphan rows, insufficient privileges) | Table and other indexes may already be committed; FK absent | Referencing and referenced tables are InnoDB with matching `BIGINT UNSIGNED` and collation; **zero orphan rows** in child table; expected `ON DELETE` / `ON UPDATE` rules are absent only | Orphan rows exist, engine is not InnoDB, column type/collation mismatch, or FK exists with wrong `DELETE_RULE`/`UPDATE_RULE` → do **not** delete rows automatically; manual review/restore |
| **Existing but incomplete schema** (unexpected `nivas_` tables or columns, partial migration from a crashed run) | Committed subset of DDL | Only if `SchemaInspector::verify_against_spec()` passes completely and history/version still at previous version | Any unexpected table, missing expected column/index/FK, or version/history mismatch → **manual intervention** |
| **Repeated failure after safe resume** | Unknown cumulative state | None | Stop retries; capture read-only inspection output (no PII/credentials), escalate to owner, restore from verified backup if needed |

**Never** automatically `DROP TABLE`, `ALTER TABLE ... DROP`, `TRUNCATE`, or delete rows to "fix" partial DDL. Reconciliation must be explicit, reviewed, and recorded by the operator/owner.

## 5. Migration history consistency checks

WordPress options in the `nivas` database are authoritative for progress, but **never** for schema truth:

- `nivas_marketplace_db_version` (`Migrations::VERSION_OPTION`)
- `nivas_marketplace_migrations` (`Migrations::HISTORY_OPTION`, list of applied version strings)

Checks:
1. Version equals the highest entry in applied history (or `0.0.0` with empty history at baseline).
2. Every applied version has its expected tables, columns, indexes, and FKs present in `nivas_marketplace`.
3. No unrecorded `nivas_` table exists (indicates a partially applied or unrecorded migration).
4. Options are updated **only after** successful post-migration verification (`Migrations::run()`); never before or mid-DDL.
5. If options were updated but schema verification fails (or vice versa), treat as manual intervention: reconcile options only after schema is verified or restored, never drop schema objects to match options.

## 6. Verification before retry

Before every retry:
1. Run `SchemaInspector::inspect()` and `SchemaInspector::verify_against_spec()` (or `Migrations::schema_state()` + `detect_partial_failure()`).
2. Confirm zero unexpected `nivas_` tables and zero spec mismatches for already-applied versions.
3. Confirm `nivas_marketplace_db_version` and `nivas_marketplace_migrations` are consistent.
4. Confirm `nivas` WordPress tables (`wp_*`) and global `$wpdb` are untouched.
5. Only then re-run the idempotent migration. After completion, re-run full verification before recording the new version/history.

## 7. Absolute prohibitions

- **Never drop, truncate, or overwrite WordPress core or plugin tables** in `nivas` (`wp_users`, `wp_options`, etc.).
- **Never modify `wp-config.php`** from migration or recovery code; never log credentials, `AUTH_SALT`, or `NIVAS_PHONE_HASH_SECRET`.
- **Never use global `$wpdb`** for `nivas_marketplace` DDL/DML; always use `Connection::get()`.
- **Never assume transactional DDL** or rely on `ROLLBACK` after an implicit commit.
- **Never invent destructive automatic recovery**; `Migrations::run()` only detects and blocks.

## 8. Backup restore outline (operator-controlled)

If manual reconciliation is unsafe:
1. Stop writes and record the read-only inspection report.
2. Restore `nivas_marketplace` from the verified pre-migration backup (or drop/recreate only the isolated `nivas_marketplace` database if explicitly authorized by the owner — never any `nivas` table).
3. Restore the WordPress options row for `nivas_marketplace_db_version` / `nivas_marketplace_migrations` to the pre-migration values if needed.
4. Re-run read-only verification, confirm version `0.0.0` / `0` tables for a full rollback, then retry the migration only after the root cause is fixed.
