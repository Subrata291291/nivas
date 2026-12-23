# Phase 38.7C.5.3 — Replay Contract Remediation Design & Migration Plan

**Status:** DESIGN ONLY. **No implementation performed. No code/tests/schema/DB changed.**  
**Date:** 2026-12-23 (local)  
**Inputs:** 38.7C.5.2 audit, 38.7C.5.1 runtime correction, 38.7C.5 runtime acceptance, 38.7C.0 owner design review, current production code (read-only).

## 1. Proposed owner decisions (PROPOSED, NOT APPROVED)

| ID | Proposal | Status |
|---|---|---|
| D-A | Replay storage: Option C/A hybrid — store exact serialized response body in a separate `TEXT/LONGTEXT` column alongside existing response metadata (`response_json`, status, code). | PROPOSED, NOT APPROVED |
| D-B | Fingerprint: keep current parameterless renewal fingerprint; document different-fingerprint conflict as defensive-only under current request contract. | PROPOSED, NOT APPROVED |
| D-C | Rollback testing: disposable cloned DB with controlled fault injection, if safely feasible. | PROPOSED, NOT APPROVED |

## 2. Confirmed problem statement

- Semantic replay works (same status/code/message/data values, no double-extend).
- Strict byte-identical replay fails because `response_json` is a MySQL 5.7 `JSON` column; MySQL normalizes object key order/binary representation on store and returns normalized JSON on read.
- Current fingerprint-conflict path is defensive but unreachable for parameterless renewal (fingerprint derived from same scope fields).
- Mid-transaction rollback proof is blocked by lack of safe injection seam.

## 3. Replay contract design (proposed)

### 3.1 Goal
For a successful renewal with the same Idempotency-Key and same fingerprint, replay MUST return:
- same HTTP status code
- same response body bytes as the original successful response body (exact serialized payload)
- same semantic JSON object

Headers that may legitimately differ (NOT part of byte-identical body contract): `Date`, `Connection`, server/runtime headers. Headers that SHOULD remain contractually consistent: `Content-Type: application/json; charset=UTF-8` (or WP equivalent), `Cache-Control: no-store, private` (existing behavior).

### 3.2 Exact serialization point (recommended)
Capture the **final response body string** at the controller/service boundary immediately before/at response emission:

1. Service performs renewal/idempotency flow and returns a service result (`ok/status/code/message/data`).
2. Controller builds the JSON body array exactly as today (`code,message,data`).
3. Controller (or a dedicated serializer helper) serializes once with deterministic JSON flags: `wp_json_encode($body, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE)` (or equivalent project-standard flags) and obtains `$body_bytes`.
4. Controller passes `$body_bytes` + metadata to service/repo for persistence (or service stores it when constructing success result) — **design choice to finalize**.
5. Controller returns a REST response that emits those exact bytes.

**Recommended safest path:** serialize once in a single helper used by both initial success and replay emission; store the resulting string; on replay emit the stored string directly.

### 3.3 WP REST raw-body emission constraint (critical)

`WP_REST_Response` is normally JSON-encoded by `rest_server::serve_request()`/response-to-data handling. Returning a plain array/object causes WP to JSON-encode again. That would break byte identity.

Safer implementation options (to be validated during implementation phase):
- **Option R1 (preferred):** use a `WP_REST_Response` carrying the decoded data for normal WP behavior *but* also store canonical bytes; on replay, serve via a response that short-circuits JSON re-encoding using `rest_pre_serve_request` filter for this specific response (set `Content-Type`, echo stored body bytes, return `true`). Scope filter narrowly by a response marker (e.g. private response property/header sentinel) to avoid affecting other routes.
- **Option R2:** on replay return `WP_REST_Response` with pre-encoded JSON body string and use `rest_pre_serve_request` to echo raw string when marker present.
- **Option R3:** store canonical bytes and also store JSON data; always return normal WP response but canonicalize key order/encoding to guarantee bytes (fragile; not recommended given MySQL JSON normalization already happened).

**Recommendation:** R1/R2 with narrowly scoped `rest_pre_serve_request` hook for renewal replay responses only. Must be carefully limited to this endpoint/marker to avoid global side effects.

### 3.4 Storage column proposal

| Field | Proposal |
|---|---|
| Column | `response_body` |
| Type | `LONGTEXT` (or `MEDIUMTEXT`; see size note) |
| Nullability | `NULL` (NULL = no stored exact body; legacy/in-progress before success) |
| Charset/collation | `utf8mb4` / `utf8mb4_unicode_520_ci` (match table) |
| Default | `NULL` |

**Size note:** listing DTO responses are small (well under 64KB). `MEDIUMTEXT` (16MB) is ample; `TEXT` (64KB) likely sufficient. Prefer `MEDIUMTEXT` only if defensive; otherwise `TEXT` is enough. Owner/implementation should confirm max payload bound. Do not store secrets.

### 3.5 Metadata coexistence

Keep existing columns:
- `response_http_status` SMALLINT UNSIGNED NULL
- `response_code` VARCHAR(64) NULL
- `response_json` JSON NULL (legacy/debug/semantic snapshot; may remain)

Add:
- `response_body` TEXT/LONGTEXT NULL (exact serialized body bytes/string)

### 3.6 Write/read flow

**Initial success (new records):**
- Build response body array.
- Serialize `$body_bytes` once.
- Store `response_http_status`, `response_code`, `response_json` (optional but recommended for compatibility/inspection), `response_body=$body_bytes`, status=`succeeded`, completed_at.
- Emit response with same `$body_bytes` and status 200.

**Replay (new records with `response_body` present):**
- Read stored row (FOR UPDATE as today not needed for pure replay read; existing flow uses lock/read in tx path—keep current safety).
- If fingerprint matches and succeeded and `response_body` is non-null/non-malformed: emit stored body bytes with stored status/code metadata and no-store.
- Do not rebuild DTO from current listing row.

**Replay (legacy records where `response_body` is NULL but `response_json` exists):**
- Fallback to existing semantic replay path (decode `response_json`, rebuild response body).
- **Do not claim byte-identical replay** for these records.
- Optionally mark as "semantic replay" in logs/metrics only if safe (no raw key).

**Malformed/missing body on succeeded row:**
- Treat as idempotency anomaly (500 `nivas_listing_renewal_idempotency_anomaly`) or fallback to semantic JSON if present (owner decision). Prefer fail-closed for data integrity, with semantic fallback only if explicitly approved.

## 4. Migration design (proposed, not executed)

### 4.1 New migration
- **Version:** `0.5.0` (next after 0.4.0). Do **not** modify `Migration_0_4_0.php`.
- **Name:** add exact renewal response body storage.

### 4.2 DDL (conceptual only)
- `ALTER TABLE nivas_listing_renewal_idempotency ADD COLUMN response_body LONGTEXT NULL DEFAULT NULL AFTER response_json;` (or TEXT per decision)
- Same table charset/collation context (`utf8mb4_unicode_520_ci`).

### 4.3 MySQL 5.7 considerations
- ALTER TABLE causes implicit commit (same as existing migration rules).
- Must be idempotent: check column existence via SchemaInspector/information_schema before DDL.
- No data backfill possible for true original bytes (unknown). Legacy rows remain NULL.
- Partial DDL recovery: if column exists but schema verification fails, fail closed; manual inspection.

### 4.4 Migration components to add (future implementation phase)
- `Migration_0_5_0.php` (new file)
- Register in `Migrations.php` registry
- Update `SchemaInspector` expected schema / cumulative schema fixtures
- Add `tests/migration-0.5.0.php`
- Update migration integration tests as needed

### 4.5 Rollback limitations
- MySQL 5.7 implicit commit: cannot transactionally rollback ALTER TABLE.
- Rollback strategy: fail closed, inspect, manual remediation; no blind drop column. Restore from backup only under explicit authorization.

## 5. Legacy record handling

| Record type | `response_body` | `response_json` | Behavior |
|---|---|---|---|
| New succeeded (post-0.5.0) | present | present/optional | Exact-body replay (byte-identical contract) |
| Legacy succeeded (pre-0.5.0) | NULL | present valid JSON | Semantic replay fallback; **not byte-identical guaranteed** |
| Succeeded but body malformed | present malformed/empty-unexpected | may exist | Fail closed as anomaly (or semantic fallback only if approved) |
| In_progress | NULL | NULL | 409 in_progress as today |
| Missing row | n/a | n/a | existing anomaly/conflict handling |

## 6. Fingerprint contract (parameterless renewal)

- **Current inputs:** `operation`, `broker_user_id`, `listing_id` (canonical JSON SHA-256). No body params.
- **Current unique DB scope:** `(broker_user_id, listing_id, operation, idempotency_key_hash)`.
- **Why different-fingerprint unreachable:** same key+same scope => same fingerprint by construction. Different scope means different key scope row, not same-row fingerprint conflict.
- **Defensive branch:** keep it. Protects against impossible/drift states and future changes.
- **Future revision required when:** renewal accepts any mutable request parameter (e.g., period/options/mode), or operation semantics change. Then fingerprint must include canonicalized request payload and contract/tests/migration docs must be updated.

## 7. Rollback (transaction) test design (proposed)

### Preferred safe method (D-C proposal): disposable cloned DB fault injection
Prerequisites (must be available/safe):
- disposable DB name (e.g. `nivas_marketplace_test_clone_*`) created locally
- import/copy schema+required rows from marketplace backup/snapshot
- no live DB mutation

Conceptual flow:
1. Create disposable DB clone with marketplace schema.
2. Insert synthetic broker profile/listing rows in clone.
3. Run renewal transaction against clone.
4. Inject fault after idempotency claim insert and before commit:
   - controlled fault injection via test harness DB wrapper/proxy that throws on a specific SQL step (preferred if harness can bind repos to clone connection), or
   - disposable trigger in **clone only** that raises error on `mark_renewed`/specific update (allowed only in clone, never live).
5. Assert: exception/500 path, no succeeded claim row persisted, no in_progress row persisted, listing expires_at/renewal_count unchanged.
6. Drop disposable clone DB.

**Safety gates:** confirm target DB name is disposable clone; never run on `nivas_marketplace` or `nivas`; cleanup clone.

**If clone/tooling unavailable:** keep BLOCKED.

## 8. Implementation phase breakdown (future, NOT started)

### Phase 38.7C.5.4 — Replay contract implementation (code only)
- **Production files (expected):** `ListingService.php`, `ListingRenewalIdempotencyRepository.php`, `Utils/RenewalIdempotency.php`, `REST/BrokerListingController.php` (or response helper), possibly `REST/AbstractController.php` (narrow hook/helper) — minimize scope.
- **Tests:** update/add unit tests for exact replay bytes, legacy fallback, anomaly cases.
- **Migration required:** no (code can support both columns), but full acceptance depends on 0.5.0.
- **Acceptance:** new records store response_body; replay returns exact bytes; legacy rows fallback semantic; no raw key logged.

### Phase 38.7C.5.5 — Migration 0.5.0 implementation + isolated migration tests
- **Files:** `Database/Migration_0_5_0.php` (new), `Database/Migrations.php`, `Database/SchemaInspector.php` (if needed), expected schema fixtures, `tests/migration-0.5.0.php`.
- **Migration required:** yes (new 0.5.0 only).
- **Acceptance:** idempotent, cumulative 0.1.0-0.5.0 verification, MySQL 5.7 safe.

### Phase 38.7C.5.6 — Rollback fault-injection test
- **Files:** test harness script/tests only (disposable clone). No production code unless owner authorizes seam.
- **Depends:** 38.7C.5.4/5.5 not strictly required, but better after contract stable.
- **Acceptance:** proven rollback on disposable clone with cleanup.

### Phase 38.7C.5.7 — Local WP REST runtime acceptance
- **Files:** test harness/report only.
- **Depends:** 38.7C.5.4 + 38.7C.5.5 (and migration executed on local marketplace with authorization).
- **Acceptance:** exact-byte replay PASS, in-progress conflict PASS, query-param rejection PASS, rate limit PASS, cleanup PASS, migration 0.5.0 applied.

## 9. Risks and mitigations

| Risk | Mitigation |
|---|---|
| WP REST re-encodes response body | Narrow `rest_pre_serve_request` raw-body path only for marked replay responses |
| MySQL JSON keeps normalizing old column | Store exact bytes in TEXT/LONGTEXT; keep JSON only as semantic metadata |
| 0.4.0 table already deployed locally | New 0.5.0 migration adds column; no 0.4.0 edit |
| Legacy rows lack original bytes | Explicit semantic fallback; do not claim byte-identical |
| DDL implicit commit | idempotent checks, fail closed, backup before execution |
| Trigger/fault injection touches live DB | disposable clone only; hard DB-name guard |

## 10. PASS / FAIL / BLOCKED counts (design phase)

- **PASS:** 7 (root cause mapped to design; migration path identified; legacy strategy defined; fingerprint contract clarified; phased plan defined; safety boundaries preserved; no implementation performed)
- **FAIL:** 0
- **BLOCKED:** 1 (rollback fault-injection runtime proof remains blocked until disposable clone/tooling/prereqs confirmed)

## 11. Owner decisions still required

1. Approve D-A (exact response body column, TEXT vs MEDIUMTEXT/LONGTEXT, and R1/R2 emission path).
2. Approve D-B (fingerprint defensive-only for parameterless renewal).
3. Approve D-C (disposable clone fault injection) and provide/confirm clone creation prerequisites.
4. Approve migration version/numbering as `0.5.0` and authorize implementation phases separately.
5. Approve legacy fallback behavior (semantic fallback vs anomaly when `response_body` missing).

**STOP. Design only. No implementation started.**