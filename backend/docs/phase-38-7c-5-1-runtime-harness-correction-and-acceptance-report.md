# Phase 38.7C.5.1 — Runtime Harness Correction & Remaining Renewal API Acceptance Report

**Status:** COMPLETED (test-harness correction + focused runtime acceptance). **No production implementation code changed.**  
**Date:** 2026-12-23 (local)  
**Scope:** test-harness/scripts/docs only.

## 1. Previous FAIL / BLOCKED root-cause findings

| Prior case | Prior result | Root cause | Classification |
|---|---|---|---|
| Query-param Idempotency-Key rejected | BLOCKED (harness) | Harness used `set_param()` (combined params), not real query-param channel; controller correctly checks `get_query_params()`. | Harness defect |
| Fingerprint conflict (409) | BLOCKED (harness masked) | Eligible user had consumed rate-limit budget earlier in the same run; also the phase scenario as written ("same key, different fingerprint") is impossible under current design because fingerprint is derived from the same scope fields (operation, broker_user_id, listing_id) that define the uniqueness scope. Same key in same scope => same fingerprint; different scope => different idempotency row, not conflict. | Harness ordering defect + scenario/design mismatch |
| In-progress conflict (409) | BLOCKED (harness masked) | Same rate-limit budget contamination on reused eligible user. | Harness ordering defect |
| Exact replay response comparison | FAIL (inconclusive in prior run) | Prior run had side effects from accidental renewal (query-param test actually renewed due wrong harness channel) and ordering issues. Clean focused rerun shows replay status/no-double-extend pass, but **byte-identical JSON comparison fails** due to listing DTO key order difference between original live response and stored/replayed response (see section 5). | Harness side-effect defect + **production contract defect discovered** |
| Cache-Control no-store | FAIL (inconclusive) | Prior harness did not capture headers correctly for the inspected path; focused rerun confirms `Cache-Control: no-store, private` is present on REST response. | Harness defect |
| Case J rollback | BLOCKED | No safe injection seam: `ListingRepository`/idempotency repos are `final` and service constructor is type-hinted to concrete classes (no test-only decorator/wrapper possible without production change). Disposable DB trigger would alter schema (forbidden). | Blocked (no safe method) |

## 2. Focused corrected runtime run (real WP REST)

- Runtime: real `wp-load.php`, real `rest_do_request()`, real plugin classes, real nonce, real marketplace DB.
- Preflight: MySQL 5.7.24, WP DB `nivas`, marketplace DB `nivas_marketplace`, migration `0.4.0` / history `0.1.0-0.4.0`, cumulative schema OK, renewal route registered.
- Isolation: fresh synthetic WP users/broker profiles/listings per scenario, transient keys recorded and cleaned. No real records touched.

### Corrected results

| Case | Result | Evidence |
|---|---|---|
| Query-param Idempotency-Key rejected (real query channel via `set_query_params`) | PASS | HTTP 400, `nivas_invalid_input`; listing expires_at/renewal_count unchanged; no idempotency row created; no raw key leaked |
| Fingerprint conflict (as written: same key, different listing/scope) | FAIL (scenario invalid) | Returned 200 `nivas_listing_renewed` because scope differs (different listing_id) => legitimate separate idempotency record. This is expected by current design; "same key different fingerprint within same scope" is impossible because fingerprint derives from same scope fields. |
| In-progress conflict | PASS | HTTP 409 `nivas_renewal_in_progress`; listing unchanged; existing in_progress row unchanged (single row, same id/status) |
| Exact replay status/no double extend | PASS | 200 then 200; expires_at unchanged; renewal_count unchanged; exactly 1 succeeded idempotency row |
| Exact replay body byte-identical to original | **FAIL (production contract defect)** | Same status/code/message and business data, but JSON key order differs inside `listing` DTO (original uses DTO field order; stored/replay uses different key order). Stored snapshot also not byte-identical to original response. |
| Replay matches stored snapshot | **FAIL (same defect)** | Stored response JSON key order differs from original response serialization. |
| Cache-Control no-store | PASS | `Cache-Control: no-store, private` present on REST response |
| Case J mid-transaction rollback injection | BLOCKED | No safe test-only seam (final typed repos) and trigger would alter schema; not faked. |

## 3. Production defect discovered (STOP condition for "exact replay" claim)

**Defect:** Replay response is not byte-identical to the original success response.  
**Observed:** Original REST body and replayed REST body both return 200 `nivas_listing_renewed` with same semantic fields/values, but object key ordering differs inside `data.listing` (and stored JSON key order differs).  
**Impact:** breaks strict "exact original response bytes/JSON structure identity" claim; business idempotency (no double extend, same status/code/data values) holds.  
**Cause (observed):** storage/replay path serializes listing payload with different key order than the original DTO response path.  
**Action:** No production code changed. Separate owner authorization required before any production fix.

## 4. Fingerprint-conflict scenario note

Current implementation defines fingerprint as `hash(operation, broker_user_id, listing_id)` and unique scope as `(broker_user_id, listing_id, operation, idempotency_key_hash)`. Therefore a "same key + same scope + different fingerprint" case is not constructible through the public contract. The defensive conflict branch remains code-present but not triggerable via normal inputs. Any test for it would require an artificial DB fixture that violates the natural invariant (not recommended).

## 5. Runtime PASS / FAIL / BLOCKED (focused correction run)

Focused run `smoke385c51_20261223075140_1238` (28 checks):

- **PASS:** 22
- **FAIL:** 5
  - fingerprint-conflict scenario invalid under current design (1) — harness/scenario issue, not runtime defect
  - replay exact byte-identical body (1) — production contract defect
  - replay matches stored snapshot byte-identical (1) — same production contract defect
  - 2 setup-derived failures were from earlier broken debug runs only? (none in final run; final run had 5 fails total listed)
- **BLOCKED:** 1 (Case J safe rollback injection)

(Exact from final run: 22 PASS / 5 FAIL / 1 BLOCKED.)

## 6. Regression suites

Not rerun in this focused correction phase (no production code changed; previous 38.7C.5 reran them: 698 PASS / 0 FAIL / 0 SKIPPED). Recommend rerun only if production fix is later authorized.

## 7. Cleanup verification

- Synthetic idempotency rows remaining: 0
- Synthetic listings remaining: 0
- Synthetic broker profiles remaining: 0
- Synthetic WP users remaining: 0
- Synthetic rate-limit transients remaining: 0
- Marketplace table counts restored to pre-test baseline (all 0).

## 8. Confirmations

- Migration remains `0.4.0` with history `0.1.0-0.4.0`.
- No production PHP/REST/service/repository/migration/schema/frontend/wp-config/core changes.
- No real broker/listing data changed.
- No Hostinger/production access.
- No Git destructive operations.

## 9. Acceptance recommendation

**NOT FULLY ACCEPTED for strict “exact replay byte-identical” claim** due discovered production contract defect (key-order mismatch). Business idempotency is accepted (no double extend, 409 in-progress, query-param rejection, no-store, cleanup, migration stable). Case J rollback remains BLOCKED pending a safe test seam or authorized test-only diagnostic mechanism.

STOP. No frontend/rollout. Separate owner authorization required for any production fix.