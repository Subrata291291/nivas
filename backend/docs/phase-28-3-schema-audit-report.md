# Nivas Marketplace — Phase 28.3: Exact Schema Specification Audit (Read-Only)

**Status:** Read-only audit only. No Phase 27 design change, no fixture change, no production PHP implementation change, no SQL, no migration, no table creation, no `wp-config.php` change, no WordPress core/frontend change, no commit, no push.

**Audit date:** 2026-12-22 (local workspace).  
**Local MySQL reference:** MySQL 5.7.24 (`ONLY_FULL_GROUP_BY,STRICT_TRANS_TABLES,NO_ZERO_IN_DATE,NO_ZERO_DATE,ERROR_FOR_DIVISION_BY_ZERO,NO_AUTO_CREATE_USER,NO_ENGINE_SUBSTITUTION`).

## 1. Executive verdict

**MATCH WITH DOCUMENTED DEVIATIONS**

The Phase 28.2 expected schema doc and the Phase 28.2 machine-readable fixture accurately represent the Phase 27-approved business schema for the two in-scope tables (`nivas_broker_profile`, `nivas_broker_profile_change_request`) at the column/index/FK/enum/invariant level. No business-rule drift, no missing approved column, no missing approved index/unique/FK rule, and no cross-database FK was introduced.

Documented deviations / verification risks (no fixture/design change applied):
- **D1 (Medium, verification false-negative risk):** fixture column `type` strings use `bigint unsigned` / `int unsigned`, but MySQL 5.7.24 `information_schema.COLUMNS.COLUMN_TYPE` reports display-width forms (`bigint(20) unsigned`, `bigint(20)`; numeric default observed as string `'0'`). `SchemaInspector::verify_against_spec()` uses strict string equality, so a real MySQL 5.7.24 table created per Phase 27 can fail type verification even when correct.
- **D2 (Low):** fixture captures generated column presence via `generated => true` and `generation_expression_contains => 'pending'` but does not capture full `GENERATION_EXPRESSION` text, `STORED`/`VIRTUAL` storage mode, or engine/collation. `SchemaInspector` also does not enforce these.
- **D3 (Low):** FK constraint name is not specified in Phase 27/28.2/fixture and not checked by `SchemaInspector` (acceptable for 0.1.0; name should be fixed in migration SQL for deterministic inspection).
- **D4 (Low):** `SchemaInspector` does not aggregate composite FK rows by constraint ordinal; safe for current single-column FK but a blind spot for future composite FKs.

No `MISMATCH — OWNER DECISION REQUIRED` was found in approved schema meaning. D1 requires an owner-approved fixture/inspector normalization decision before Migration 0.1.0 verification is relied on.

## 2. Source documents and exact sections reviewed

| Source | Role | Exact sections reviewed |
|---|---|---|
| `backend/docs/phase-27-database-schema-design.md` | Owner-approved schema authority | §1.1 (baseline), §1.2 (DDL/recovery warning), §2 (naming/storage rules), §3.1 `nivas_broker_profile`, §3.2 `nivas_broker_profile_change_request`, §5 (PK/FK strategy), §6 (indexes/constraints incl. generated pending_key), §7.1 (email sync flow), §7.2 (globally unique broker phone), §16.3 (MySQL 5.7.24 checklist), §17 step 3 (Migration 0.1.0 scope) |
| `backend/docs/phase-28-migration-0.1.0-expected-schema.md` | Phase 28.2 design-only expected spec | §1 `nivas_broker_profile` (table, columns, PK/unique/indexes/FKs/enums/invariants), §2 `nivas_broker_profile_change_request` (table, columns, PK/unique/indexes/generated column/FK/enums/invariants), §3 Verification targets |
| `backend/wordpress/wp-content/plugins/nivas-marketplace/tests/fixtures/expected-schema-0.1.0.php` | Machine-readable spec fixture | Entire file: `migration`, `source`, both table definitions (`engine`, `columns`, `primary_key`, `unique_indexes`, `indexes`, `foreign_keys`, `logical_fks`) |
| `backend/wordpress/wp-content/plugins/nivas-marketplace/includes/Database/SchemaInspector.php` | Read-only verification capability | `inspect()`, `describe_table()`, `verify_against_spec()`, `load()` information_schema queries and comparison logic |
| `backend/wordpress/wp-content/plugins/nivas-marketplace/includes/Database/Migrations.php` | Migration safety context | Registry/expected-table/index behavior (`expected_tables()`/`expected_indexes()` empty, version `0.0.0`) |

## 3. Column-by-column comparison

Legend: **P27** = Phase 27 §3.1/§3.2. **P28.2** = `phase-28-migration-0.1.0-expected-schema.md`. **Fixture** = `expected-schema-0.1.0.php`. Verdict applies to schema meaning unless noted.

### 3.1 `nivas_broker_profile` (16 columns)

| # | Column (exact) | P27 type/null/default | P28.2 | Fixture | Verdict |
|---:|---|---|---|---|---|
| 1 | `broker_user_id` | `BIGINT UNSIGNED` / NO / — (PK, logical FK `wp_users.ID`) | same | `bigint unsigned`, `nullable=false`, `default=null`, `auto_increment=false`, `generated=false` | MATCH (type string normalization noted in D1) |
| 2 | `phone` | `VARCHAR(20)` / NO / — | same | `varchar(20)`, NO, null | MATCH |
| 3 | `email` | `VARCHAR(190)` / NO / — | same | `varchar(190)`, NO, null | MATCH |
| 4 | `agency_name` | `VARCHAR(190)` / NO / — | same | `varchar(190)`, NO, null | MATCH |
| 5 | `office_address` | `VARCHAR(500)` / NO / — | same | `varchar(500)`, NO, null | MATCH |
| 6 | `verification_status` | `ENUM('pending','verified','rejected','suspended')` / NO / `'pending'` | same | same enum string, default `pending` | MATCH |
| 7 | `verified_at` | `DATETIME(6)` / YES / `NULL` | same | `datetime(6)`, YES, null | MATCH |
| 8 | `verified_by_user_id` | `BIGINT UNSIGNED` / YES / `NULL` | same (logical FK) | `bigint unsigned`, YES, null | MATCH (D1 type normalization) |
| 9 | `account_status` | `ENUM('active','deactivated')` / NO / `'active'` | same | same | MATCH |
| 10 | `deactivated_at` | `DATETIME(6)` / YES / `NULL` | same | same | MATCH |
| 11 | `reactivated_at` | `DATETIME(6)` / YES / `NULL` | same | same | MATCH |
| 12 | `wp_email_sync_status` | `ENUM('not_required','pending','synced','failed','conflict')` / NO / `'not_required'` | same | same | MATCH |
| 13 | `wp_email_sync_attempts` | `INT UNSIGNED` / NO / `0` | same | `int unsigned`, NO, default `'0'` | MATCH in meaning; fixture uses `'0'` string to match MySQL information_schema default representation (D1) |
| 14 | `wp_email_sync_last_attempt_at` | `DATETIME(6)` / YES / `NULL` | same | same | MATCH |
| 15 | `created_at` | `DATETIME(6)` / NO / — | same | `datetime(6)`, NO, null | MATCH |
| 16 | `updated_at` | `DATETIME(6)` / NO / — | same | same | MATCH |

Column-set completeness: P28.2 and fixture contain exactly the 16 P27 columns, same names, same order. No missing/extra columns.

### 3.2 `nivas_broker_profile_change_request` (13 columns)

| # | Column (exact) | P27 type/null/default | P28.2 | Fixture | Verdict |
|---:|---|---|---|---|---|
| 1 | `id` | `BIGINT UNSIGNED` / NO / — PK AUTO_INCREMENT | same | `bigint unsigned`, NO, null, `auto_increment=true` | MATCH (D1 type normalization) |
| 2 | `broker_user_id` | `BIGINT UNSIGNED` / NO / — real FK to profile | same | same type/null/default, non-generated | MATCH |
| 3 | `requested_phone` | `VARCHAR(20)` / YES / `NULL` | same | same | MATCH |
| 4 | `requested_email` | `VARCHAR(190)` / YES / `NULL` | same | same | MATCH |
| 5 | `requested_agency_name` | `VARCHAR(190)` / YES / `NULL` | same | same | MATCH |
| 6 | `requested_office_address` | `VARCHAR(500)` / YES / `NULL` | same | same | MATCH |
| 7 | `status` | `ENUM('pending','approved','rejected')` / NO / `'pending'` | same | same | MATCH |
| 8 | `submitted_at` | `DATETIME(6)` / NO / — | same | same | MATCH |
| 9 | `decided_at` | `DATETIME(6)` / YES / `NULL` | same | same | MATCH |
| 10 | `decided_by_user_id` | `BIGINT UNSIGNED` / YES / `NULL` | same (logical FK) | same | MATCH |
| 11 | `rejection_reason` | `VARCHAR(500)` / YES / `NULL` | same | same | MATCH |
| 12 | `effective_at` | `DATETIME(6)` / YES / `NULL` | same | same | MATCH |
| 13 | `pending_key` | `BIGINT UNSIGNED GENERATED ALWAYS AS (IF(status = 'pending', broker_user_id, NULL)) STORED` / YES / — | same meaning, states STORED/generated/nullable | `bigint unsigned`, YES, null, `generated=true`, `generation_expression_contains='pending'` | MATCH in meaning; **D2** fixture omits full expression/STORED marker |

Column-set completeness: exactly 13 P27 columns, same names, same order. No missing/extra columns.

## 4. Index-by-index comparison

### 4.1 `nivas_broker_profile`

| Index | P27 | P28.2 | Fixture | Verdict |
|---|---|---|---|---|
| Primary key | `PRIMARY KEY (broker_user_id)` (natural PK) | `(broker_user_id)`, no AUTO_INCREMENT | `primary_key => ['broker_user_id']` | EXACT MATCH |
| Unique | `UNIQUE KEY uq_broker_phone (phone)` | `uq_broker_phone (phone)` | `'uq_broker_phone' => ['phone']` | EXACT MATCH |
| Ordinary | `KEY idx_broker_status (account_status, verification_status)` | same name/order | `'idx_broker_status' => ['account_status','verification_status']` | EXACT MATCH |
| Ordinary | `KEY idx_broker_email_sync (wp_email_sync_status)` | same | `'idx_broker_email_sync' => ['wp_email_sync_status']` | EXACT MATCH |

No missing/extra indexes.

### 4.2 `nivas_broker_profile_change_request`

| Index | P27 | P28.2 | Fixture | Verdict |
|---|---|---|---|---|
| Primary key | `PRIMARY KEY (id)` AUTO_INCREMENT | `(id)` AUTO_INCREMENT | `primary_key => ['id']` | EXACT MATCH |
| Unique | `UNIQUE KEY uq_profile_change_one_pending (pending_key)` (generated-column unique; one pending per broker) | same | `'uq_profile_change_one_pending' => ['pending_key']` | EXACT MATCH |
| Ordinary | `KEY idx_profile_change_broker_status (broker_user_id, status)` | same order | same | EXACT MATCH |
| Ordinary | `KEY idx_profile_change_status_submitted (status, submitted_at)` | same order | same | EXACT MATCH |

No missing/extra indexes.

## 5. Foreign-key comparison

| FK scope | P27 | P28.2 | Fixture | Verdict |
|---|---|---|---|---|
| `nivas_broker_profile.broker_user_id -> wp_users.ID` | Logical cross-DB reference only; no cross-DB constraint | "no real FKs; logical FK ... validated in PHP" | `foreign_keys => []`, `logical_fks` notes logical ref | EXACT MATCH |
| `nivas_broker_profile.verified_by_user_id -> wp_users.ID` | Logical cross-DB reference only | logical FK noted | logical FK noted | EXACT MATCH |
| `nivas_broker_profile_change_request.broker_user_id -> nivas_broker_profile.broker_user_id` | Real FK, `ON DELETE CASCADE`, `ON UPDATE CASCADE` | same; only approved CASCADE in Phase 27 | `columns=['broker_user_id']`, `referenced_table='nivas_broker_profile'`, `referenced_columns=['broker_user_id']`, `on_delete='CASCADE'`, `on_update='CASCADE'` | EXACT MATCH |
| `nivas_broker_profile_change_request.decided_by_user_id -> wp_users.ID` | Logical cross-DB reference only | logical FK noted | logical FK noted | EXACT MATCH |
| FK constraint name | Not specified by P27 | Not specified | Not represented | DOCUMENTED DEVIATION (D3): name unspecified; migration SQL must choose a stable explicit name for deterministic inspection |

No cross-database FK present or proposed.

## 6. Enum comparison

| Table.column | P27 values/default | P28.2 | Fixture | Verdict |
|---|---|---|---|---|
| `nivas_broker_profile.verification_status` | `ENUM('pending','verified','rejected','suspended')`, default `'pending'` | same | same | EXACT MATCH |
| `nivas_broker_profile.account_status` | `ENUM('active','deactivated')`, default `'active'` | same | same | EXACT MATCH |
| `nivas_broker_profile.wp_email_sync_status` | `ENUM('not_required','pending','synced','failed','conflict')`, default `'not_required'` | same | same | EXACT MATCH |
| `nivas_broker_profile_change_request.status` | `ENUM('pending','approved','rejected')`, default `'pending'` | same | same | EXACT MATCH |

Enum order/labels/defaults match exactly.

## 7. Application-invariant comparison

| P27 invariant (source) | P28.2 expected spec | Fixture/machine-check coverage | Verdict |
|---|---|---|---|
| Broker phone canonicalized E.164 (+91 documented assumption), never public (§3.1, §7.2) | Stated in column notes + invariants | Not machine-verifiable by schema fixture (data/behavior invariant) | MATCH (doc); verification gap noted in §9 |
| Globally unique approved broker phone is final DB authority (`uq_broker_phone`) (§3.1, §5, §7.2) | PK/unique/index + invariant stated | `uq_broker_phone` represented and checked | MATCH |
| `requested_phone` never replaces approved phone until Admin approval; uniqueness checked before approval (§3.2, §7.2) | Stated | Not machine-verifiable by schema fixture | MATCH (doc) |
| Broker verification/account states as approved enums (§3.1) | Enum definitions exact | Enum strings checked | MATCH |
| Profile-change approval workflow: pending request, old values remain effective, new values effective only after Admin approval, broker cannot view history (§3.2, §7.1, §7.2) | Stated in purpose/invariants | Not machine-verifiable by schema fixture | MATCH (doc) |
| One pending profile-change request per broker (§3.2, §6) | `pending_key` STORED generated + `uq_profile_change_one_pending` | Index and generated-column presence/expression-contains checked; STORED/full expression not strictly checked | MATCH with D2 |
| Sensitive fields remain pending until Admin approval; only changed fields submitted; at least one requested field non-null (§3.2, §7.1) | Stated | Not machine-verifiable by schema fixture | MATCH (doc) |
| Decision/effective timestamp rules (`decided_at`/`decided_by_user_id` on approved/rejected; `effective_at` only on approved) (§3.2) | Stated | Not machine-verifiable by schema fixture | MATCH (doc) |
| Email sync is best-effort, non-transactional cross-DB; no PII in sync status fields; conflict/pending/failed states (§3.1, §7.1) | Stated | Status enum/default checked; workflow not machine-verifiable | MATCH (doc) |
| No cross-DB FK to `wp_users`; no WP auth/password duplication (§3.1, §5) | Explicit | `foreign_keys` empty for profile; only one intra-DB FK for change request; logical_fks informational | MATCH |
| No hard-delete/deletion-policy invention (§3.1, §3.2) | Deferred noted | N/A | MATCH |

## 8. MySQL 5.7.24 compatibility findings

| Item | Assessment (MySQL 5.7.24 reference) | Evidence/risk |
|---|---|---|
| `DATETIME(6)` | Compatible (MySQL 5.6.4+) | Used throughout both tables; no `CURRENT_TIMESTAMP(6)` default. |
| `ENUM` definitions | Compatible | All four enums use static literal lists; defaults match enum members. |
| `BIGINT UNSIGNED` / `INT UNSIGNED` | Compatible | `wp_users.ID` is `bigint(20) unsigned` locally (observed). **D1:** 5.7.24 information_schema reports display width (`bigint(20) unsigned`, likely `int(10) unsigned`), while fixture expects `bigint unsigned`/`int unsigned`. |
| Generated STORED column (`pending_key`) | Compatible in MySQL 5.7+ (generated columns supported; stored generated columns can be indexed) | Expression is deterministic `IF(status='pending', broker_user_id, NULL)`. Local server is 5.7.24. |
| Unique index on generated column (`uq_profile_change_one_pending`) | Compatible in MySQL 5.7+ | Must be validated on real migration; fixture/inspector currently only check name/columns/presence and expression contains `pending`. |
| Foreign keys (InnoDB) | Compatible | Single FK: `nivas_broker_profile_change_request.broker_user_id` -> `nivas_broker_profile.broker_user_id`, both `BIGINT UNSIGNED`, same DB, `ON DELETE CASCADE ON UPDATE CASCADE`. No cross-DB FK. |
| Index lengths | No risk identified | All indexed columns are integer/short varchar/enum/datetime; no long TEXT/BLOB prefix index. |
| `CHECK` constraints | Not enforced before 8.0.16 | Phase 27/28.2 correctly treat CHECK-style rules as application-enforced invariants. |
| DDL transactional safety | Not supported for DDL | Correctly documented in Phase 27 §1.2 and runbook; `Migrations.php` has no DDL transaction wrapper. |
| `utf8mb4` / collation | Compatible | No `ascii_bin` hash columns in 0.1.0; future hash columns already planned. Engine/collation not asserted by inspector. |

## 9. SchemaInspector blind spots

`SchemaInspector` is read-only and safe (parameterized `information_schema` SELECTs, `nivas_` table-name guard, no DDL/DML/`SELECT *` on PII tables). Verification blind spots:

1. **Type display-width normalization (D1, important):** compares `COLUMN_TYPE` by strict equality to fixture string. MySQL 5.7.24 reports `bigint(20) unsigned` / `int(10) unsigned`; fixture expects `bigint unsigned` / `int unsigned` — false negative risk on real migration.
2. **Generated-column storage mode not checked:** does not verify `STORED` vs `VIRTUAL` (only `generated` boolean / expression presence).
3. **Generated expression too loose:** fixture uses `generation_expression_contains => 'pending'`; inspector uses substring check. Would not catch wrong but `pending`-containing expression.
4. **Engine/collation not verified:** collects `ENGINE`/`TABLE_COLLATION` but `verify_against_spec()` ignores them; fixture's `engine` field is unused.
5. **Column charset/collation not inspected:** no `CHARACTER_SET_NAME`/`COLLATION_NAME` checks (relevant for future `ascii_bin` hash columns).
6. **FK constraint name not compared:** acceptable now; unnamed/unstable names reduce diagnostics.
7. **Composite FK aggregation missing:** `load()` emits one FK entry per `KEY_COLUMN_USAGE` row (single-column arrays) and comparison loops by position/count; a multi-column FK would be misrepresented. No impact for current single-column FK.
8. **Cross-DB FK invisibility:** FK query filters `REFERENCED_TABLE_SCHEMA = %s` (same DB) so a cross-DB FK would not be reported. Low risk because creation is prohibited and out of scope.
9. **Unexpected columns/indexes reporting is coarse:** reports "column set differs" / "unique indexes mismatch" but not which specific extra/missing item (diagnostic quality gap, not correctness gap).
10. **No check for extra observed columns outside expected set beyond key mismatch:** actually key mismatch catches it, but no explicit "unexpected column name" message.
11. **No table-level comment/storage/row_format checks:** not required by P27.
12. **No application-invariant verification:** phone canonicalization, approval workflow, PII non-exposure, and email-sync behavior are outside schema metadata.
13. **`Migrations::expected_tables()` / `expected_indexes()` remain empty:** `Migrations::run()`/status would not enforce 0.1.0 expected tables unless updated in a future approved phase (currently correct because no migration is registered).

## 10. Mismatches and severity

| ID | Severity | Item | Source A (P27) | Source B (P28.2/fixture/inspector) | Impact |
|---|---|---|---|---|---|
| D1 | **Medium** | Integer display-width type representation | `BIGINT UNSIGNED` / `INT UNSIGNED` (§3.1/3.2) | Fixture expects `bigint unsigned` / `int unsigned`; MySQL 5.7.24 reports `bigint(20) unsigned` / `int(10) unsigned` (local observation). `SchemaInspector` strict string compare. | Real migration verification can fail despite correct schema. Blocks confidence in automated 0.1.0 verification until normalized. |
| D2 | **Low** | Generated-column strictness | `GENERATED ALWAYS AS (IF(status = 'pending', broker_user_id, NULL)) STORED` | Fixture stores only `generated=true` + `generation_expression_contains='pending'`; inspector checks boolean/substring only. | Wrong expression containing `pending` or VIRTUAL storage could pass fixture check. |
| D3 | **Low** | FK constraint name unspecified | FK rule specified, name not specified | Fixture/inspector do not carry/check name | Minor diagnostic nondeterminism; easy to fix in migration SQL. |
| D4 | **Low** | Composite FK aggregation | No composite FK in 0.1.0 | `load()`/comparison assume one row per FK entry | Future composite FKs would be misverified. |

No High/Critical schema-meaning mismatch found.

## 11. Recommended corrections (smallest safe options)

No changes applied. Owner approval required before changing fixture or inspector.

1. **D1 (recommended before Migration 0.1.0):** normalize integer type comparison in `SchemaInspector` (e.g., accept `bigint(20) unsigned` as equivalent to `bigint unsigned` for MySQL 5.7 display-width forms) **or** update fixture type strings to MySQL 5.7.24 `information_schema` canonical forms (`bigint(20) unsigned`, `int(10) unsigned`) and document the rule. Prefer inspector normalization so the fixture stays readable and MySQL-version-stable.
2. **D2:** extend fixture with `generation_storage => 'STORED'` (or equivalent) and a stricter normalized expression expectation; extend inspector to assert STORED and normalized expression.
3. **D3:** when writing Migration 0.1.0 SQL (future approved phase), assign explicit FK name (e.g. `fk_profile_change_broker_user_id`) and add it to fixture/inspector.
4. **D4:** aggregate FK rows by `CONSTRAINT_NAME` + `ORDINAL_POSITION` before comparison (small refactor; no behavior change for 0.1.0).
5. **Optional hardening:** have inspector assert engine=`InnoDB` and expected table collation/charset where specified; report unexpected column/index names explicitly.

## 12. Final readiness decision

**MATCH WITH DOCUMENTED DEVIATIONS — conditionally ready for Migration 0.1.0 design review, not yet for automated real-schema verification signoff.**

Readiness conditions before executing Migration 0.1.0:
- Owner approves D1 handling (inspector normalization or fixture type canonicalization) so real MySQL 5.7.24 verification is trustworthy.
- Owner provisions `NIVAS_PHONE_HASH_SECRET` (already verified locally as configured/readable in this environment; keep outside source control).
- Migration 0.1.0 SQL/registration remains uncreated until owner approval; keep version `0.0.0` and `nivas_marketplace` empty.
- Migration must use explicit names for PK/unique/index/FK objects matching the spec and preserve MySQL 5.7 DDL recovery rules.

## 13. Final verification (read-only)

- **PHP lint status:** `LINTED=32 FAILED=0` (`C:\MAMP\bin\php\php8.2.14\php.exe -l` over all plugin PHP files).
- **Existing unit test results:** `tests/run.php` — `TOTAL: 125 assertions passed, 0 failed` (10 cases PASS).
- **Existing schema fixture test results:** `tests/schema-inspection.php` — `SCHEMA INSPECTION TOTAL: 49 assertions passed, 0 failed`.
- **Existing WordPress integration results:** `tests/wp-integration.php` — `INTEGRATION TOTAL: 31 assertions passed, 0 failed`.
- **Marketplace database table count:** `nivas_marketplace_table_count=0` (MySQL 5.7.24, `wp_users.ID bigint(20) unsigned`, sql_mode unchanged).
- **Migration version:** `0.0.0` (`nivas_marketplace_migrations=[]`, dedicated TZ `+00:00`, global `$wpdb` DB `nivas`).
- **Git status:** `## main...origin/main [ahead 1]` with pre-existing modified/untracked Phase 28.1/28.2 prep files (`includes/Database/DedicatedWpdb.php`, `includes/Database/Migrations.php`, and untracked `backend/docs/`, `includes/Database/SchemaInspector.php`, `includes/Security/PhoneHashKeys.php`, `includes/Security/PhoneHasher.php`, `includes/Utils/`, `tests/`). No commit/push; no fixture/production implementation/design changed by this audit.
