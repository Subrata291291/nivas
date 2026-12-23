# Phase 38.7C.5.2 — Replay Contract & Idempotency Fingerprint Design Audit

**Status:** READ-ONLY audit. **No production code/tests/schema/DB changed.**  
**Date:** 2026-12-23 (local)  
**Scope:** Phase 38.7C.5.1 findings (replay byte-identity, fingerprint-conflict feasibility, rollback test seam).

## 1. Inputs reviewed

Reports/docs:
- `backend/docs/phase-38-7c-5-1-runtime-harness-correction-and-acceptance-report.md`
- `backend/docs/phase-38-7c-2-1-renewal-api-code-implementation-report.md`
- `backend/docs/phase-38-7c-0-migration-0-4-0-design-review-owner-approval.md`
- `backend/docs/phase-38-7c-1-3-mysql-integration-verification-report.md`
- `backend/docs/phase-38-7c-5-post-migration-wordpress-rest-runtime-acceptance-report.md`

Production code inspected:
- `includes/REST/BrokerListingController.php` (renew route, header/body validation, `service_response()`/`no_store()`)
- `includes/Services/ListingService.php` (`renew_listing()`, idempotent tx, legacy path, DTO, outcome replay)
- `includes/Repositories/ListingRenewalIdempotencyRepository.php` (claim/lookup/mark_succeeded/outcome classification)
- `includes/Utils/RenewalIdempotency.php` (key normalize/hash, fingerprint, canonical JSON, response storage shape)
- `includes/Database/Repository.php` (dedicated DB, tx helpers)
- `includes/Database/Migration_0_4_0.php` (JSON column, schema)
- `includes/REST/AbstractController.php` / `SafeError.php` / `RateLimiter.php` (response/rate-limit context)

## 2. Replay mismatch root-cause audit (Confirmed production defect)

### Observed evidence (from 38.7C.5.1 focused debug)
Original (first 200) response body (semantic): `code, message, data.listing{...}` with listing keys in `own_listing_dto()` order (`id, broker_user_id, title, description, ...`).  
Replayed (second 200) response body: same top-level fields/values but `data.listing` key order differed (`id, city, title, created_at, expires_at, ...`).  
Stored snapshot also differed from original key order. Business values were identical; no double-extend.

### End-to-end trace
1. **Service builds original response** (`ListingService::renew_listing_idempotent_tx`): `$response = $this->ok(200,'nivas_listing_renewed','Listing renewed.', ['listing'=>$this->own_listing_dto($updated)])`.
2. **Storage payload built**: `RenewalIdempotency::response_json_for_storage($response)` => canonical JSON of `{code,message,data}` (PHP `json_encode`, preserves PHP array order). Includes message/code/data only.
3. **Persisted to DB**: `ListingRenewalIdempotencyRepository::mark_succeeded()` writes `$response_json` into `response_json` column using prepared SQL string param. Column type is **MySQL `JSON`** (Migration 0.4.0).
4. **MySQL JSON normalization**: MySQL 5.7 JSON stores a binary/normalized representation; object member order is not guaranteed to preserve original insertion order. (This is the divergence point.)
5. **Replay read**: `find_by_scope*()` reads row; `outcome_for_existing_row()` does `json_decode($row['response_json'], true)` and returns decoded code/message/data.
6. **Replay response construction**: `idempotency_outcome_to_service_result()` returns `$this->ok(status,code,message,data)`; controller `service_response()` wraps into WP_REST_Response `{code,message,data}`.
7. **WP REST serialization**: serializes PHP array as JSON.

### Exact divergence point
**Divergence occurs at DB storage/retrieval boundary because `response_json` is a MySQL JSON column.** The original in-memory PHP array order is preserved through PHP `json_encode`, but MySQL JSON normalization/reserialization changes object key order. Decoded replay therefore has different key order than original DTO-ordered array.

### Why this defeats the current "exact replay" claim
- The owner-approved 38.7C.0 contract requires "identical API-level JSON payload and HTTP status/code semantics" and storing original successful listing DTO snapshot.
- Current implementation stores snapshot in MySQL JSON (approved Decision 2) and compares/returns decoded structure.
- **Semantic identity holds** (same fields/values/status/code). **Byte-identical JSON body does not hold** due to MySQL JSON key-order normalization.

**Classification:** Confirmed production contract defect relative to strict byte-identical replay claim; semantic replay is working.

## 3. MySQL JSON preservation analysis

- MySQL 5.7 `JSON` type: validated/normalized binary storage; not a raw byte-preserving text blob.
- Implication: cannot guarantee original serialized byte sequence or original object member order.
- Therefore `JSON` column alone is insufficient for strict byte-identical replay.
- Current code also uses `json_encode` for storage and `json_decode` for replay; WP/REST will re-encode on output.

## 4. Replay design options (no implementation selected)

### Option A — Persist canonical serialized JSON response string in TEXT/BLOB (or LONGTEXT) column
- **Exact replay guarantee:** Strong for body bytes if the exact stored string is returned as-is (but controller/WP may still re-encode unless bypassed carefully). Best as "stored canonical bytes".
- **MySQL 5.7:** Yes.
- **Schema migration:** Yes (new column or type change; migration/DDL required). Existing 0.4.0 table already exists.
- **Backward compat:** Needs migration/backfill/default handling for existing rows.
- **Status/header:** Status/code can be stored separately (already are). Transport headers like Date may legitimately differ; Cache-Control should still be set by controller.
- **Storage:** Slightly larger than JSON binary in some cases; small.
- **Security/privacy:** Same snapshot data; still no raw key.
- **Testability:** Easy (byte compare).
- **Complexity:** Low-medium.

### Option B — Canonical ordered structure + deterministic serialization both ways
- **Exact replay guarantee:** Possible only if canonicalization is applied identically to original and replay and WP output path is controlled. Hard because original currently returns DTO-ordered PHP array then WP encodes; replay decodes JSON (normalized order) and re-encodes.
- **MySQL 5.7:** Yes.
- **Schema migration:** Maybe not if JSON column kept, but code must canonicalize before send/store.
- **Backward compat:** Existing stored rows already normalized by MySQL.
- **Risk:** Easy to miss one path; WP REST response encoding may affect bytes.
- **Complexity:** Medium; fragile.

### Option C — Persist exact serialized response body separately (TEXT) + keep JSON/metadata
- **Exact replay guarantee:** Best. Store exact body string sent originally; on replay return that same body/status/code.
- **MySQL 5.7:** Yes.
- **Schema migration:** Yes (add column, e.g. `response_body` TEXT/MEDIUMTEXT, and/or keep `response_json`).
- **Backward compat:** Need fallback for existing rows.
- **Status/header:** Store status/code/body; controller can emit stored body with same status and no-store headers.
- **Storage:** small duplicate.
- **Security/privacy:** same.
- **Testability:** best.
- **Complexity:** Medium (controller/service response path needs careful handling).

**Recommendation (for owner decision):** Option C (or A/C hybrid) is the only robust way to satisfy strict byte-identical replay after MySQL JSON normalization. Option B is fragile. Any option requires schema/code change + migration strategy because 0.4.0 already exists.

## 5. Idempotency fingerprint design audit

### Current implementation
- **Key normalization:** `RenewalIdempotency::normalize_key()` accepts header string, rejects trim mismatch/empty/length outside 16-128/invalid chars; returns SHA-256 hash. Raw key not stored.
- **Key hash:** SHA-256 raw key.
- **Fingerprint construction:** `fingerprint($broker_user_id, $listing_id, $operation='renew_listing')` = SHA-256 of canonical JSON `{operation, broker_user_id, listing_id}`.
- **Unique scope (DB):** unique index `uq_listing_renewal_idem (broker_user_id, listing_id, operation, idempotency_key_hash)`.
- **Lookup:** `find_by_scope_for_update()` by same 4 scope fields.
- **Conflict classification:** if existing row fingerprint != request fingerprint => 409 `nivas_idempotency_key_conflict` (regardless of status). If same fingerprint and succeeded => replay. If same fingerprint and in_progress => 409 in_progress.

### Finding
**Fingerprint input fields are exactly the same business identity fields as the unique scope (plus operation).** No request payload/body is included. Renewal request is intentionally parameterless (controller rejects unknown body/query key params).

### Why "same key + different fingerprint" is not constructible under current contract
For same broker + same listing + same operation + same key:
- scope is identical => same DB row/unique key.
- fingerprint is computed from same (operation, broker_user_id, listing_id) => identical fingerprint.
Therefore conflict branch cannot be triggered by normal API inputs. It is only triggerable by an artificial DB inconsistency (row with same scope but different stored fingerprint), which should not occur.

**Classification:** Contract/design ambiguity (defensive code path exists but unreachable by valid contract inputs). Not a runtime defect; the 38.7C.5.1 test scenario was invalid.

### Contract implication
- If renewal remains parameterless, fingerprint conflict is redundant/defensive only.
- Fingerprint is still useful as a stored integrity assertion, but it does not add request-parameter discrimination because there are no request parameters.
- If future renewal accepts mutable fields (e.g., mode/options), fingerprint must include them.

## 6. Idempotency contract consistency review

| Approved/expected behavior | Current implementation | Status |
|---|---|---|
| Header-only Idempotency-Key | Controller rejects key in body/query; service validates header value | Consistent |
| Same key replay | Same scope+fingerprint+succeeded => replay stored response | Consistent (semantic) |
| Successful replay returns original response | Returns stored decoded response payload | **Partial** (semantic same, not byte-identical due JSON column) |
| Duplicate in_progress returns 409 | Yes `nivas_renewal_in_progress` | Consistent |
| Different fingerprint returns 409 | Code exists | **Unreachable under current parameterless contract** (defensive only) |
| Failed renewal attempt rolls back claim | Service catches/rolls back tx; claim insert is in same tx | Code-consistent; runtime forced-failure proof BLOCKED |
| 7-day successful retention | Schema/docs mention; cleanup not implemented/scheduled in this phase | Not implemented (by design) |

Contradictions/ambiguities to resolve:
1. **Byte-identical vs semantic replay** (owner decision required).
2. **Fingerprint-conflict testability** for parameterless endpoint (owner decision: keep defensive branch / redefine contract / add payload to fingerprint only if payload exists).

## 7. Safe rollback test strategy

| Approach | Exercises real tx? | Fail after claim before commit? | Proves rollback? | Safe/cleanup | Verdict |
|---|---|---|---|---|---|
| A. Existing injectable seam | Yes | Would if types allowed | Yes | Yes | **Blocked now** (constructor typed to final concrete repo classes) |
| B. Test-only wrapper/decorator | Yes | Yes | Yes | Yes | **Blocked now** by final classes/type hints |
| C. Disposable DB clone with controlled failure | Partially (clone) | Possible with fault injection | On clone only | Medium | Complex; not current harness |
| D. Disposable DB trigger | Yes (real DB) | Yes (raise error on update/insert) | Yes | Risky if not cleaned; **schema-altering** | **Not safe/forbidden in live DB** |
| E. Existing transaction test utilities | N/A | N/A | N/A | N/A | None found for this path |

**Safest viable future method:** add a narrow test seam only if owner authorizes production-code change (e.g., interface/non-final seam or test hook) OR run against a disposable cloned DB with controlled fault injection outside live schema. Under current constraints, retain **BLOCKED**.

## 8. Security and data integrity review

- Raw idempotency key: not stored (SHA-256 hash stored), not logged (service logs only listing_id/broker_user_id on failure). PASS.
- Fingerprint stored as SHA-256 hash. PASS.
- Response snapshot contains listing DTO data (includes broker_user_id, listing fields) — expected for owner-owned response replay; no secrets/passwords/tokens. Review for PII minimization remains policy decision.
- Cross-broker isolation: scope includes broker_user_id; lookup/unique scoped; service verifies ownership/eligibility. PASS.
- Transaction boundaries: begin/lock/insert/update/mark/commit in same dedicated DB connection; rollback on failures. PASS (code).
- Duplicate-key race: 1062 detected by errno (`last_errno_from_db` / mysqli_errno), rollback + reread/classify. PASS.
- Failed claim cleanup: rollback removes uncommitted in-progress row. PASS (code); runtime forced proof blocked.
- 7-day retention: not implemented. Known gap by design.

## 9. Proposed remediation plan (no implementation)

### Phase A — Replay byte-identical contract correction (requires owner decision)
- **Potential files:** `ListingRenewalIdempotencyRepository.php`, `ListingService.php`, `BrokerListingController.php` (response emission path), `RenewalIdempotency.php`, migration/schema files (new migration), schema inspector/expected schema fixtures, tests.
- **DDL/migration:** likely YES (new column/type) because 0.4.0 JSON column already exists.
- **Tests:** unit + focused runtime replay byte-compare + regression.
- **Acceptance:** same status and byte-identical body on replay (or explicitly documented canonical-byte contract), no double-extend.
- **Risk:** migration on existing table; backward compat for existing rows.

### Phase B — Fingerprint contract clarification
- **Potential files/docs/tests:** `RenewalIdempotency.php`/service docs/tests only if contract changed; likely docs/test expectation update.
- **DDL:** no.
- **Decision needed:** keep defensive conflict branch; document that parameterless renewal cannot produce same-scope different fingerprint.

### Phase C — Safe rollback test
- **Potential files:** test harness only if disposable DB clone used; production seam only with owner authorization.
- **DDL:** none on live DB.
- **Acceptance:** prove rollback of claim+listing mutation after forced failure before commit.

## 10. Counts

- **PASS:** 8 (root cause identified; MySQL JSON normalization confirmed as divergence point; semantic replay confirmed; key not stored/logged; scope/tx/race handling code-consistent; cleanup verified in prior runs; migration unchanged)
- **FAIL:** 1 (strict byte-identical replay contract not satisfied by current JSON-column design)
- **BLOCKED:** 2 (safe mid-transaction forced-rollback proof under current constraints; fingerprint-conflict runtime scenario impossible by current contract)

## 11. Owner decisions required

1. **Replay contract:** accept semantic-equivalence only, or require strict byte-identical body replay? If byte-identical required, approve design option (A/B/C) and a new migration strategy.
2. **Fingerprint conflict:** confirm parameterless renewal means same-scope fingerprint conflict is defensive-only/unreachable; adjust acceptance tests/docs accordingly.
3. **Rollback proof:** authorize a safe test seam/clone strategy, or keep BLOCKED.

## 12. Final confirmations

- Read-only audit only. No production/test code changed. No DDL/DML. No renewal endpoint invoked. No users/listings created. No triggers. No wp-config/core/frontend/Hostinger/git destructive actions.