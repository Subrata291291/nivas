# Phase 31 — Migration 0.2.0 Listing Schema & Recovery Plan (Planning Only)

**Status:** Planning only. No DDL executed. No schema/code/tests modified.  
**Date:** 2026-12-22 (local)  
**Environment:** Local MAMP / MySQL 5.7.24 / PHP 8.2.14  
**Target migration:** `0.2.0` (planned only)  
**Current DB state:** `0.1.0` applied and verified (see §3)

## 1. Executive summary

This phase plans Migration `0.2.0` for the next marketplace-owned tables: `nivas_listing` and `nivas_listing_revision`, using Phase 27 as the single source of truth. No live DDL was executed and no implementation files were changed.

Planning conclusions:
- The Phase 27 listing/revision schemas are extractable, but several fields are explicitly **[Assumption]** / **[Deferred]** (property type vocabulary, approximate map cell format, price nullability/currency convention, details_json keys, renewal extension base/behavior, listing hard-delete policy). These do not block schema planning, but some block final business behavior.
- The proposed 0.2.0 DDL is mostly MySQL 5.7.24-compatible (InnoDB, BIGINT UNSIGNED, VARCHAR/TEXT/JSON/DATETIME(6), FKs, composite indexes). Two concrete 5.7 compatibility/consistency issues must be resolved before implementation: (1) `nivas_listing_revision.pending_key` is written in Phase 27 as `INT UNSIGNED` but references `listing_id` (`BIGINT UNSIGNED`) and should be `BIGINT UNSIGNED` for type consistency with the established 0.1.0 pattern; (2) `idx_revision_listing (listing_id, submitted_at DESC)` uses `DESC`, which MySQL 5.7 parses but ignores for InnoDB index storage.
- The existing migration architecture (dedicated `wpdb`, explicit run, schema inspector, post-verification before version/history update, no activation DDL) can be reused, but implementation will require a new `Migration_0_2_0` class, cumulative expected-schema fixture/verification updates, registry/version handling for multiple migrations, and a narrow 0.2.0 recovery path. Existing 0.1.0 tables must remain untouched.
- **Implementation readiness verdict:** **READY FOR IMPLEMENTATION PLANNING REVIEW, NOT READY FOR BLIND EXECUTION.** Owner review is required for the unresolved decisions below (especially revision `pending_key` type consistency and DESC index handling), then implementation can proceed as an explicit, isolated, backup-gated phase.

## 2. Source documents and sections inspected

### Phase 27 (source of truth)
`backend/docs/phase-27-database-schema-design.md`
- §1.1-1.3 scope/constraints/DDL safety
- §2 table inventory (includes `nivas_listing`, `nivas_listing_revision`)
- §3.3 `nivas_listing` (lines inspected around 148-189)
- §3.4 `nivas_listing_revision` (lines inspected around 189-230)
- §4 relationships / ER diagram
- §5 primary and foreign key strategy
- §6 unique constraints and indexes
- §7 broker account lifecycle (visibility/reactivation rules affecting listing exposure)
- §8.1 renewal/expiration (deferred)
- §15 unresolved business decisions
- §16 assumptions/risks
- §16.3 MySQL 5.7.24 checklist
- §17 implementation order (step 4 references Migration 0.2.0)

### Phase 28/30 implementation artifacts (read-only)
- `backend/docs/phase-28-migration-0.1.0-expected-schema.md`
- `backend/docs/phase-28-migration-foundation-implementation-report.md`
- `backend/docs/phase-28-migration-recovery-runbook.md`
- `backend/docs/phase-28-4-schema-verification-hardening-report.md`
- `backend/docs/phase-29-migration-0.1.0-implementation-report.md`
- `backend/docs/phase-30-1-partial-migration-recovery-report.md`
- `backend/docs/phase-30-2-mysql57-recovery-implementation-report.md`
- `backend/docs/phase-30-3-local-recovery-execution-report.md`

### Code inspected (read-only)
- `backend/wordpress/wp-content/plugins/nivas-marketplace/includes/Database/Migration_0_1_0.php`
- `backend/wordpress/wp-content/plugins/nivas-marketplace/includes/Database/Migrations.php`
- `backend/wordpress/wp-content/plugins/nivas-marketplace/includes/Database/SchemaInspector.php`
- `backend/wordpress/wp-content/plugins/nivas-marketplace/includes/Database/Connection.php` (prior context)
- `backend/wordpress/wp-content/plugins/nivas-marketplace/includes/Database/DedicatedWpdb.php` (prior context)
- `backend/wordpress/wp-content/plugins/nivas-marketplace/tests/fixtures/expected-schema-0.1.0.php`
- `backend/wordpress/wp-content/plugins/nivas-marketplace/tests/migration-0.1.0.php`
- `backend/wordpress/wp-content/plugins/nivas-marketplace/tests/schema-inspection.php`
- `backend/wordpress/wp-content/plugins/nivas-marketplace/tests/phase-30-2-recovery.php`

## 3. Current database verification (READ ONLY)

Read-only WP-loaded inspection performed (no DDL, no migration run):

| Check | Result |
|---|---|
| Global `$wpdb` DB | `nivas` |
| Dedicated marketplace DB | `nivas_marketplace` |
| MySQL version | `5.7.24` |
| Dedicated session timezone | `+00:00` |
| Migration version option | `0.1.0` |
| Migration history option | `["0.1.0"]` |
| Marketplace tables | `nivas_broker_profile`, `nivas_broker_profile_change_request` (count 2) |
| Full 0.1.0 SchemaInspector verification | `ok=true`, `checked_tables=2`, no missing/unexpected/mismatches |

Existing 0.1.0 table verification (SchemaInspector against expected schema): columns/types/nullability/defaults/PK/unique indexes/ordinary indexes/FK/collation/engine/generated-column rules matched. No discrepancies found.

## 4. Exact `nivas_listing` schema (from Phase 27 §3.3)

**Source:** Phase 27 §3.3. Business semantics preserved as documented.

| Column | MySQL type | Null | Default | Notes / classification |
|---|---|---:|---|---|
| `id` | `BIGINT UNSIGNED` AUTO_INCREMENT | NO | — | PK **[Approved design]** |
| `broker_user_id` | `BIGINT UNSIGNED` | NO | — | Real FK -> `nivas_broker_profile.broker_user_id` (`ON DELETE RESTRICT`, `ON UPDATE CASCADE`) **[Approved]** |
| `title` | `VARCHAR(190)` | NO | — | Public headline |
| `description` | `TEXT` | NO | — | Public description |
| `property_type` | `VARCHAR(60)` | NO | — | Controlled vocabulary **[Assumption]**; enum values unresolved |
| `city` | `VARCHAR(100)` | NO | — | Indexed search field **[Approved]** |
| `area_locality` | `VARCHAR(150)` | NO | — | Area/locality **[Approved]** |
| `approx_map_cell` | `VARCHAR(32)` | NO | — | Coarse geohash/grid/zone token **[Assumption]**; never exact coordinates |
| `price_minor_units` | `BIGINT UNSIGNED` | YES | `NULL` | Integer minor units if price published; nullability **[Assumption]** |
| `currency_code` | `CHAR(3)` | NO | `'INR'` | ISO 4217; value **[Assumption]** |
| `details_json` | `JSON` | YES | `NULL` | Non-indexed details; keys **[Assumption]** |
| `moderation_status` | `ENUM('pending','approved','rejected')` | NO | `'pending'` | Initial/admin approval status **[Approved]** |
| `moderation_decided_at` | `DATETIME(6)` | YES | `NULL` | Decision timestamp |
| `moderation_decided_by_user_id` | `BIGINT UNSIGNED` | YES | `NULL` | Logical FK -> `wp_users.ID` (no cross-DB FK) |
| `moderation_rejection_reason` | `VARCHAR(500)` | YES | `NULL` | Optional **[Approved]** |
| `publication_status` | `ENUM('unpublished','published','withdrawn')` | NO | `'unpublished'` | Publication lifecycle **[Approved]** |
| `published_at` | `DATETIME(6)` | YES | `NULL` | Original publication timestamp; never changed by renewal **[Approved]** |
| `expires_at` | `DATETIME(6)` | YES | `NULL` | Initial `published_at + 720 HOUR`; renewal extension base **[Deferred]** |
| `renewal_count` | `INT UNSIGNED` | NO | `0` | Cumulative approved 30-day renewals **[Proposed safeguard]** |
| `last_renewed_at` | `DATETIME(6)` | YES | `NULL` | Last renewal timestamp **[Approved]** |
| `created_at` | `DATETIME(6)` | NO | — | UTC |
| `updated_at` | `DATETIME(6)` | NO | — | UTC |

**Keys/indexes (Phase 27 §3.3 / §6):**
- PRIMARY KEY (`id`)
- KEY `idx_listing_broker` (`broker_user_id`)
- KEY `idx_listing_public` (`publication_status`, `moderation_status`, `expires_at`)
- KEY `idx_listing_city_area` (`city`, `area_locality`)
- KEY `idx_listing_property_type` (`property_type`)
- KEY `idx_listing_published_at` (`published_at`)

**Foreign keys:**
- `broker_user_id` -> `nivas_broker_profile.broker_user_id` (`ON DELETE RESTRICT`, `ON UPDATE CASCADE`) (real intra-DB FK)

**Constraints/notes:**
- No unique business-natural key (duplicates are report category, not DB uniqueness).
- No exact address / exact coordinates columns (approved exclusion).
- Public reads use this table only; pending edits never modify it (application invariant).

## 5. Exact `nivas_listing_revision` schema (from Phase 27 §3.4)

| Column | MySQL type | Null | Default | Notes / classification |
|---|---|---:|---|---|
| `id` | `BIGINT UNSIGNED` AUTO_INCREMENT | NO | — | PK |
| `listing_id` | `BIGINT UNSIGNED` | NO | — | Real FK -> `nivas_listing.id` (`ON DELETE RESTRICT`, `ON UPDATE CASCADE`) **[Proposed safeguard]** |
| `submitted_by_user_id` | `BIGINT UNSIGNED` | NO | — | Logical FK -> `wp_users.ID` |
| `revision_payload` | `JSON` | NO | — | Full snapshot of editable listing fields only; excludes `published_at`, `expires_at`, `broker_user_id`, statuses (application invariant) |
| `revision_notes` | `VARCHAR(500)` | YES | `NULL` | Optional broker note |
| `status` | `ENUM('pending','approved','rejected')` | NO | `'pending'` | Review status **[Approved]** |
| `submitted_at` | `DATETIME(6)` | NO | — | UTC |
| `decided_at` | `DATETIME(6)` | YES | `NULL` | Admin decision timestamp **[Approved]** |
| `decided_by_user_id` | `BIGINT UNSIGNED` | YES | `NULL` | Logical FK -> `wp_users.ID` |
| `rejection_reason` | `VARCHAR(500)` | YES | `NULL` | Optional **[Approved]** |
| `pending_key` | **Phase 27 text:** `INT UNSIGNED GENERATED ALWAYS AS (IF(status = 'pending', listing_id, NULL)) VIRTUAL` | YES | — | Enforces one pending revision per listing. **Type consistency issue:** references BIGINT `listing_id`; 0.1.0 pattern used BIGINT UNSIGNED. Recommend `BIGINT UNSIGNED` before implementation (**owner confirmation required**). |

**Keys/indexes (Phase 27 §3.4 / §6):**
- PRIMARY KEY (`id`)
- UNIQUE KEY `uq_listing_one_pending` (`pending_key`)
- KEY `idx_revision_listing` (`listing_id`, `submitted_at` DESC)  *(DESC parsed/ignored by MySQL 5.7 InnoDB; see compatibility)*
- KEY `idx_revision_status_submitted` (`status`, `submitted_at`)

**Foreign keys:**
- `listing_id` -> `nivas_listing.id` (`ON DELETE RESTRICT`, `ON UPDATE CASCADE`) **[Proposed safeguard]**

**Application invariants (must be preserved in future service layer, not DB):**
- Initial listing submission does not create revision row.
- Revision rows exist only for post-approval edits.
- Approved revision applies payload to `nivas_listing` without touching `published_at`, `expires_at`, `renewal_count`, `broker_user_id`.
- Rejected revisions never replace approved data.

## 6. Relationship and foreign key diagram

```mermaid
erDiagram
    WP_USERS {
        bigint_unsigned ID PK "nivas.wp_users - external logical reference only"
    }

    NIVAS_BROKER_PROFILE {
        bigint_unsigned broker_user_id PK
        varchar_20 phone UK
    }

    NIVAS_LISTING {
        bigint_unsigned id PK
        bigint_unsigned broker_user_id FK
        enum moderation_status
        enum publication_status
        datetime_6 published_at
        datetime_6 expires_at
        int_unsigned renewal_count
    }

    NIVAS_LISTING_REVISION {
        bigint_unsigned id PK
        bigint_unsigned listing_id FK
        bigint_unsigned submitted_by_user_id "logical WP user ref"
        json revision_payload
        enum status
        datetime_6 submitted_at
        datetime_6 decided_at
        bigint_unsigned decided_by_user_id "logical WP user ref"
        bigint_unsigned pending_key_virtual UK_nullable "proposed type consistency fix"
    }

    WP_USERS ||..o{ NIVAS_BROKER_PROFILE : "logical owner (no DB FK)"
    WP_USERS ||..o{ NIVAS_LISTING_REVISION : "logical submitter/decider (no DB FK)"
    NIVAS_BROKER_PROFILE ||--o{ NIVAS_LISTING : "broker_user_id ON DELETE RESTRICT ON UPDATE CASCADE"
    NIVAS_LISTING ||--o{ NIVAS_LISTING_REVISION : "listing_id ON DELETE RESTRICT ON UPDATE CASCADE"
```

Relationship notes:
- `nivas_listing.broker_user_id` is a real FK to existing 0.1.0 table `nivas_broker_profile`.
- `nivas_listing_revision.listing_id` is a real FK to `nivas_listing` (same migration, created after listing).
- No cross-database FKs to `nivas.wp_users`.
- No inquiry/report tables included in 0.2.0.

## 7. MySQL 5.7.24 compatibility audit

| Area | Finding | Affected column/constraint | Recommendation (smallest schema-preserving) | Impact |
|---|---|---|---|---|
| JSON columns | MySQL 5.7.24 supports `JSON` (5.7.8+). | `nivas_listing.details_json`, `nivas_listing_revision.revision_payload` | Keep JSON; enforce allowed keys/size/excluded lifecycle fields in PHP. | None to schema; app validation required. |
| DATETIME(6) | Supported in MySQL 5.7. | all timestamps | Keep as specified. | None. |
| ENUM | Supported. | moderation/publication/revision status | Keep as specified. | None. |
| Generated column + unique + FK (revision pending_key) | MySQL 5.7 supports generated columns; 0.1.0 proved STORED + FK on referenced column can fail on 5.7.24. Phase 27 already marks revision pending_key as VIRTUAL. | `nivas_listing_revision.pending_key`, `uq_listing_one_pending`, FK `listing_id` | Use **VIRTUAL** (already specified). Do not use STORED. | No business impact. |
| Generated column type mismatch (revision pending_key) | Phase 27 says `INT UNSIGNED` but references `listing_id` BIGINT UNSIGNED. Type mismatch is risky/confusing and inconsistent with 0.1.0 (`BIGINT UNSIGNED`). | `nivas_listing_revision.pending_key` | Use `BIGINT UNSIGNED` generated column to match `listing_id`. | Schema-preserving; avoids truncation/type mismatch. Requires owner confirmation (doc inconsistency). |
| DESC in index definition | MySQL 5.7 parses `DESC` but ignores it for InnoDB indexes (ascending storage). MySQL 8.0 supports descending indexes. | `idx_revision_listing (listing_id, submitted_at DESC)` | In 0.2.0 DDL, declare `(listing_id, submitted_at)` (or include DESC but document ignored on 5.7). Verification/spec must match actual 5.7 behavior. | No functional uniqueness/data impact; minor read-ordering/index nuance only. |
| FK RESTRICT | Supported by InnoDB/MySQL 5.7. | listing broker FK, revision listing FK | Keep RESTRICT/CASCADE as approved. | None. |
| Composite indexes | Supported. | `idx_listing_public`, `idx_listing_city_area`, `idx_revision_listing`, `idx_revision_status_submitted` | Keep order exactly as specified. | None. |
| Charset/collation | utf8mb4 / utf8mb4_unicode_520_ci already used in 0.1.0. | all tables | Keep same charset/collation. | None. |
| Implicit DDL commits | CREATE TABLE causes implicit commit in MySQL 5.7. | migration runner | No transaction wrapper; explicit preflight, post-verify, version/history update only after success. | Recovery complexity; already handled by architecture. |
| JSON defaults | JSON columns nullable default NULL is acceptable; no complex JSON default required. | `details_json` | Use `NULL` default as specified. | None. |
| No CHECK constraints relied on | 5.7 ignores CHECK. | status/enum/business rules | Enforce in PHP services; enums provide narrow DB constraint. | None. |

## 8. Migration 0.2.0 architecture (planned)

### Planned code components (implementation phase only)
- New class: `includes/Database/Migration_0_2_0.php` (same pattern as 0.1.0).
- Update `Migrations::registry()` to register `0.2.0` after `0.1.0`.
- Update `Migrations::expected_tables()/expected_indexes()` / schema state to be cumulative for all registered/applied-relevant schema (not 0.1.0-only) so status/recovery/preflight remain correct.
- Update/extend expected schema fixture strategy:
  - Option A (preferred): new cumulative fixture `expected-schema-0.2.0.php` containing 0.1.0 + 0.2.0 tables.
  - Option B: versioned fixtures plus cumulative verification helper.
- Update SchemaInspector verification call path to verify cumulative schema for latest target version.
- Extend recovery planner to support narrow 0.2.0 partial states (without breaking 0.1.0 recovery protections).

### Execution rules (must preserve)
- Dedicated `DedicatedWpdb` connection only; no global `$wpdb` for marketplace DDL.
- `SET time_zone = '+00:00'` on dedicated connection before migration-sensitive work.
- Prepared SQL for values; safe hardcoded identifiers only.
- Explicit execution only (`Migrations::run(true)` opt-in). No activation/bootstrap DDL.
- Preflight schema inspection before DDL.
- Post-DDL SchemaInspector verification before version/history update.
- Version/history update only after successful full verification.
- No destructive cleanup.

### Proposed DDL order (0.2.0)
1. Create `nivas_listing` (depends on existing `nivas_broker_profile`).
2. Create `nivas_listing_revision` (depends on `nivas_listing`).

Rationale: FK dependency order.

## 9. Recovery strategy (planned)

All states assume current starting point is verified 0.1.0 unless stated otherwise. Recovery remains explicit and narrow.

### State A — both 0.2.0 tables absent
- **Eligible:** yes (normal 0.2.0 apply path), only with explicit opt-in and 0.1.0 verified present.
- **Preflight:** DB identity/TZ; version/history = `0.1.0`/`["0.1.0"]`; 0.1.0 tables exist and verify exactly; no unexpected tables; both 0.2.0 tables absent.
- **Permitted DDL:** CREATE TABLE `nivas_listing`, then CREATE TABLE `nivas_listing_revision`.
- **Post-verification:** cumulative 0.2.0 spec verifies; no missing/unexpected/mismatches.
- **Stop conditions:** any preflight mismatch; any DDL error; post-verify failure => do not write history.

### State B — `nivas_listing` exists and is valid, `nivas_listing_revision` missing
- **Eligible:** only as narrow 0.2.0 recovery (explicit opt-in).
- **Preflight:** 0.1.0 tables verify; `nivas_listing` verifies exactly against 0.2.0 listing spec; `nivas_listing_revision` absent; no unexpected tables; version/history still `0.1.0`/`["0.1.0"]` (no 0.2.0 recorded).
- **Permitted DDL:** CREATE TABLE `nivas_listing_revision` only.
- **Post-verification:** full cumulative 0.2.0 spec verifies.
- **Stop conditions:** listing drift, revision partially present, unexpected tables, inconsistent history.

### State C — both tables exist and match expected schema, but migration history not updated
- **Eligible:** no automatic repair. Manual reconciliation only.
- **Preflight:** detect full physical schema match with missing 0.2.0 history/version.
- **Permitted DDL:** none.
- **Post-verification:** N/A.
- **Stop:** must stop and require manual reconciliation; never auto-mark applied.

### State D — one or both tables exist with schema drift
- **Eligible:** no.
- **Permitted DDL:** none.
- **Stop:** block with explicit error/report; operator review required.

### State E — unexpected additional marketplace tables exist
- **Eligible:** no.
- **Permitted DDL:** none.
- **Stop:** block.

### State F — migration version/history inconsistent with physical schema
- **Eligible:** no automatic repair.
- **Permitted DDL:** none.
- **Stop:** block; require manual reconciliation.

### Mandatory recovery restrictions
- Never drop existing tables.
- Never truncate existing data.
- Never recreate a valid existing table.
- Never mark migration successful before complete verification.
- Never silently repair schema drift.
- Account for MySQL 5.7 implicit DDL commits (partial state possible after CREATE TABLE failure).

## 10. Expected schema & SchemaInspector plan

### Expected schema fixture plan
Create/define cumulative expected schema for 0.2.0 (implementation phase): includes 0.1.0 tables + `nivas_listing` + `nivas_listing_revision`.

For each new table, fixture must include:
- engine
- columns (type, nullable, default, auto_increment, generated, generation_storage/expression where applicable)
- primary_key
- unique_indexes
- indexes (ordinary)
- foreign_keys (constraint_name, columns, referenced_table, referenced_columns, on_delete, on_update)

### `nivas_listing` fixture highlights
- 22 columns as per §4.
- PK `[id]`.
- No unique indexes.
- Ordinary indexes: `idx_listing_broker`, `idx_listing_public` (3 columns, order matters), `idx_listing_city_area`, `idx_listing_property_type`, `idx_listing_published_at`.
- FK: `broker_user_id` -> `nivas_broker_profile.broker_user_id` RESTRICT/CASCADE.

### `nivas_listing_revision` fixture highlights
- 11 columns as per §5.
- PK `[id]`.
- Unique index `uq_listing_one_pending` on `pending_key`.
- Ordinary indexes: `idx_revision_listing` (`listing_id`, `submitted_at`) and `idx_revision_status_submitted` (`status`, `submitted_at`). **DESC note:** fixture should model actual MySQL 5.7 stored/indexed order behavior; avoid false mismatch.
- FK: `listing_id` -> `nivas_listing.id` RESTRICT/CASCADE.
- Generated column: `pending_key` VIRTUAL, expression `IF(status = 'pending', listing_id, NULL)`. **Type must be finalized (recommended BIGINT UNSIGNED).**

### SchemaInspector verification plan
- Keep existing strict checks (column names/order map, type normalization, nullability, defaults, extra, generated storage/expression normalization, PK/unique/ordinary indexes, FK rules/order/name when specified).
- Ensure index comparison remains order-independent by index-map key but order-sensitive by column sequence.
- Ensure generated-column normalization continues to accept MySQL 5.7 expression formatting.
- Add 0.2.0 spec coverage tests and cumulative verification tests (0.1.0+0.2.0 together).
- Do not weaken existing 0.1.0 verification.

## 11. Test plan (implementation phase)

Isolated tests (no live `nivas_marketplace`):

1. **Migration 0.2.0 DDL generation** — statements/table order, safe identifiers, VIRTUAL pending_key, FK names/rules, engine/charset/collation.
2. **Expected schema fixture** — fixture matches Phase 27 §3.3/§3.4 exactly (after owner-confirmed pending_key type/DESC handling).
3. **MySQL 5.7.24 DDL compatibility (isolated temp DB)** — create 0.1.0 then 0.2.0 tables; confirm both listings tables create; confirm VIRTUAL pending_key + unique + FK works.
4. **FK creation** — listing->broker_profile and revision->listing constraints exist with correct referenced cols/rules.
5. **FK behavior (temp DB)** — RESTRICT prevents deleting referenced broker profile/listing when children exist; UPDATE CASCADE behavior as specified.
6. **Index/uniqueness** — one pending revision per listing; multiple non-pending revisions allowed; ordinary/unique indexes exist.
7. **Composite index order** — `idx_listing_public` and `idx_listing_city_area` and revision indexes verify column order.
8. **Migration registration** — registry contains 0.1.0 then 0.2.0; pending/applied ordering correct.
9. **Explicit execution guard** — no DDL on default/false; no activation/bootstrap DDL.
10. **Recovery eligibility** — State A/B eligible only under exact preconditions.
11. **Partial migration recovery** — valid `nivas_listing` + missing `nivas_listing_revision` creates only revision table.
12. **Post-verification** — version/history updated only after full cumulative verification; failure leaves history unchanged.
13. **Migration history** — no duplicate application; inconsistent history blocked.
14. **Existing 0.1.0 regression** — 0.1.0 tables remain untouched/verified; 0.1.0 tests still pass.

## 12. Unresolved business/technical decisions

### Approved (must preserve)
- Listing lifecycle fields (`moderation_status`, `publication_status`, `published_at` immutable on renewal, `expires_at`, `renewal_count`, `last_renewed_at`).
- No exact address/coordinates.
- Revisions: pending edits do not replace public listing; rejected revisions do not replace; approved applied atomically in service layer later.
- One pending revision per listing via generated pending_key unique index.
- Real FK `nivas_listing.broker_user_id` -> `nivas_broker_profile.broker_user_id` RESTRICT/CASCADE.
- Real FK `nivas_listing_revision.listing_id` -> `nivas_listing.id` RESTRICT/CASCADE **[Proposed safeguard]**.
- VIRTUAL pending_key pattern for 5.7.24 (owner-approved deviation context from 0.1.0/30.2).

### Technical recommendations (need owner confirmation before implementation)
- Change `nivas_listing_revision.pending_key` type from `INT UNSIGNED` (Phase 27 text) to `BIGINT UNSIGNED` to match `listing_id` and 0.1.0 pattern.
- Store `idx_revision_listing` without relying on DESC semantics in MySQL 5.7 (use `(listing_id, submitted_at)` in DDL/spec; document ordering at query layer).
- Use cumulative 0.2.0 expected schema fixture containing 0.1.0 + 0.2.0 tables.

### Unresolved / deferred (do not invent)
- Property type controlled vocabulary (values) **[Assumption / unresolved]**.
- Approximate map cell format/precision **[Assumption]**.
- Price minor-units nullability/business rule and currency default finalization **[Assumption]**.
- `details_json` allowed keys/schema/versioning **[Assumption]**.
- Renewal extension base / renewal while expired / max renewals / stacking / history table **[Deferred]**.
- Listing removal policy (withdraw vs hard delete) and cascade implications beyond RESTRICT **[Deferred]**.
- Revision/listing retention policy **[Deferred]**.
- Admin reviewer capability for listing/revision review **[Deferred]**.
- Whether unverified brokers may publish/be visible **[Deferred/Assumption]**.

## 13. Risks and mitigation

| Risk | Impact | Mitigation |
|---|---|---|
| Revision pending_key type mismatch (`INT` vs BIGINT) | Possible schema inconsistency/future overflow/confusion | Confirm/fix to BIGINT UNSIGNED before DDL |
| DESC index ignored on MySQL 5.7 | Spec/DDL mismatch or false expectation | Normalize DDL/spec for 5.7; sort explicitly in queries |
| Implicit DDL commits | Partial 0.2.0 state on failure | Reuse explicit preflight/post-verify/recovery pattern; no history update before verification |
| Existing 0.1.0 schema drift/regression | Unsafe 0.2.0 apply | Mandatory cumulative preflight verifies 0.1.0 first |
| JSON schema drift (app-level) | Invalid/unbounded payloads | Validate keys/size in PHP; no SQL JSON filtering dependency |
| FK RESTRICT blocks future hard-delete flows | Operational constraint when deletion policy decided | Keep as approved safeguard; decide deletion workflow later |
| Cumulative schema verification complexity | False positives/negatives | Extend fixtures/tests for 0.1.0+0.2.0; keep SchemaInspector strict |

## 14. Explicit implementation readiness verdict

**Verdict: READY FOR OWNER REVIEW / NOT READY FOR BLIND EXECUTION.**

Ready:
- Current DB verified as exact 0.1.0 baseline.
- Phase 27 listing/revision schema extracted.
- 5.7.24 compatibility reviewed.
- Recovery states and test plan defined.

Blocked pending owner confirmation before implementation:
1. Confirm `nivas_listing_revision.pending_key` type should be `BIGINT UNSIGNED` (recommended) despite Phase 27 text showing `INT UNSIGNED`.
2. Confirm 5.7-compatible handling of `idx_revision_listing` `DESC` (store as normal composite index in 5.7 DDL/spec).
3. Confirm cumulative 0.2.0 expected-schema fixture approach (includes 0.1.0 + 0.2.0).

No live DDL executed. No existing tables modified. No implementation code changed.

## 15. Phase 32 implementation decisions (owner-approved)

These decisions were explicitly approved for Phase 32 implementation and are now reflected in code/tests:

1. **`pending_key` (nivas_listing_revision):** `BIGINT UNSIGNED` VIRTUAL generated column (type adjusted from Phase 27 `INT UNSIGNED` for consistency with `listing_id` BIGINT UNSIGNED and the established 0.1.0 pattern). Expression preserved exactly: `IF(status = 'pending', listing_id, NULL)`. Unique index `uq_listing_one_pending` preserved.
2. **`idx_revision_listing`:** ascending composite index `(listing_id, submitted_at)`. `submitted_at DESC` is **not** declared in DDL because MySQL 5.7.24 InnoDB parses but does not provide effective descending index storage. Newest-first reads must use `ORDER BY submitted_at DESC` at query time. Index name and column order preserved.
3. **MySQL 5.7.24 compatibility:** no STORED pending_key for this FK pattern; JSON/DATETIME(6)/ENUM/FK RESTRICT+CASCADE/InnoDB/utf8mb4 are supported by local 5.7.24 and were validated by isolated temp-DB DDL tests.

Implementation status: completed in Phase 32 (isolated testing only; no live `nivas_marketplace` DDL).
