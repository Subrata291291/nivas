# Phase 38.7C.0 — Migration 0.4.0 Design Review & Owner Approval Preparation

**Status:** Documentation-only design record. Owner design decisions recorded for the documented 0.4.0 design scope. **No implementation. No DDL/DML. No migration execution. No endpoint enabled.**  
**Date:** 2026-12-22 (local)  
**Project root:** `C:\Users\ASUS\Desktop\nivas`  
**Plugin:** `backend/wordpress/wp-content/plugins/nivas-marketplace/`  
**WP DB:** `nivas` | **Marketplace DB:** `nivas_marketplace` (dedicated connection; global `$wpdb` untouched) | **MySQL:** 5.7.24 | **Current migration:** `0.3.0` (unchanged)

## Owner Decisions (Recorded — Explicit)

The owner explicitly approved the following Phase 38.7C.0 design decisions. These are **design decisions only** and do **not** authorize implementation, migration execution, or endpoint enablement.

### Decision 1 — Broker Foreign Key: **APPROVED: OMIT**
- Do **not** add a foreign key from `nivas_listing_renewal_idempotency.broker_user_id` to `nivas_broker_profile.broker_user_id`.
- Broker identity and ownership remain application-enforced through authenticated broker context, eligibility validation, and listing ownership checks.
- Keep the listing foreign key: `listing_id -> nivas_listing(id)` with `ON DELETE RESTRICT ON UPDATE CASCADE` (as proposed).

### Decision 2 — Response Storage: **APPROVED: MySQL JSON**
- Keep `response_json JSON NULL`.
- Store the sanitized original successful API response body in this column.
- Preserve `response_http_status`, `response_code`, canonical deterministic JSON construction, original successful listing DTO snapshot, and replay without rebuilding the DTO from current listing state.
- Guarantee identical API-level JSON payload and HTTP status/code semantics.
- Do **not** claim byte-for-byte identical transport headers.

### Decision 3 — Cleanup Scheduling: **APPROVED: WP-CLI + server cron (architecture only)**
- Record WP-CLI + server cron as the approved future cleanup scheduling architecture.
- Cleanup requirements: delete only `status='succeeded'` records; use `completed_at` as the seven-day retention anchor; never delete committed `in_progress` records automatically; use bounded batches; run outside renewal request transactions; include operational logging and error reporting.
- **Not implemented.** No WP-CLI command, cron scheduling, or cleanup job is created by this decision.

### Decision 4 — Migration Authorization: **APPROVED: DESIGN ONLY**
- This is **NOT** authorization for: PHP implementation; migration class creation; migration registry changes; schema fixture creation; test implementation; DDL or DML; Migration 0.4.0 execution; renewal endpoint registration or enablement.
- Current migration must remain `0.3.0`.
- A separate explicit owner authorization is required before implementation or migration execution.

## Section 1 — Proposed Migration Schema

### 1.1 Proposed table

`nivas_listing_renewal_idempotency` (marketplace DB only)

Purpose: durable idempotency claim/result store for broker listing renewal. Stores only successful renewal outcomes for replay; failed attempts do not persist (transaction rollback).

### 1.2 Column specification (proposed final)

| Column | Exact MySQL type | NULL | Default | Charset/collation | Purpose | Validation requirements |
|---|---|---:|---|---|---|---|
| `id` | `BIGINT UNSIGNED` | NOT NULL | AUTO_INCREMENT (implicit) | n/a | Surrogate primary key. | Positive integer; DB-generated. |
| `broker_user_id` | `BIGINT UNSIGNED` | NOT NULL | none | n/a | Broker owner scope for idempotency record; supports ownership isolation and lookup. | Must equal authenticated broker user id; must match listing owner at renewal time; server-derived only. |
| `listing_id` | `BIGINT UNSIGNED` | NOT NULL | none | n/a | Target listing scope; FK to listing. | Must reference existing `nivas_listing.id`; server-derived from route id after ownership/state validation. |
| `operation` | `VARCHAR(32)` | NOT NULL | none | table default `utf8mb4` / `utf8mb4_unicode_520_ci` | Operation scope (prevents key reuse across operations). | MVP allowed value only `renew_listing` (app-validated allowlist). Max 32 chars. |
| `idempotency_key_hash` | `CHAR(64)` | NOT NULL | none | `ascii` / `ascii_bin` | SHA-256 hex hash of exact accepted `Idempotency-Key` header value. Raw key never stored. | Input header required; length 16-128 chars; allowed chars `[A-Za-z0-9._:-]`; no surrounding whitespace; hash as lowercase/hex-normalized 64 chars. |
| `request_fingerprint` | `CHAR(64)` | NOT NULL | none | `ascii` / `ascii_bin` | SHA-256 hex hash of canonical renewal request fingerprint. | Canonical JSON `{"operation":"renew_listing","broker_user_id":<int>,"listing_id":<int>}` (fixed key order, no insignificant whitespace, UTF-8). Same key+different fingerprint => conflict. |
| `status` | `ENUM('in_progress','succeeded')` | NOT NULL | `'in_progress'` | n/a | Durable claim/result state. | Only `in_progress` or `succeeded`. No `failed` terminal value (failed attempts roll back). |
| `response_http_status` | `SMALLINT UNSIGNED` | NULL | `NULL` | n/a | Stored original success HTTP status for replay. | Set to `200` on success; NULL while in_progress. |
| `response_code` | `VARCHAR(64)` | NULL | `NULL` | table default utf8mb4 | Stored original success response code. | Set to `nivas_listing_renewed` on success; NULL while in_progress. |
| `response_json` | `JSON` | NULL | `NULL` | n/a | Canonical sanitized original success response body for identical replay. | Must be valid JSON object; must contain only sanitized response fields (no raw key, no secrets/tokens, no broker PII beyond existing allowed DTO fields). Stored only on success. |
| `created_at` | `DATETIME(6)` | NOT NULL | none | n/a | UTC creation time of claim row. | App-supplied UTC `Y-m-d H:i:s.u`. |
| `updated_at` | `DATETIME(6)` | NOT NULL | none | n/a | UTC last update time. | App-supplied UTC; updated on success. |
| `completed_at` | `DATETIME(6)` | NULL | `NULL` | n/a | UTC success completion time; retention/cleanup anchor. | NULL until success; set on success commit. |

### 1.3 Defaults rationale

- `status` default `'in_progress'` supports insert-as-claim in the same tx; row is only durable if tx commits.
- Response/result fields default `NULL` because they are unknown before success.
- No DB `CURRENT_TIMESTAMP` defaults: project convention uses explicit UTC app timestamps.
- No `ON UPDATE CURRENT_TIMESTAMP`: explicit updates only.

## Section 2 — Constraints and Indexes

### 2.1 Proposed constraints/indexes

| Constraint/index | Definition | Purpose |
|---|---|---|
| Primary key | `PRIMARY KEY (id)` | Row identity. |
| Unique idempotency scope | `UNIQUE KEY uq_listing_renewal_idem (broker_user_id, listing_id, operation, idempotency_key_hash)` | Prevents duplicate logical renewal claim/replay ambiguity; enforces one durable record per broker+listing+operation+key hash. |
| Listing lookup index | `KEY idx_listing_renewal_idem_listing (listing_id, created_at)` | Listing-scoped inspection/debug/support queries. |
| Cleanup index | `KEY idx_listing_renewal_idem_status_completed (status, completed_at)` | Supports 7-day retention cleanup selection for succeeded rows. |
| Foreign key (listing) | `CONSTRAINT fk_lr_idem_listing_id FOREIGN KEY (listing_id) REFERENCES nivas_listing(id) ON DELETE RESTRICT ON UPDATE CASCADE` | Ensures listing reference integrity; prevents deleting listing rows that have idempotency records (consistent with conservative history). |

### 2.2 Broker-profile FK decision (resolved)

**Owner decision (explicit): OMIT.**

- Do **not** add a foreign key from `nivas_listing_renewal_idempotency.broker_user_id` to `nivas_broker_profile.broker_user_id`.
- Broker identity and ownership remain application-enforced through authenticated broker context, eligibility validation, and listing ownership checks.
- The listing foreign key remains required: `listing_id -> nivas_listing(id)` with `ON DELETE RESTRICT ON UPDATE CASCADE`.

**Reason:** `broker_user_id` is already validated against authenticated eligible broker and locked listing ownership; omitting the broker FK avoids unnecessary coupling for the 0.4.0 MVP while preserving listing-row integrity via the listing FK.  
**Consequence of omitting (accepted):** application must continue to enforce ownership; orphan broker_id risk is low because listing FK + ownership checks gate use.  
**Alternative (not selected):** adding FK to `nivas_broker_profile(broker_user_id)` would give stronger DB integrity but adds migration coupling.

### 2.3 MySQL 5.7.24 / InnoDB compatibility

- Compatible: InnoDB, `BIGINT UNSIGNED`, `VARCHAR`, `CHAR`, `ENUM`, `JSON` (5.7.8+), `DATETIME(6)`, composite unique indexes, secondary indexes, foreign keys.
- Not used / not relied on: `CHECK` constraint enforcement (MySQL 8.0.16+ only for enforcement), `SKIP LOCKED`/`NOWAIT` (MySQL 8+), partial indexes, generated columns.
- Charset/collation: `utf8mb4` / `utf8mb4_unicode_520_ci` (consistent with existing migrations). Hash columns use `ascii`/`ascii_bin`.
- DDL caveat: MySQL 5.7 implicit commit for CREATE TABLE/ALTER TABLE means migration must be idempotent and verified before version/history update.

## Section 3 — Idempotency and Concurrency Contract

### 3.1 Binding Phase 38.7.1 decisions (preserved)

1. Header-only `Idempotency-Key`.
2. SHA-256 hash stored; raw key never persisted.
3. Request fingerprint stored as SHA-256.
4. Same key + same fingerprint: identical original successful response.
5. Same key + different fingerprint: HTTP 409.
6. Duplicate while processing: HTTP 409.
7. Failed renewal transaction: claim and renewal mutation both roll back.
8. Only successful records persist.
9. Retention: 7 days.
10. No stale in-progress reclaim.
11. Renewal endpoint enabled only after migration 0.4.0 is separately approved, applied and verified.

### 3.2 Precise transaction sequence (proposed)

**A. Pre-transaction validation (no DB writes):**
1. Authenticate WP user; require `nivas_manage_own_account`; verify WP REST nonce.
2. Read `Idempotency-Key` header only. Reject missing/invalid format/length/chars/whitespace. Reject any key in body/query.
3. Validate listing id route param.
4. Compute `key_hash = sha256(raw_key_hex)`.
5. Load/confirm eligible broker (service gate) and derive `broker_user_id`.
6. Build canonical fingerprint payload and `request_fingerprint`.
7. Reject empty/oversized body (renew has no business payload).

**B. Transaction (single DB tx, dedicated marketplace DB):**
1. `BEGIN`.
2. Lock listing: `SELECT ... FROM nivas_listing WHERE id=? LIMIT 1 FOR UPDATE`.
3. Validate listing exists, owner matches broker_user_id, state is approved/published, expires_at valid. If not: `ROLLBACK`; return 404/409/403 as applicable (no idempotency row inserted).
4. Lock existing idempotency row by unique scope: `SELECT ... FROM nivas_listing_renewal_idempotency WHERE broker_user_id=? AND listing_id=? AND operation='renew_listing' AND idempotency_key_hash=? LIMIT 1 FOR UPDATE`.
5. If row exists:
   - if `status='succeeded'` and fingerprint matches: `ROLLBACK`; replay stored original success response.
   - if `status='succeeded'` and fingerprint differs: `ROLLBACK`; return 409 `nivas_idempotency_key_conflict`.
   - if `status='in_progress'`: `ROLLBACK`; return 409 `nivas_renewal_in_progress` (unexpected committed in-progress anomaly / concurrent processing).
6. If no row exists: `INSERT` claim row (`status='in_progress'`, hashes, ids, operation, created_at/updated_at UTC, null response fields).
7. Compute renewal result from locked listing (`expires_at +720h` or `now +720h` per approved rule), `renewal_count+1`, `last_renewed_at=now`, `updated_at=now`.
8. Apply guarded UPDATE to listing (state/owner/id guard). If no row affected: `ROLLBACK`; return 409/500.
9. Build sanitized success response DTO and deterministic JSON payload (exact original response).
10. UPDATE idempotency row to `succeeded`, set response_http_status=200, response_code=`nivas_listing_renewed`, response_json=deterministic JSON, result fields, completed_at/updated_at.
11. `COMMIT`.
12. Return stored/built identical success response.

**C. Duplicate-key race (1062):**
- If step 6 insert fails with MySQL duplicate key (errno 1062 / SQLSTATE 23000), `ROLLBACK` entire tx immediately (no partial renewal committed because insert happened before renewal update; if implementation order changes, this safety is lost).
- Start a new read flow/tx: `SELECT` idempotency row by unique scope (`FOR UPDATE` optional).
- Apply step 5 rules: succeeded+same fingerprint => replay identical 200; succeeded+different fingerprint => 409 conflict; in_progress => 409 `nivas_renewal_in_progress`.
- If row unexpectedly missing after 1062 (should not happen), return controlled 500/409 and log operational anomaly.

### 3.3 Scenario analysis

| Scenario | Expected behavior | Guarantee |
|---|---|---|
| Concurrent same-key same-payload | One renewal commits; loser gets identical replay (or 409 in-progress only if observed before commit, then retry gets replay). | Unique key + tx + 1062 rollback+reread. |
| Concurrent same-key different-payload | One fingerprint owns key; other gets 409 conflict. No double renewal. | Unique key + fingerprint compare. |
| Different keys same listing | Distinct logical requests; both may succeed sequentially; row lock serializes. | Different key hash => different unique row. |
| Failure before commit | Full rollback; no renewal mutation; no durable claim/success record. | Single tx. |
| Failure after commit before response delivery | Client retries same key; server replays identical stored success. | Success row + response_json committed before return. |
| Unexpected committed `in_progress` | Return 409 `nivas_renewal_in_progress`; no mutation; ops investigation. | Explicit status check. |
| Cleanup racing with replay | Cleanup deletes only succeeded rows older than 7 days, outside request tx; post-retention replay miss becomes new request only after retention window. | Retention policy + cleanup filter. |

## Section 4 — Response Persistence Design

### 4.1 Exact stored response format

Store original success response as JSON object in `response_json` (JSON column) **and** persist `response_http_status` + `response_code` columns.

Recommended canonical stored payload shape (matches existing API conventions):
```json
{
  "code": "nivas_listing_renewed",
  "message": "Listing renewed.",
  "data": {
    "listing": { /* sanitized own_listing_dto snapshot at success */ }
  }
}
```

The `data.listing` is the same sanitized DTO shape used by existing `renew_listing()` success path (`own_listing_dto`), captured at the moment of successful renewal.

### 4.2 JSON encoding / determinism

- Encode with deterministic JSON serialization (`wp_json_encode` / `json_encode` with consistent flags; avoid nondeterministic object ordering by using arrays/objects with stable key construction). 
- Store the exact JSON string/value used for replay. On replay, return the stored payload without rebuilding.
- Do not include timestamps generated at replay time.

### 4.3 HTTP status/code persistence

- `response_http_status` = 200.
- `response_code` = `nivas_listing_renewed`.
- Replay returns HTTP 200 with stored body.

### 4.4 Identical replay boundary

**Guaranteed by design (if implemented as specified):** identical JSON response payload/body and identical HTTP status/code semantics.

**Not guaranteed / not claimed:** byte-for-byte identity of all HTTP transport headers (e.g. Date, server/proxy headers, connection headers). The application will set normal `no-store`/JSON response behavior consistently, but transport-level headers may vary by runtime/proxy. The owner decision states "identical original successful response" — implementation should satisfy this at API payload/status level and avoid adding replay-only fields.

### 4.5 Prevent rebuilding from changed DB state

- On replay path (succeeded + same fingerprint), do not call renewal math, do not update listing, do not re-read listing for DTO assembly. Return stored `response_json` and status directly.
- Store response before commit in the same tx as renewal success update.

## Section 5 — Migration Safety and Recovery

### 5.1 MySQL 5.7.24 DDL behavior

- `CREATE TABLE` causes implicit commit in MySQL 5.7. Cannot rely on transactional rollback for DDL.
- Migration must be idempotent and schema-verified.

### 5.2 Preflight checks

- Dedicated DB connection available (`nivas_marketplace`).
- Migration history/version state readable.
- Current version is `0.3.0` (or 0.4.0 already applied for idempotent rerun check).
- Required referenced table exists (`nivas_listing`). No broker-profile FK is used (owner decision: OMIT).
- No unexpected conflicting table definition for target table name (or exact match for already-applied case).
- DB user has CREATE/ALTER/INDEX/FK privileges needed.

### 5.3 Idempotent DDL / existing table detection

- Use `CREATE TABLE IF NOT EXISTS` for table creation.
- Before/after, inspect `information_schema`/schema inspector for exact columns/indexes/FKs.
- If table exists, verify it matches expected 0.4.0 schema exactly; if mismatch, fail closed (no destructive repair).

### 5.4 Partial migration recovery

- If CREATE TABLE succeeds but verification fails: do not record migration as applied; report failure; require manual inspection. Do not auto-drop table.
- If table exists partially/unexpectedly: block with explicit error and require manual/approved recovery.
- If FK/index missing but table exists: only perform narrowly scoped additive repair if explicitly approved by migration design/code; default for 0.4.0 should be fail closed and report.

### 5.5 Post-migration verification

Verify before recording version/history:
- table exists;
- columns/types/nullability/defaults match;
- PK/unique/indexes exist with expected names/columns;
- FK exists (listing FK only; broker-profile FK explicitly omitted by owner decision);
- no unrelated tables altered.

### 5.6 Migration history update timing

- Update version/history only after successful post-migration verification.
- Never update before or mid-DDL.

### 5.7 Backup requirements

- Backup `nivas_marketplace` before execution (and WP DB if operationally required). 
- Restore path must be documented by operator; no automated destructive restore in code.

### 5.8 Already-applied behavior

- If 0.4.0 already applied and schema verifies exactly: no-op success.
- If version/history indicates 0.4.0 but schema mismatches: fail closed.

## Section 6 — Retention and Cleanup

### 6.1 Policy (binding)

- Retain successful idempotency records for 7 days.
- Cleanup outside renewal request tx.
- No cleanup implementation in this phase.

### 6.2 Rows eligible for deletion

- Only `status='succeeded'` rows where `completed_at < (UTC now - interval 7 days)`.
- Do not delete `in_progress` rows by cleanup job (should not exist as committed normal rows; unexpected committed in_progress is anomaly).

### 6.3 Retention timestamp

Use `completed_at` as the retention anchor for succeeded rows. (`created_at` is claim time; completed_at reflects actual success/replay window start.)

### 6.4 Batch deletion strategy

- Delete in small batches (e.g. 100-1000 rows) ordered by `completed_at`/PK to limit locks.
- Use separate transactions per batch.
- Idempotent: rerunning cleanup is safe.

### 6.5 Cleanup/replay race behavior

- Replay reads by unique scope and status; cleanup removes only old succeeded rows (>7 days). No race within retention window.
- After retention window, row may be deleted; same key request becomes a new claim if endpoint rules still allow (acceptable after approved retention expiry). Document this clearly.

### 6.6 Scheduling decision (approved architecture)

**Owner decision (explicit): WP-CLI + server cron (future cleanup architecture only).**

- Approved future architecture: WP-CLI command triggered by server cron (outside renewal request transactions).
- Cleanup requirements: delete only `status='succeeded'` records; use `completed_at` as the seven-day retention anchor; never delete committed `in_progress` records automatically; use bounded batches; include operational logging and error reporting.
- **Not implemented.** No WP-CLI command, cron scheduling, or cleanup job is created/registered by this documentation decision.

## Section 7 — Security Review

- **Hash-only key storage:** store SHA-256 hash only; never raw key in DB/logs/errors/responses.
- **Fingerprint canonicalization:** fixed JSON structure/keys/order, integer IDs, operation constant; no user-controlled freeform payload included.
- **Ownership isolation:** broker_user_id from auth context; listing lock + owner check; unique scope includes broker/listing/operation/key hash.
- **Cross-broker replay prevention:** same raw key used by different broker/listing resolves to different scope row; ownership check still required.
- **Response DTO privacy:** reuse existing own-listing DTO sanitizer/mapping; no broker PII leakage beyond existing allowed fields; no secrets/tokens.
- **DB uniqueness scope:** enforces no duplicate logical key record.
- **Input validation:** header-only key, strict charset/length, no whitespace; no body business fields; route id integer.
- **Payload size limits:** reject unexpected bodies/oversized input; response_json stores only controlled DTO.
- **Error consistency:** use existing controlled error patterns (`nivas_invalid_input`, `nivas_forbidden`, `nivas_listing_not_found`, `nivas_idempotency_key_conflict`, `nivas_renewal_in_progress`, `nivas_listing_not_renewable`).

## Section 8 — Migration Test Plan

### Unit (no DB / isolated)
- Migration class metadata: version `0.4.0`, table name, index names, statement shape.
- Schema fixture structure matches expected columns/indexes/FKs.
- Fingerprint/key-hash canonicalization helpers (when implemented later).

### Isolated integration (temp MySQL DB)
- Fresh 0.4.0 migration creates table/indexes/FK.
- Already-applied migration is idempotent no-op.
- Partial/mismatch detection fails closed (simulated existing wrong table/column/index).
- Duplicate unique key insert rejected (1062).
- Listing FK behavior validated (restrict delete where applicable).
- Index/unique verification via schema inspector.
- Migration history/version recorded only after verification.

### Migration recovery
- Simulate table exists without expected index/column mismatch => blocked.
- Simulate history missing but schema present => reconcile only by approved rule (default fail closed).
- Verify no unrelated table/row mutation.

### Local runtime (after approved implementation/migration)
- Real renew endpoint disabled before 0.4.0 apply+verify.
- After apply+verify: first renew, replay, conflict, in-progress, rollback, concurrent same-key.
- Cleanup dry run selects only succeeded rows older than 7 days.

## Section 9 — Owner Decisions

### 9.1 Previously approved Phase 38.7.1 business rules (preserved, do not re-approve)

- Header-only idempotency key.
- Exact successful response replay.
- 409 for duplicate in-progress requests.
- Rollback failed renewal attempts.
- Seven-day retention.
- No stale in-progress reclaim.
- Renewal endpoint activation only after migration approval, execution and verification.

### 9.2 Phase 38.7C.0 owner decisions (explicitly recorded)

| Decision | Owner decision | Status |
|---|---|---|
| 1. Broker-profile FK (`broker_user_id -> nivas_broker_profile.broker_user_id`) | **OMIT** | Resolved. No broker FK added; ownership/eligibility remain application-enforced. Listing FK remains. |
| 2. Response storage | **MySQL JSON** (`response_json JSON NULL`) | Resolved. Canonical deterministic JSON; original successful DTO snapshot; replay without rebuild; identical API-level JSON payload and HTTP status/code semantics (no byte-for-byte transport-header claim). |
| 3. Cleanup scheduling (future) | **WP-CLI + server cron** | Resolved as architecture only. Not implemented; no WP-CLI command/cron/cleanup job created. |
| 4. Migration authorization | **DESIGN ONLY** | Resolved. **NOT** authorization for PHP implementation, migration class/registry/schema fixture/test creation, DDL/DML, Migration 0.4.0 execution, or renewal endpoint registration/enablement. Separate explicit owner authorization required before implementation or migration execution. |

### 9.3 Remaining implementation/migration gates (not owner-approved)

| Item | Status | Note |
|---|---|---|
| Migration 0.4.0 execution | **NOT GRANTED (separate explicit owner authorization required)** | DDL/implicit-commit risk; current migration remains `0.3.0`. |
| Phase 38.7C implementation (code/migration scaffolding/tests) | **NOT GRANTED (separate explicit owner authorization required)** | Design is recorded; no implementation started. |
| Renewal endpoint registration/enablement | **NOT GRANTED** | Remains unavailable until migration 0.4.0 is separately approved, applied, and verified and idempotency implementation is authorized/completed. |
| 1062 duplicate-key detection implementation detail | Implementation detail (must be concrete/tested when authorized) | Use dedicated DB error inspection helper in repository layer; no ad hoc fragile string matching. |

## Section 10 — Final Recommendation / Status

**Owner design decisions recorded. Migration 0.4.0 design approved for the documented design scope (DESIGN ONLY).**

### Result explanation

- The 38.7.1 business rules are complete and preserved.
- The four Phase 38.7C.0 owner design decisions are explicitly recorded (broker FK OMIT; response_json MySQL JSON; WP-CLI+server cron cleanup architecture; migration authorization DESIGN ONLY).
- The proposed 0.4.0 schema is MySQL 5.7.24-compatible and sufficient for durable renewal idempotency within the approved design scope.
- No implementation or migration execution is authorized by this document.

### Clear separation

- **Approved business rules:** Section 3.1 decisions (binding, preserved).
- **Approved design decisions (this phase):** Section 9.2 / Owner Decisions (Recorded — Explicit).
- **Proposed schema (not executed/migrated):** Sections 1-2.
- **Recommended technical implementation (future, not authorized):** Sections 3-8.
- **Not granted / requires separate explicit owner authorization:** Migration 0.4.0 execution; any Phase 38.7C implementation (PHP/migration class/registry/schema fixtures/tests); renewal endpoint registration/enablement; cleanup implementation.

## Confirmation / Final Status

- Owner design decisions recorded.
- Migration 0.4.0 design approved for the documented design scope.
- Implementation authorization: **NOT GRANTED**.
- DDL execution authorization: **NOT GRANTED**.
- Migration version remains **0.3.0**.
- Renewal endpoint remains unavailable.
- WP-CLI cleanup remains unimplemented.
- Documentation only. No PHP files modified. No migration classes/registry modified. No schema fixtures/tests created. No DDL/DML executed. No migration 0.4.0 executed. No migration history changed. No renewal endpoint enabled/registered. No cleanup implemented. No frontend/WP core/wp-config changes. No Hostinger/production access. No destructive operations. No Git actions. Existing dirty/untracked worktree preserved. No secrets exposed.
