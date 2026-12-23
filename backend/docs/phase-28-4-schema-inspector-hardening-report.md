# Nivas Marketplace — Phase 28.4: SchemaInspector Verification Hardening Report

**Status:** Preparation/hardening only. No approved business schema changed. No production tables created. No migration executed. No `wp-config.php`, WordPress core, frontend, or Git commit/push.

**Reference:** `backend/docs/phase-28-3-schema-audit-report.md` (D1–D4).  
**Approved schema authority (unchanged):** `backend/docs/phase-27-database-schema-design.md` §3.1, §3.2.

## 1. Files changed

| File | Change |
|---|---|
| `backend/wordpress/wp-content/plugins/nivas-marketplace/includes/Database/SchemaInspector.php` | Added safe MySQL 5.7 type normalization; added generation-expression normalization; added STORED/VIRTUAL capture and verification; aggregated composite FK rows by constraint name + `ORDINAL_POSITION`; made FK name comparison conditional (only when spec provides `constraint_name`). |
| `backend/wordpress/wp-content/plugins/nivas-marketplace/tests/fixtures/expected-schema-0.1.0.php` | Made `pending_key` fixture exact for D2 by adding `generation_storage => 'STORED'` and canonical `generation_expression => "IF(status = 'pending', broker_user_id, NULL)"` (Phase 27 §3.2 meaning unchanged). |
| `backend/wordpress/wp-content/plugins/nivas-marketplace/tests/schema-inspection.php` | Builder now emits MySQL 5.7.24-style display-width integer types and STORED generated metadata; added D1–D4 regression cases. |
| `backend/docs/phase-28-4-schema-inspector-hardening-report.md` | This report. |

**Not changed:** Phase 27 approved schema, business table definitions, migration registry/version (`0.0.0`), `wp-config.php`, WordPress core tables, frontend.

## 2. D1 — MySQL 5.7 integer display-width normalization (Medium) — resolved

**Implementation (`SchemaInspector::normalize_mysql_type()`):**
- Normalizes only integer-family display widths: `tinyint|smallint|mediumint|int|integer|bigint` with optional `(<digits>)`.
- Preserves `unsigned` / `zerofill` suffixes (signedness preserved).
- Does **not** normalize non-integer types: `varchar(N)` length preserved, `decimal(P,S)` precision/scale preserved, `datetime(6)` precision preserved, `enum(...)` definitions preserved.
- Comparison uses normalized values on both expected and observed sides.

**Evidence (local MySQL 5.7.24):** `information_schema.COLUMNS.COLUMN_TYPE` reports `bigint(20) unsigned` / `bigint(20)`; fixture may use readable `bigint unsigned`. Verification now accepts equivalent MySQL 5.7 display-width forms without accepting signed/unsigned or length/precision/enum drift.

**Regression tests added:** display-width normalization (`bigint(20) unsigned`, `INT(10) UNSIGNED`, signed `bigint(20)`), varchar length preserved, decimal precision/scale preserved/mismatch detected, datetime precision preserved, enum preserved, signed-vs-unsigned mismatch detected, VARCHAR length mismatch detected, DATETIME precision mismatch detected, ENUM mismatch detected, DECIMAL precision/scale mismatch detected.

## 3. D2 — Generated column verification (Low) — resolved

**Implementation:**
- `SchemaInspector::load()` captures `generation_storage` (`STORED` / `VIRTUAL` / null) from `EXTRA`, plus existing `generated` and `generation_expression`.
- `verify_against_spec()` verifies, when specified by fixture: generated presence, exact storage mode (`STORED` vs `VIRTUAL`), and full generation expression comparison via `normalize_generation_expression()`.
- Expression normalization is semantic-safe for MySQL 5.7 information_schema formatting: lowercases, removes backticks/quotes/whitespace/charset introducers (`_utf8`, `_utf8mb4`, `_latin1`) and harmless parenthesis formatting differences; it does not execute SQL.

**`pending_key` (Phase 27 §3.2, unchanged):** `BIGINT UNSIGNED GENERATED ALWAYS AS (IF(status = 'pending', broker_user_id, NULL)) STORED` / nullable. Fixture now asserts `generation_storage='STORED'` and canonical expression `IF(status = 'pending', broker_user_id, NULL)`.

**Regression tests added:** generation expression mismatch detected (`pending` -> `approved`), STORED vs VIRTUAL mismatch detected, missing generated column detected.

## 4. D3 — Foreign-key constraint name verification (Low) — resolved with documented limitation

**Phase 27/28.2 status:** no explicit FK constraint name is specified for `nivas_broker_profile_change_request.broker_user_id -> nivas_broker_profile.broker_user_id` (only structure and rules are specified). No business requirement was invented.

**Implementation:**
- `SchemaInspector` verifies FK structure/rules independently of name by default: `columns`, `referenced_table`, `referenced_columns`, `on_delete`, `on_update`.
- `constraint_name` is compared only when the fixture/spec explicitly provides it. This supports a future owner-approved stable name without breaking current spec.
- Observed FK rows still capture `constraint_name` for diagnostics.

**Limitation (documented):** until Migration 0.1.0 SQL is written with an explicit approved/stable FK name, name-level drift cannot be asserted. Migration 0.1.0 should set an explicit deterministic FK name when approved.

**Regression tests added:** explicit FK name match passes; explicit FK name mismatch detected; omitted FK name still verifies structure/rules.

## 5. D4 — Composite foreign-key inspection (Low) — resolved

**Implementation:**
- `load()` groups `information_schema.KEY_COLUMN_USAGE` rows by `TABLE_NAME + CONSTRAINT_NAME`.
- Columns and referenced columns are placed by `ORDINAL_POSITION` and sorted before comparison.
- `ON DELETE` / `ON UPDATE` remain verified per grouped constraint.

**Regression tests added:** composite FK rows deliberately supplied out of order are grouped/sorted and pass; swapped composite FK column order is detected.

## 6. Remaining limitations (non-blocking for this phase)

- FK name remains unspecified by Phase 27 for 0.1.0 (D3 documented limitation); verify name only after owner approves an explicit name.
- `SchemaInspector` does not yet assert table engine/collation, column charset/collation, or index type beyond PRIMARY/unique/non-unique.
- Mismatch messages are coarse for some set comparisons (correctness preserved; diagnostics could be more granular).
- Cross-DB FK would be invisible because FK query is scoped to same schema by design (acceptable; cross-DB FKs are prohibited).
- Application invariants (phone canonicalization workflow, approval workflow, PII exposure rules) remain behavior-level checks, not information_schema checks.
- `Migrations::expected_tables()` / `expected_indexes()` remain empty because Migration 0.1.0 is not registered/executed (version remains `0.0.0`).

## 7. Exact test counts / results

| Command | Result |
|---|---|
| `C:\MAMP\bin\php\php8.2.14\php.exe -l` (all plugin `*.php`) | `LINTED=32 FAILED=0` |
| `php tests/run.php` | `TOTAL: 125 assertions passed, 0 failed` (10 cases PASS) |
| `php tests/schema-inspection.php` | `SCHEMA INSPECTION TOTAL: 72 assertions passed, 0 failed` |
| `php tests/wp-integration.php` | `INTEGRATION TOTAL: 31 assertions passed, 0 failed` |

## 8. Safety confirmations

- `nivas_marketplace` table count: **0** (MySQL 5.7.24; `wp_users.ID bigint(20) unsigned`; sql_mode unchanged).
- Migration version: **0.0.0** (`nivas_marketplace_migrations=[]`).
- Dedicated DB session timezone: `+00:00` (integration check). Global `$wpdb` DB remained `nivas` and was unchanged by inspector/integration checks.
- No secrets printed by tests/readiness output. No `wp-config.php` changes. No migration execution.

## 9. Git status

```text
## main...origin/main [ahead 1]
 M backend/wordpress/wp-content/plugins/nivas-marketplace/includes/Database/DedicatedWpdb.php
 M backend/wordpress/wp-content/plugins/nivas-marketplace/includes/Database/Migrations.php
?? backend/docs/
?? backend/wordpress/wp-content/plugins/nivas-marketplace/includes/Database/SchemaInspector.php
?? backend/wordpress/wp-content/plugins/nivas-marketplace/includes/Security/PhoneHashKeys.php
?? backend/wordpress/wp-content/plugins/nivas-marketplace/includes/Security/PhoneHasher.php
?? backend/wordpress/wp-content/plugins/nivas-marketplace/includes/Utils/
?? backend/wordpress/wp-content/plugins/nivas-marketplace/tests/
```
