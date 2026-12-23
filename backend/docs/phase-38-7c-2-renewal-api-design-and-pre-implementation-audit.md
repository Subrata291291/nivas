# Phase 38.7C.2 — Broker Listing Renewal API Design & Pre-Implementation Audit

**Status:** DESIGN AND AUDIT ONLY (read-only). No production code modified.  
**Date:** 2026-12-23 (local)  
**Project root:** `C:\Users\ASUS\Desktop\nivas`  
**WP root:** `C:\MAMP\htdocs\nivas`  
**Plugin:** `backend/wordpress/wp-content/plugins/nivas-marketplace/`  
**Migration state:** code/registry includes 0.4.0; live marketplace migration history remains `0.3.0`; Migration 0.4.0 verified only on disposable MySQL 5.7.24 DB (Phase 38.7C.1.3). **Renewal endpoint not implemented/enabled.**

## 1. Executive summary

The renewal **business math/foundation** exists in `ListingService::renew_listing()` and is largely aligned with approved rules (eligible broker gate, owner check under tx+`SELECT ... FOR UPDATE`, approved/published-only, 720h extension, active extends from `expires_at`, expired extends from now UTC, renewal_count +1, `last_renewed_at`/`updated_at` UTC, preserves `published_at`). 

The renewal **API/idempotency path is not ready**. There is no `/broker/listings/{id}/renew` route, no controller method, no `Idempotency-Key` header extraction/validation, no idempotency claim/replay/conflict workflow, no integration with `RenewalIdempotency`/`ListingRenewalIdempotencyRepository`, and no original-response snapshot persistence. The existing `renew_listing()` would double-extend on repeated successful requests (sequentially after row lock release) because it has no durable dedupe.

The 0.4.0 schema and reusable idempotency code utilities exist and were verified (disposable DB + unit/contract tests), but **Migration 0.4.0 is not executed on the real marketplace DB** and endpoint enablement is blocked until migration is separately approved/applied/verified and idempotency workflow is implemented.

**Readiness:** NOT READY FOR IMPLEMENTATION WITHOUT EXPLICIT OWNER AUTHORIZATION for implementation phase; endpoint remains blocked until 0.4.0 live apply+verify and full idempotent integration are complete.

## 2. Existing implementation audit

### 2.1 `ListingService::renew_listing()` (actual)

Source: `includes/Services/ListingService.php`.

| Check | Finding | Classification |
|---|---|---|
| Eligibility gate | Calls `require_eligible_broker_for_mutation()`; requires auth>0, profile exists, `email_verified_at` non-empty, `verification_status==='verified'`, `account_status==='active'`; returns 403 `nivas_forbidden` generic. | PASS |
| Ownership | Locks row (`find_by_id_for_update`) then checks `broker_user_id` matches; returns 404 not found if missing/not owner. | PASS |
| Listing state | Requires `approved` + `published`; rejects otherwise with 409 `nivas_listing_not_renewable`. Withdrawn is implicitly excluded. | PASS |
| Transaction handling | `begin_transaction()` before lock; rollback on all failure/exception paths; commit on success. | PASS |
| Row locking | `SELECT ... FOR UPDATE` via `ListingRepository::find_by_id_for_update()`. | PASS |
| Expiry calculation | `calculate_renewal_expires_at()` uses UTC DateTimeImmutable `!Y-m-d H:i:s.u`; active (`expires_at > now`) extends from `expires_at`; expired extends from now; +720h. | PASS |
| Renewal counter | `renewal_count + 1` computed in service; passed to `mark_renewed()`. | PASS (but no idempotency guard) |
| UTC timestamps | Uses `UtcTimestamp::now()` (UTC microseconds) for `now`, `last_renewed_at`, `updated_at`. | PASS |
| Error handling | Controlled codes/messages; no SQL leakage; exception path rolls back and returns 500. | PASS |
| Rollback behavior | Rollback on invalid ownership/state/expiry/update failure/exception. | PASS |
| Idempotency key/fingerprint/claim/replay | **None.** No `Idempotency-Key`, no repo, no dedupe. | GAP |
| Duplicate-key race / 1062 | None. | GAP |
| Response snapshot / exact replay | None; response rebuilt after commit by DB read. | GAP |
| Original-success response persistence | None. | GAP |
| Renewal update guard | `mark_renewed()` WHERE only `id=%d` (no owner/state/expires/count guard). Safe in current locked flow but weaker than other guarded updates. | RISK |

### 2.2 `ListingRepository::mark_renewed()` (actual)

Source: `includes/Repositories/ListingRepository.php`.

- Updates `expires_at, renewal_count, last_renewed_at, updated_at WHERE id=%d` only.
- No ownership/state/expected-expiry/expected-count guard.
- No integration with idempotency table.

Classification: **RISK** (strengthen WHERE guard during implementation).

### 2.3 REST/controller/route (actual)

Sources: `includes/REST/BrokerListingController.php`, `includes/REST/RestRegistrar.php`.

- No renew route registered. `BrokerListingController` exposes create/list/get/patch/withdraw/submit only.
- No `renew()` controller method.
- Existing mutation permission pattern is correct: logged in + `nivas_manage_own_account` + `Nonce::verify_rest_request($request)`.
- Controller resolves owner from `get_current_user_id()` only; never from body.
- `service_response()` applies `no-store` and returns `{code,message,data?}`.

Classification: **GAP** (endpoint missing; must remain disabled until migration 0.4.0 applied+verified and idempotent workflow implemented).

### 2.4 Renewal idempotency components (actual)

Sources: `includes/Utils/RenewalIdempotency.php`, `includes/Repositories/ListingRenewalIdempotencyRepository.php`.

| Check | Finding | Classification |
|---|---|---|
| Key validation/normalization | Header value must be string, no surrounding whitespace, length 16-128, `[A-Za-z0-9._:-]`; returns controlled invalid-input error payload. | PASS |
| Secure key hashing | SHA-256 hash (`hash('sha256', raw)`); raw key not stored by repo SQL. | PASS |
| Fingerprint generation | SHA-256 over canonical JSON `{"operation":"renew_listing","broker_user_id":<int>,"listing_id":<int>}`. | PASS |
| Response JSON serialization | Deterministic `json_encode` with `JSON_UNESCAPED_SLASHES|JSON_UNESCAPED_UNICODE`; stores body `{code,message,data}` only. | PASS (API-level JSON body) |
| Exact replay feasibility | `outcome_for_existing_row()` returns stored status/code/message/data for same fingerprint+succeeded row. Does not rebuild DTO. | PASS (component-level) |
| Duplicate-key handling (MySQL 5.7.24) | Repo detects 1062 via mysqli errno / numeric errno; `outcome_after_duplicate_key()` re-reads scope and classifies. | PASS (component-level) |
| Transaction isolation/atomicity | Repo methods are building blocks only; caller owns tx. No service integration yet. | GAP (integration missing) |
| Concurrent request handling | No endpoint/service orchestration yet. | GAP |
| In-progress handling | Classified as 409 `nivas_renewal_in_progress`. | PASS (component-level) |
| Missing-record-after-1062 | Returns 500 `nivas_listing_renewal_idempotency_anomaly`. | PASS (component-level) |

### 2.5 Migration 0.4.0 (actual)

Source: `includes/Database/Migration_0_4_0.php`.

- Table `nivas_listing_renewal_idempotency` with approved columns/indexes/unique/FK (listing FK RESTRICT/CASCADE; no broker FK).
- `idempotency_key_hash`/`request_fingerprint` CHAR(64) ascii_bin; `status` enum in_progress/succeeded default in_progress; `response_json` JSON null.
- Cumulative schema verification fixed (Phase 38.7C.1.2). Disposable MySQL 5.7.24 verification passed (Phase 38.7C.1.3). Live marketplace DB still at 0.3.0.

Classification: **PASS (code/verification)** / **GAP (live migration not executed)**.

## 3. Approved business rules (binding)

### 3.1 Renewal eligibility
- Authenticated broker only.
- Capability: `nivas_manage_own_account`.
- Valid WP REST nonce for cookie-auth mutation.
- Broker must be eligible: `email_verified_at` present, `verification_status='verified'`, `account_status='active'`.
- Listing must belong to authenticated broker.
- Listing must be `approved` and `published`.
- Ineligible/unauthorized/invalid requests must not modify listing or idempotency state.

### 3.2 Renewal calculation
- Validity extension: 30 days / 720 hours.
- Active listing (`expires_at > now_utc`): extend from existing `expires_at`.
- Expired listing: extend from current UTC time.
- Increment `renewal_count` exactly once per successful renewal.
- Update `last_renewed_at` = UTC now.
- Preserve listing identity, ownership, `published_at`.

### 3.3 Idempotency rules
- `Idempotency-Key` HTTP header only.
- Retention: 7 days (cleanup deferred).
- Same key + same fingerprint + succeeded => replay original response exactly (API-level JSON body/status/code).
- Same key + different fingerprint => HTTP 409 `nivas_idempotency_key_conflict`.
- Duplicate while processing/in-progress => HTTP 409 `nivas_renewal_in_progress`.
- Failed renewal rolls back idempotency claim and listing mutation.
- No permanent in-progress record after failed transaction.
- 1062 duplicate-key race: rollback tx, reread existing record, classify.
- Never automatically reclaim stale `in_progress` records.

### 3.4 Database architecture
- Table: `nivas_listing_renewal_idempotency` (Migration 0.4.0).
- Unique key: `(broker_user_id, listing_id, operation, idempotency_key_hash)`.
- Response snapshot: MySQL JSON (`response_json`) + `response_http_status` + `response_code`.
- Broker FK intentionally omitted; ownership application-enforced.
- Cleanup architecture: WP-CLI + server cron, future implementation only.

## 4. Proposed REST API contract

### 4.1 Endpoint

`POST /wp-json/nivas/v1/broker/listings/{id}/renew`

**Method/route note:** POST (non-idempotent by transport; business idempotency enforced by required `Idempotency-Key`).

### 4.2 Authentication / authorization

- `permission_callback`: logged in + `current_user_can('nivas_manage_own_account')` + `Nonce::verify_rest_request($request)` (same mutation pattern as existing broker listing mutations).
- Service-level gate: `require_eligible_broker_for_mutation()` must pass before renewal mutation.
- Owner identity source: `get_current_user_id()` only. Never request body.
- Cross-broker access: listing ownership checked under row lock; non-owner returns 404 (no existence leak).

### 4.3 Required headers

- `X-WP-Nonce`: required for cookie-authenticated REST mutation (existing pattern).
- `Idempotency-Key`: required; 16-128 chars; `[A-Za-z0-9._:-]`; no surrounding whitespace; header only.
- `Content-Type`: if body present, JSON; but body must be empty/absent (see below).

### 4.4 Request body

- **No business body fields.** 
- Reject unknown JSON keys / unsupported body params with 400 `nivas_invalid_input`.
- Do not accept `broker_user_id`, `expires_at`, `renewal_count`, `last_renewed_at`, `status`, timestamps, or idempotency key in body/query.

### 4.5 Success response (first successful renewal)

HTTP `200` (or `201` not recommended; renewal is state transition on existing resource). Use `200` for consistency with existing mutation responses.

```json
{
  "code": "nivas_listing_renewed",
  "message": "Listing renewed.",
  "data": {
    "listing": { /* existing own_listing_dto shape */ }
  }
}
```

`data.listing` is sanitized `own_listing_dto` snapshot (no broker PII beyond existing allowed fields). No raw idempotency key.

### 4.6 Replay response

For same broker + same listing + same operation + same key hash + same fingerprint and existing `succeeded` record:

- HTTP status: original stored status (200).
- Body: original stored JSON payload (`code`,`message`,`data`) exactly as stored.
- No renewal mutation, no renewal_count increment, no expires_at change.
- No rebuild from current listing state.

### 4.7 Error behavior

| Condition | HTTP | code |
|---|---:|---|
| Missing/invalid/malformed `Idempotency-Key` (including body/query key) | 400 | `nivas_invalid_input` |
| Invalid listing id / invalid params / unknown body fields | 400 | `nivas_invalid_input` |
| Not authenticated | 401 | `nivas_unauthorized` |
| Missing/invalid nonce (cookie auth) | 403 | `nivas_missing_nonce` / `nivas_invalid_nonce` |
| Not permitted / not eligible broker | 403 | `nivas_forbidden` |
| Listing not found / not owned | 404 | `nivas_listing_not_found` |
| Listing not renewable (not approved/published), invalid expiry state, withdrawn/invalid transition | 409 | `nivas_listing_not_renewable` / `nivas_listing_invalid_transition` as applicable |
| Same key + different fingerprint | 409 | `nivas_idempotency_key_conflict` |
| Same key in-progress / duplicate while processing | 409 | `nivas_renewal_in_progress` |
| 1062 race but record missing after reread | 500 | `nivas_listing_renewal_idempotency_anomaly` |
| Stored replay JSON invalid/corrupt | 500 | `nivas_listing_renewal_idempotency_anomaly` |
| DB/transaction failure | 500 | `nivas_listing_renew_failed` / `nivas_internal_error` (controlled) |

Notes: 422 not required by existing conventions; use 400 for validation/input, 409 for state/conflict. Do not leak SQL/exception details.

### 4.8 Rate limiting

- No existing rate-limit mechanism observed in plugin code for these routes. **OWNER DECISION REQUIRED / RISK** for production.
- Minimum design recommendation: gateway/WAF or WP-level rate limit per broker/IP for renew endpoint before production; do not block local implementation design.

### 4.9 Cache-control

- `Cache-Control: no-store` (existing `service_response()` / `SafeError` patterns already apply).

## 5. Transaction lifecycle (proposed implementation sequence)

1. **Authenticate/authorize (pre-tx):** WP logged-in + `nivas_manage_own_account` + REST nonce. Resolve `broker_user_id = get_current_user_id()`.
2. **Validate request (pre-tx):** listing id positive int; reject unknown body/query params; require `Idempotency-Key` header only; normalize/validate key (16-128, allowed chars, no whitespace). Compute `key_hash = sha256(raw)`.
3. **Build fingerprint (pre-tx):** `RenewalIdempotency::fingerprint($broker_user_id, $listing_id, 'renew_listing')`.
4. **Eligibility gate (pre-tx or early):** require eligible broker profile (verified email, verified business, active). If not eligible, return 403; no DB writes.
5. **Start transaction.**
6. **Lock listing row:** `SELECT ... FROM nivas_listing WHERE id=? FOR UPDATE`.
7. **Validate listing:** exists, owner matches, `approved/published`, `expires_at` valid UTC. On failure rollback; return 404/409; no idempotency row insert.
8. **Lock/check idempotency row:** `SELECT ... FOR UPDATE` by unique scope `(broker_user_id, listing_id, operation, key_hash)`.
9. **If row exists:**
   - succeeded + same fingerprint => rollback tx (no mutation), return stored original response replay.
   - succeeded + different fingerprint => rollback tx, return 409 conflict.
   - in_progress => rollback tx, return 409 renewal in progress.
   - unexpected status/payload => rollback tx, return 500 anomaly.
10. **Claim idempotency key:** insert in_progress row (`status='in_progress'`, hashes, ids, operation, created/updated UTC). If insert hits 1062 duplicate key, rollback tx and go to duplicate-key reread flow.
11. **Execute renewal:** compute new expires (`+720h` from expires_at when active, else from now), `renewal_count+1`, `last_renewed_at=now`, `updated_at=now`.
12. **Persist listing mutation:** guarded UPDATE (id + broker_user_id + approved/published + expected expires_at/renewal_count as applicable). If no rows affected, rollback + 409/500.
13. **Build original response snapshot:** sanitized `own_listing_dto` after update (or from known values), wrap as `{code,message,data}`; encode deterministic JSON for storage.
14. **Mark idempotency succeeded:** update idempotency row to succeeded with `response_http_status=200`, `response_code`, `response_json`, `completed_at=now`, `updated_at=now`.
15. **Commit.**
16. **Return original success response.**

**Duplicate-key race (1062) path:**
- On 1062 from claim insert: rollback entire tx immediately (must happen before listing mutation). 
- Reread idempotency row by scope (new read/tx-safe read). 
- Classify: same fingerprint succeeded => replay; different fingerprint => 409; in_progress => 409; missing row => 500 anomaly.
- Never continue using rolled-back tx.

**Failure handling:** any exception/failed write before commit => rollback; no listing mutation persisted; no succeeded idempotency record persisted.

## 6. Idempotency and concurrency design

| Scenario | Expected behavior | Design mechanism | Classification |
|---|---|---|---|
| Same key + same payload, sequential repeat | First renews; second replays identical original 200; no count/expiry change. | Unique scope row + succeeded replay by fingerprint. | PASS (design) / GAP (impl) |
| Same key + same payload, concurrent | One commits; other gets 1062 or sees in_progress/succeeded; final result replay/conflict per state; only one renewal. | Unique key + tx + row lock + 1062 rollback+reread. | PASS (design) / GAP (impl) |
| Same key + different payload/fingerprint | 409 conflict; no renewal. | Fingerprint compare on existing row. | PASS (design) / GAP (impl) |
| Duplicate while processing | 409 in_progress. | status check. | PASS (design) / GAP (impl) |
| Different keys same listing | Separate logical requests; both may renew sequentially; each gets own idempotency row. | Different key hash unique rows + listing row lock serializes updates. | PASS (design) / GAP (impl) |
| Failure before commit | Rollback claim+renewal; retry allowed. | Single tx. | PASS (design) / GAP (impl) |
| Failure after commit before response | Client retries same key; stored success replay. | Success row persisted before commit. | PASS (design) / GAP (impl) |
| Committed in-progress anomaly | 409, no mutation; ops investigation. | Explicit status branch. | PASS (design) |
| 1062 but missing row on reread | 500 anomaly. | `outcome_after_duplicate_key()`. | PASS (component) |

MySQL 5.7.24 notes: InnoDB row locks/unique indexes/JSON/DATETIME(6) supported. No `SKIP LOCKED`/`NOWAIT`/CHECK-constraint reliance.

## 7. Database compatibility

- Migration 0.4.0 schema: MySQL 5.7.24 compatible (verified on disposable 5.7.24 in 38.7C.1.3).
- No JSON path operators requiring MySQL 8-only behavior are needed.
- `datetime(6)` and UTC app timestamps already used.
- 1062 duplicate key is standard MySQL behavior.
- Transactional DML around InnoDB rows is supported; DDL is not involved in request path.

Classification: **PASS**.

## 8. Security assessment

| Area | Finding | Classification |
|---|---|---|
| Cross-broker access prevention | Ownership checked after auth and under row lock; non-owner 404. | PASS |
| Authorization enforcement | Existing mutation pattern uses capability + nonce; service checks eligible broker. | PASS |
| REST nonce | Required by `auth_broker_mutation_permission()`. | PASS |
| Prepared SQL | Existing repos use `PreparedSql`/prepared statements. | PASS |
| Input validation | Key validation exists in utility; listing id validation exists in controller patterns; unknown body params must be rejected in implementation. | GAP (controller integration) |
| Idempotency-key hashing | SHA-256 hash only; raw key not stored. | PASS |
| Sensitive data leakage | DTO excludes broker PII; no raw key in response/logs by design. Must ensure no debug logging. | RISK |
| Replay integrity | Stored JSON body + status/code; fingerprint binds scope to broker/listing/operation. | PASS (design) |
| Race conditions | Needs tx+lock+unique+1062 flow integration. | GAP |
| Audit logging | No dedicated renewal audit log. Existing system has no obvious structured audit sink for this action. | OWNER DECISION REQUIRED / RISK |

## 9. Cleanup architecture (future only)

- Mechanism: WP-CLI command + server cron (owner-approved architecture).
- Delete only `status='succeeded'` and `completed_at < UTC_NOW() - INTERVAL 7 DAY`.
- Never delete `in_progress` rows automatically.
- Bounded batches (e.g. 500-1000) in own transaction; rerunnable/idempotent.
- Run outside request transactions.
- Log deleted count/cutoff/errors; no secrets.
- Not implemented in this phase.

## 10. Test strategy

### Unit
- Key normalization/validation (already exists) — extend for header-missing/body-key rejection cases.
- Fingerprint determinism (exists).
- Response JSON canonicalization/storage (exists).
- 1062 errno detection (exists).
- Outcome mapping (exists).
- Renewal expiry calculation active/expired/invalid (exists in 38.3 foundation).

### Integration (isolated disposable MySQL 5.7.24, no live DB)
- Migration 0.4.0 cumulative apply/verify (exists, passing).
- First renewal success (active listing extends from expires_at).
- First renewal success (expired listing extends from now UTC).
- Same key + same fingerprint replay returns identical stored response; no count/expiry change.
- Same key + different fingerprint => 409 conflict; no mutation.
- Missing/invalid idempotency key => 400; no mutation.
- Body/query key rejected; unknown body fields rejected.
- Duplicate in-progress => 409.
- 1062 race simulation (insert conflict path) => rollback+reread+classify.
- Failure before commit => no renewal mutation, no succeeded idempotency row.
- Unexpected in-progress row => 409.
- Non-owner => 404.
- Ineligible broker / missing nonce / missing capability => 401/403.
- Withdrawn/pending/rejected listing not renewable => 409.
- Different keys same listing => two sequential renewals allowed.
- Replay does not rebuild from changed listing state (stored payload returned).

### Runtime/local WP smoke (after migration 0.4.0 live apply+verify, authorized)
- POST renew with Idempotency-Key succeeds.
- Repeat same key returns identical response.
- Different fingerprint same key returns 409.
- Missing key returns 400.
- Concurrent/rapid duplicate requests observed as 409/ replay (limited local proof).

### Not covered by automation
- True multi-process race proof (limited).
- Production rate limiting/WAF.
- Server cron/CLI cleanup (not implemented).

## 11. Implementation file inventory

### Modify (expected)
- `backend/wordpress/wp-content/plugins/nivas-marketplace/includes/Services/ListingService.php` — add idempotent renew workflow (or dedicated method) integrating idempotency repo/util; preserve existing non-idempotent method only if needed internally but endpoint must use idempotent path.
- `backend/wordpress/wp-content/plugins/nivas-marketplace/includes/REST/BrokerListingController.php` — add renew route handler, header extraction, body rejection, service call.
- `backend/wordpress/wp-content/plugins/nivas-marketplace/includes/REST/RestRegistrar.php` — no change needed if controller registers own routes (already registers controller); only if route placement differs.
- `backend/wordpress/wp-content/plugins/nivas-marketplace/includes/Repositories/ListingRepository.php` — strengthen `mark_renewed()` WHERE guard (owner/state/expected expires/count/updated precondition) for defense in depth.

### Create (expected)
- `backend/wordpress/wp-content/plugins/nivas-marketplace/tests/phase-38-7c-2-broker-listing-renew-idempotency.php` (or similar) — integration/contract tests.

### May require careful consideration (no code now)
- `includes/Repositories/ListingRenewalIdempotencyRepository.php` — maybe add helper for claim+lookup pattern; current methods may be sufficient.
- `includes/Utils/RenewalIdempotency.php` — maybe add response builder helper; current methods may be sufficient.

### Do not touch
- Migration 0.1.0-0.4.0 classes unless defect found (none).
- `Migrations.php` registry (already includes 0.4.0).
- Unrelated controllers/services/frontend/wp-config/WP core.

## 12. Risks and unresolved decisions

| ID | Type | Item |
|---|---|---|
| R1 | GAP | Renewal endpoint/controller/route not implemented. |
| R2 | GAP | `renew_listing()` has no idempotency integration. |
| R3 | GAP | No original response snapshot persistence/replay in service flow. |
| R4 | GAP | No 1062 duplicate-key transaction orchestration in service. |
| R5 | GAP | Live Migration 0.4.0 not executed on real marketplace DB (history remains 0.3.0). |
| R6 | RISK | `mark_renewed()` WHERE clause guards only by id. |
| R7 | RISK | No rate limiting/throttling for renew endpoint. |
| R8 | RISK | Stale committed `in_progress` rows (should not occur) have no automated reclaim; would block key until ops intervention (by design). |
| R9 | RISK | True concurrent race proof limited in local single-process tests. |
| R10 | RISK | Replay returns stored JSON body/status/code; transport headers (Date etc.) not byte-identical (acceptable per design). |
| D1 | OWNER DECISION REQUIRED | Explicit authorization to implement Phase 38.7C.2 renewal API code. |
| D2 | OWNER DECISION REQUIRED | Separate explicit authorization to execute Migration 0.4.0 on real local marketplace DB before enabling endpoint. |
| D3 | OWNER DECISION REQUIRED | Rate-limiting policy for renewal endpoint (application/WAF/server). |
| D4 | OWNER DECISION REQUIRED | Audit logging/observability sink for renewal/idempotency anomalies (if required). |
| D5 | OWNER DECISION REQUIRED | Whether to strengthen `mark_renewed()` WHERE guard to include owner + approved/published + expected expires_at/renewal_count (recommended). |
| D6 | OWNER DECISION REQUIRED | Error code for invalid key: reuse `nivas_invalid_input` (recommended) vs dedicated code. |

## 13. Implementation readiness assessment

**Assessment: NOT READY FOR LIVE ENABLEMENT; DESIGN READY PENDING OWNER AUTHORIZATION.**

- Business rules and migration/idempotency design are approved and documented.
- Migration 0.4.0 code is implemented and disposable-DB verified, but **not executed on real marketplace DB**.
- Renewal service/controller integration is missing (core GAPs R1-R4).
- No code must be changed in this audit phase.

### Counts

- **PASS:** 18
- **GAP:** 8
- **RISK:** 5
- **OWNER DECISION REQUIRED:** 6

(Counts are audit categories; some items overlap risk/decision.)

### Recommended next step (after owner authorization)
1. Owner authorizes Phase 38.7C.2 implementation.
2. Implement idempotent renewal service + controller + tests (no live migration).
3. Separately authorize and execute Migration 0.4.0 on real local marketplace DB; verify schema/history.
4. Run runtime smoke (synthetic data) and enable endpoint only after verification.
5. Defer cleanup command/cron to later authorized phase.