# Phase 38.7 — Listing Lifecycle & Renewal Idempotency Architecture Design

**Status:** Documentation-only design/contract (Phase 38.7.1 owner-decision alignment applied). **No PHP implementation, no REST endpoint implementation, no React/wp-config/core changes, no DB writes, no DDL, no migration execution.**  
**Date:** 2026-12-22 (local)  
**Project root:** `C:\Users\ASUS\Desktop\nivas`  
**WP root (local):** `C:\MAMP\htdocs\nivas`  
**DBs:** WP `nivas`; marketplace `nivas_marketplace` (dedicated connection only)  
**Migration:** `0.3.0` (current; not run/rerun)  
**REST namespace:** `/wp-json/nivas/v1/`

## 1. Executive summary

This phase designs (A) broker listing withdrawal + rejected-listing resubmission workflows/contracts and (B) durable renewal idempotency architecture required before exposing renewal as an API.

**Part A (withdrawal/resubmission):** Existing schema already supports the needed states without schema change: `publication_status='withdrawn'` exists; rejected listings remain `moderation_status='rejected', publication_status='unpublished'`; resubmission can transition back to `pending/unpublished` and clear prior decision fields. Existing service/repo foundation already contains `withdraw_listing()` and `resubmit_rejected_listing()` logic (not REST-exposed) but implementation must be aligned to the final owner decisions below before endpoint exposure.

**Part B (renewal idempotency):** The approved renewal math is already implemented in foundation code, but **durable idempotency is missing and is a blocker** (Phase 38.3.1). In-memory-only protection is explicitly insufficient. A new marketplace table is required. This document proposes `nivas_listing_renewal_idempotency` (exact columns/indexes/FKs/UTC/5.7.24-safe migration strategy) and a single-transaction + row-lock + unique-key claim/replay flow that prevents double-extension on retries/concurrent duplicates and returns the **exact original successful response** for the same key+same fingerprint.

All 10 owner decisions listed in §1.1 are **binding**. Migration 0.4.0 remains a **proposal** requiring separate owner approval before any DDL execution; architecture approval does not authorize migration execution.

### 1.1 Binding owner decisions (final)

| # | Decision | Approved choice (binding) |
|---:|---|---|
| 1 | Withdrawal from rejected/unpublished listing | **DISALLOW** |
| 2 | Pending revision during withdrawal | **PRESERVE** pending revision record/status |
| 3 | Resubmission of withdrawn listing | **DISALLOW** |
| 4 | Previous rejection history after resubmission | **CLEAR** existing active rejection fields |
| 5 | Idempotency key transport | **`Idempotency-Key` header only** |
| 6 | Successful replay response | Return **identical original response** |
| 7 | Duplicate request while processing | **HTTP 409 Conflict** |
| 8 | Failed renewal attempt persistence | **Rollback claim; store successful results only** |
| 9 | Idempotency record retention | **7 days** |
| 10 | Renewal endpoint enablement | Only after **migration 0.4.0 is applied and schema verified** |

No new business rule is added beyond these decisions.

## 2. Existing schema audit

### 2.1 `nivas_listing` (Migration 0.2.0, existing)

Relevant columns (actual): `id` PK AI; `broker_user_id` FK -> `nivas_broker_profile.broker_user_id` (RESTRICT/CASCADE); content fields (`title`,`description`,`property_type`,`city`,`area_locality`,`approx_map_cell`,`price_minor_units`,`currency_code`,`details_json`); `moderation_status` ENUM(`pending`,`approved`,`rejected`) DEFAULT `pending`; `moderation_decided_at` DATETIME(6) NULL; `moderation_decided_by_user_id` BIGINT UNSIGNED NULL; `moderation_rejection_reason` VARCHAR(500) NULL; `publication_status` ENUM(`unpublished`,`published`,`withdrawn`) DEFAULT `unpublished`; `published_at` DATETIME(6) NULL; `expires_at` DATETIME(6) NULL; `renewal_count` INT UNSIGNED NOT NULL DEFAULT 0; `last_renewed_at` DATETIME(6) NULL; `created_at`/`updated_at` DATETIME(6) NOT NULL.

Indexes: `idx_listing_broker`, `idx_listing_public(publication_status,moderation_status,expires_at)`, `idx_listing_city_area`, `idx_listing_property_type`, `idx_listing_published_at`.

### 2.2 `nivas_listing_revision` (Migration 0.2.0, existing)

Relevant columns: `id`, `listing_id` FK -> `nivas_listing.id` (RESTRICT/CASCADE), `submitted_by_user_id`, `revision_payload` JSON, `revision_notes`, `status` ENUM(`pending`,`approved`,`rejected`) DEFAULT `pending`, `submitted_at`, `decided_at`, `decided_by_user_id`, `rejection_reason`, virtual `pending_key` with UNIQUE `uq_listing_one_pending(pending_key)`.

### 2.3 Existing service/repo behavior (implemented foundation, not REST-exposed for withdraw/resubmit/renew)

- `withdraw_listing()`: currently allows owner when `publication_status` is `unpublished` or `published` and uses no tx/row lock. **Implementation alignment required for 38.7A:** it must allow only `pending/unpublished` or `approved/published`, must disallow `rejected/unpublished` and already-withdrawn/unsupported states, and must use tx + `SELECT ... FOR UPDATE` + guarded update.
- `resubmit_rejected_listing()`: requires `moderation_status='rejected'` and `publication_status='unpublished'`; validates full normalized input; tx + row lock; clears decision fields and sets pending/unpublished. This matches binding decisions 3 and 4.
- `renew_listing()`: tx + row lock; requires approved/published; validates expiry; computes new expiry by approved rule (active extends from `expires_at`, expired extends from now UTC, +720h); increments `renewal_count`; sets `last_renewed_at=now`, `updated_at=now`; preserves `published_at`. **No idempotency key/record/replay; endpoint must remain unavailable until 0.4.0 is applied and schema verified.**
- Admin review (Phase 38.6) handles initial pending approval/rejection and pending-revision approval/rejection for approved/published listings. **Implementation alignment required:** admin approval/rejection of a pending revision must be rejected when parent listing is withdrawn (see §3.5).

### 2.4 Schema sufficiency

| Need | Existing schema support | Schema change needed |
|---|---|---|
| Withdraw listing (set withdrawn) | Yes (`publication_status='withdrawn'`) | No |
| Preserve pending revision on withdrawal | Yes (revision row unchanged) | No |
| Resubmit rejected listing to pending | Yes (status enums + decision fields) | No |
| Clear active rejection fields on resubmission | Yes (existing columns nullable/overwritable) | No |
| Renewal state update | Yes (`expires_at`,`renewal_count`,`last_renewed_at`,`published_at`) | No |
| Durable renewal idempotency | No table/unique key for operation idempotency | **Yes (new table, migration 0.4.0 proposal; separate owner approval required before DDL)** |
| New listing lifecycle statuses (draft/suspended/archived) | No | Not proposed |

## 3. Withdrawal contract

### 3.1 Purpose

Allow an authenticated, eligible broker to withdraw their own listing from active/public consideration without deleting the row or losing history.

### 3.2 Supported states (existing enums only) — binding

Withdrawal is allowed **only** for:
- `moderation_status='pending'`, `publication_status='unpublished'` (withdraw before review).
- `moderation_status='approved'`, `publication_status='published'` (withdraw after approval/publication; active or expired-by-time is still `publication_status='published'` in schema).

Withdrawal is **disallowed** for:
- `moderation_status='rejected'`, `publication_status='unpublished'` (Decision 1). A rejected listing must use the resubmission workflow.
- Already withdrawn listings (`publication_status='withdrawn'`).
- Any unsupported/invalid state combination.

No new status values. No schema changes.

### 3.3 Ownership and eligibility

- Actor: authenticated WP user; broker profile owner only (`listing.broker_user_id == current broker user id`).
- Capability/permission: `nivas_manage_own_account` + existing broker-authenticated permission callback.
- Broker eligibility (mutation gate, existing binding rule): `email_verified_at IS NOT NULL` AND `verification_status='verified'` AND `account_status='active'`. Generic 403 denial.
- Non-owner: return 404 (no existence leak) consistent with existing owner-scoped reads/mutations.
- Admin withdrawal: not in scope for this phase; admin moderation uses review endpoints.

### 3.4 Effect

On successful withdrawal:
- Set `publication_status='withdrawn'`.
- Set `updated_at=UTC now`.
- Preserve `moderation_status`, moderation decision fields, `published_at`, `expires_at`, `renewal_count`, `last_renewed_at`, content, ownership.
- No row deletion.

### 3.5 Pending revision interaction — binding (Decision 2)

If an approved/published listing has a pending revision and the broker withdraws the listing:
- Set listing `publication_status='withdrawn'`.
- **Preserve** the pending revision record and its existing status (`pending`). Do **not** auto-reject, auto-approve, delete, or mutate the pending revision row.
- Preserve historical revision information.
- Admin must **not** approve or reject that pending revision while its parent listing is withdrawn. Admin review endpoints must return a controlled conflict/invalid-transition error (409) for revision decision attempts when the parent listing is withdrawn.
- Broker/admin detail views may still show the preserved pending revision as historical/pending-review data only where authorized.

No new enum values or schema changes are used for this rule.

### 3.6 Public visibility / inquiry impact

- Withdrawn listings must not appear in public listing search/detail DTOs.
- Inquiry submission must be denied for withdrawn listings (and for expired/non-public listings as already approved).
- Broker own listing list/detail may still show withdrawn listing to owner (ownership + account active gate).

### 3.7 Duplicate/concurrent request handling

- Use tx + `SELECT ... FOR UPDATE` on listing row.
- Re-check ownership and allowed source state after lock.
- Update with guarded WHERE (`id`, `broker_user_id`, and exact allowed source-state predicate).
- Second concurrent/duplicate request after successful withdraw returns 409 `nivas_listing_invalid_transition` (no data change).

### 3.8 API contract (proposed)

**Endpoint:** `POST /wp-json/nivas/v1/broker/listings/{id}/withdraw`  
**Auth:** logged-in WP user + `nivas_manage_own_account` + eligible broker mutation gate + WP REST nonce.  
**Path params:** `id` (positive int).  
**Body:** empty object / no body (no client-controlled state fields). Unknown body fields rejected (400).

**Success 200**
```json
{
  "code": "nivas_listing_withdrawn",
  "message": "Listing withdrawn.",
  "data": { "listing": { /* own listing DTO */ } }
}
```

**Errors:** 400 invalid id/body, 401 unauthenticated, 403 not eligible/not permitted, 404 not found/not owner, 409 invalid transition/already withdrawn/rejected-unpublished/unsupported state, 500 controlled internal error.

## 4. Resubmission contract

### 4.1 Purpose

Allow an eligible broker to correct and resubmit a rejected listing for admin review without creating a new listing row.

### 4.2 Supported source state (existing enums only) — binding

Allowed source: `moderation_status='rejected'`, `publication_status='unpublished'` only.

Disallowed (binding):
- Pending initial listing (use existing PATCH update behavior defined in Phase 38.5).
- Approved/published listing (use revision flow; not resubmission).
- Withdrawn listing (Decision 3) — withdrawn listings cannot be resubmitted in MVP.
- Any other unsupported state combination.

No new status values.

### 4.3 Effect — binding (Decision 4)

On successful resubmission:
- Validate full listing payload with same `normalize_listing_input()` rules as create (complete normalized content required).
- Reuse the existing listing row; do not create a new listing row and do not create a revision row.
- Update editable content fields only.
- Set `moderation_status='pending'`.
- Set `publication_status='unpublished'`.
- Clear active rejection/decision fields:
  - `moderation_decided_at = NULL`
  - `moderation_decided_by_user_id = NULL`
  - `moderation_rejection_reason = NULL`
- Set `updated_at=UTC now`.
- Preserve `id`, `broker_user_id`, `published_at` (NULL), `expires_at` (NULL), `renewal_count`, `last_renewed_at`, `created_at`.

Historical rejection audit storage is **not** provided by the current schema. The approved MVP decision is to clear the active rejection fields on resubmission.

### 4.4 Ownership and eligibility

- Owner-only (server-side broker_user_id from authenticated user).
- Same mutation gate as create/update/withdraw.
- Non-owner => 404.

### 4.5 Admin review interaction

- Resubmitted listing becomes a normal pending initial listing (`pending/unpublished`) and appears in admin review queue.
- Admin approve/reject uses existing Phase 38.6 endpoints/rules.
- Previous rejection reason is cleared from the active listing row by resubmission (Decision 4 / MVP).

### 4.6 Public visibility

- Rejected/unpublished listing: not public.
- Resubmitted pending/unpublished listing: not public until admin approval.
- Withdrawn listing: not public and not resubmittable.

### 4.7 Duplicate/concurrent request handling

- Tx + `SELECT ... FOR UPDATE` on listing row.
- Re-check ownership and rejected/unpublished state after lock.
- Guarded UPDATE WHERE rejected/unpublished + owner + id.
- Concurrent duplicate resubmit requests: first succeeds (200); second sees state no longer rejected/unpublished and returns 409 `nivas_listing_invalid_transition`. No duplicate listing row.

### 4.8 API contract (proposed)

**Endpoint:** `POST /wp-json/nivas/v1/broker/listings/{id}/submit` (resubmission action; name matches 38.2 matrix)  
**Auth:** logged-in WP user + `nivas_manage_own_account` + eligible broker mutation gate + WP REST nonce.  
**Path params:** `id` (positive int).

**Body (JSON):** full editable listing payload (same fields as create), because resubmission updates content and returns listing to review.
```json
{
  "title": "...",
  "description": "...",
  "property_type": "apartment",
  "city": "...",
  "area_locality": "...",
  "approx_map_cell": "...",
  "price_minor_units": 1234500,
  "currency_code": "INR",
  "details_json": {"bedrooms": 2}
}
```

**Success 200**
```json
{
  "code": "nivas_listing_resubmitted",
  "message": "Listing resubmitted for review.",
  "data": { "listing": { /* own listing DTO */ } }
}
```

**Errors:** 400 invalid input, 401, 403, 404, 409 invalid transition/not resubmittable (including withdrawn), 500 controlled internal error.

## 5. Lifecycle state transition matrix

Existing schema enums only (`moderation_status`: pending/approved/rejected; `publication_status`: unpublished/published/withdrawn).

| Source state | Target state | Actor | Endpoint (existing/proposed) | Preconditions | Tx/lock | Public | Notes |
|---|---|---|---|---|---|---:|---|
| none | pending/unpublished | Broker | existing `POST /broker/listings` | eligible broker + valid payload | normal insert | No | initial submission |
| pending/unpublished | pending/unpublished (content updated) | Broker owner | existing `PATCH /broker/listings/{id}` | eligible owner; pending initial | tx+lock | No | direct edit, no revision row |
| pending/unpublished | approved/published | Admin | existing `POST /admin/listings/{id}/approve` | admin cap+nonce; pending initial | tx+lock listing | Yes (if broker eligible) | sets published_at/expires_at (+720h) |
| pending/unpublished | rejected/unpublished | Admin | existing `POST /admin/listings/{id}/reject` | admin cap+nonce; reason required | tx+lock listing | No | stores reason |
| pending/unpublished | withdrawn | Broker owner | proposed `POST /broker/listings/{id}/withdraw` | eligible owner | tx+lock | No | allowed (Decision 1 scope) |
| rejected/unpublished | pending/unpublished | Broker owner | proposed `POST /broker/listings/{id}/submit` | eligible owner; full valid payload | tx+lock | No | resubmission; clears decision fields (Decision 4) |
| rejected/unpublished | withdrawn | — | none | — | — | No | **DISALLOWED** (Decision 1) |
| approved/published | approved/published (pending revision created) | Broker owner | existing `PATCH /broker/listings/{id}` | eligible owner; no pending revision | tx/unique constraint path | Yes (old content) | revision only |
| approved/published + pending revision | approved/published (content applied) | Admin | existing `POST /admin/listings/{id}/approve` | admin cap+nonce; pending revision exists; parent not withdrawn | tx+lock listing+revision | Yes (new content) | published_at/expires_at preserved |
| approved/published + pending revision | approved/published (revision rejected) | Admin | existing `POST /admin/listings/{id}/reject` | admin cap+nonce; reason; parent not withdrawn | tx+lock listing+revision | Yes (old content) | revision history preserved |
| approved/published + pending revision | withdrawn + pending revision preserved | Broker owner | proposed `POST /broker/listings/{id}/withdraw` | eligible owner; listing approved/published | tx+lock listing only | No | listing withdrawn; pending revision preserved (Decision 2) |
| withdrawn + pending revision preserved | revision decision | Admin | existing admin approve/reject | — | — | No | **DISALLOWED** while parent withdrawn (Decision 2) |
| approved/published (active or expired by time) | approved/published (renewed) | Broker owner | proposed `POST /broker/listings/{id}/renew` | eligible owner; approved/published; valid expires_at; `Idempotency-Key` header; 0.4.0 applied+verified | tx+locks+idempotency claim | Yes | 720h rule; no cooldown/max |
| approved/published | withdrawn | Broker owner | proposed `POST /broker/listings/{id}/withdraw` | eligible owner | tx+lock | No | allowed |
| withdrawn | pending/unpublished | — | none | — | — | No | **DISALLOWED** in MVP (Decision 3) |
| withdrawn | withdrawn | Broker owner | proposed `POST /broker/listings/{id}/withdraw` | already withdrawn | tx+lock/read | No | 409 invalid transition |

Unsupported/no-schema states: draft, suspended, archived, cancelled revision status.

## 6. Renewal idempotency architecture

### 6.1 Approved renewal business rules (binding inputs)

- Active listing (`expires_at > now UTC`): extend from existing `expires_at`.
- Expired listing (`expires_at <= now UTC`): extend from current UTC time.
- Exactly 720 hours per successful renewal.
- No cooldown. No maximum renewal count.
- No payment/subscription dependency.
- Preserve `published_at`.
- Increment `renewal_count` by exactly 1 per successful renewal.
- Update `last_renewed_at` in UTC.
- Durable idempotency required (no in-memory-only claim).

### 6.2 Why durable storage is required

The current `renew_listing()` uses tx + row lock and correctly calculates expiry, but two distinct requests (retry after timeout, double-click, concurrent duplicate) can both succeed as separate business renewals and double-extend. Row lock alone only serializes; it does not dedupe logical requests. Therefore a durable unique idempotency record is required.

### 6.3 API shape and key transport — binding (Decision 5)

**Endpoint:** `POST /wp-json/nivas/v1/broker/listings/{id}/renew` (disabled/unavailable until migration 0.4.0 is applied and schema verified — Decision 10).

**Auth:** logged-in WP user + `nivas_manage_own_account` + eligible broker mutation gate + WP REST nonce.

**Required header (only):**
```http
Idempotency-Key: <opaque-key>
```

Rules:
- The idempotency key must be supplied only through the `Idempotency-Key` HTTP header.
- Do **not** accept the key in request body, query params, path, or alternate header names.
- Missing/invalid header => 400 `nivas_invalid_input`.
- Request body must be empty/no business payload; unknown body fields rejected (400).

### 6.4 Idempotency key format

- Client-generated opaque string, 16-128 chars, allowed chars `[A-Za-z0-9._:-]` (strict allowlist).
- No surrounding whitespace accepted.
- Server stores SHA-256 hash (`CHAR(64) CHARACTER SET ascii COLLATE ascii_bin`) of the exact accepted key value for lookup/uniqueness.
- The raw key is **not** stored in DB, not logged, and not included in responses.

### 6.5 Uniqueness scope

Unique scope (binding design): `(broker_user_id, listing_id, operation, idempotency_key_hash)`.

Rationale:
- Scoped to broker + listing + operation so the same key cannot be reused for a different listing or different operation.
- Includes `broker_user_id` even though listing implies owner, to prevent cross-owner misuse and support direct lookup.
- `operation` fixed to `renew_listing` for this flow.

### 6.6 Request fingerprint

Fingerprint = SHA-256 hash of canonical JSON payload:
```json
{"operation":"renew_listing","broker_user_id":123,"listing_id":456}
```
Canonicalization rules: fixed key order, no insignificant whitespace, UTF-8 JSON encoding, integer IDs. Renewal accepts no mutable business fields; if future body fields are ever approved, fingerprint must include canonicalized allowed fields and this design must be revised.

- Same key + same fingerprint => replay original success (Decision 6).
- Same key + different fingerprint => 409 `nivas_idempotency_key_conflict` (Decision 4/6 rules).

### 6.7 Persisted response/result — binding (Decision 6)

To satisfy identical replay, persist the exact sanitized successful response for the committed renewal:

- Store `response_http_status` (200), `response_code` (`nivas_listing_renewed`), and `response_json` (JSON body) for the success response.
- `response_json` must be the canonical, deterministic JSON serialization of the exact safe response body returned to the client.
- The stored response must contain no raw idempotency key, no secrets/tokens, no broker PII, and no raw DB internals. It may contain only the normal sanitized own-listing DTO/result fields already allowed by the endpoint.
- Replay path returns the stored HTTP status and stored JSON body **identically** (byte-equivalent JSON string or equivalent deterministic encoding). It must not rebuild business state, must not re-read mutable listing fields for response assembly, and must not increment `renewal_count` or alter `expires_at`.
- Successful result convenience columns (`result_expires_at`, `result_renewal_count`, `result_last_renewed_at`, `completed_at`) may be stored for audit/cleanup/debug, but the source of replay is the persisted successful response payload.

### 6.8 Duplicate replay / conflict / in-progress behavior — binding

| Case | Behavior |
|---|---|
| No existing record for key scope | Insert claim as `in_progress` in same tx, execute renewal, persist success response, commit, return 200 original success. |
| Existing `succeeded` record, same fingerprint | Return stored 200 response **identically** (replay). No listing update, no `renewal_count` increment, no `expires_at` change. |
| Existing `succeeded` record, different fingerprint | 409 `nivas_idempotency_key_conflict`. |
| Existing `in_progress` record (any fingerprint) encountered as committed row | 409 `nivas_renewal_in_progress`. **Operational anomaly requiring investigation** (should not occur in normal MVP flow because rollback removes uncommitted claims). |
| Duplicate insert race (MySQL 1062) | Roll back current tx; re-read existing row in a new transaction and apply replay/conflict/in-progress rule. |
| Failed renewal attempt before commit | Roll back entire transaction; no failed idempotency record retained; same key may be retried. |

No stale `in_progress` reclaim logic in MVP. No lease/processing-timeout architecture in MVP.

### 6.9 Concurrent duplicate suppression — MySQL 5.7.24/InnoDB safe strategy

**Single-transaction happy path (no duplicate key):**
1. Validate auth, capability, nonce, broker mutation eligibility, listing id, and `Idempotency-Key` header format. Compute `idempotency_key_hash` and `request_fingerprint`.
2. `BEGIN` transaction.
3. Lock listing row: `SELECT ... FROM nivas_listing WHERE id=? LIMIT 1 FOR UPDATE`.
4. Verify owner + `approved/published` + valid `expires_at` (same renewal rules). If not renewable, `ROLLBACK` and return 4xx/409 business error (no idempotency row inserted).
5. Check existing idempotency row: `SELECT ... FROM nivas_listing_renewal_idempotency WHERE broker_user_id=? AND listing_id=? AND operation='renew_listing' AND idempotency_key_hash=? LIMIT 1 FOR UPDATE`.
6. If exists:
   - `succeeded` + same fingerprint: `ROLLBACK` (no mutation) and return stored original 200 response.
   - `succeeded` + different fingerprint: `ROLLBACK` and return 409 `nivas_idempotency_key_conflict`.
   - `in_progress`: `ROLLBACK` and return 409 `nivas_renewal_in_progress` (operational anomaly for committed row).
7. If not exists, insert claim row (`status='in_progress'`, hashes, timestamps, null response/result fields).
8. Compute new expiry/count from locked listing row using approved rules.
9. Apply guarded renewal UPDATE (`mark_renewed` / equivalent WHERE id matches).
10. Build sanitized success response DTO and deterministic JSON response payload.
11. Update idempotency row to `succeeded` with `response_http_status`, `response_code`, `response_json`, result fields, `completed_at`, `updated_at`.
12. `COMMIT`. Return original 200 response.

**Duplicate-key race (1062) path:**
- Step 7 insert may fail with MySQL duplicate-key error (1062) when concurrent request wins first.
- On 1062/duplicate key: `ROLLBACK` the entire current transaction immediately. Do **not** attempt partial commit. This guarantees no partial renewal from the losing transaction.
- Start a new read transaction (or a normal read flow) and `SELECT` the existing idempotency row by unique scope (`FOR UPDATE` optional but safe) .
- If row is `succeeded` + same fingerprint: return stored original 200 response.
- If row is `succeeded` + different fingerprint: return 409 `nivas_idempotency_key_conflict`.
- If row is `in_progress`: return 409 `nivas_renewal_in_progress` (concurrent processing/committed anomaly; client may retry same key later, but normal single-tx MVP should not commit in_progress rows).

**Guarantees supported by this design:**
- Unique index prevents two committed claims for same scope/key.
- Listing row `FOR UPDATE` serializes renewal state changes per listing.
- Single tx for claim+renew+success persistence means either full success commits or nothing commits.
- Exactly one successful renewal for the same logical idempotency request.
- Losing duplicate replays committed original success when fingerprint matches.
- Different fingerprint gets 409.

**Not claimed:** no in-memory lock, no cross-process mutex outside MySQL, no stale-claim auto-recovery.

### 6.10 Transaction and row-lock strategy

- Use dedicated DB transaction APIs (`begin_transaction/commit/rollback`).
- `SELECT ... FOR UPDATE` on `nivas_listing` is supported by MySQL 5.7 InnoDB.
- `SELECT ... FOR UPDATE` on idempotency row is supported.
- Avoid `SKIP LOCKED` / `NOWAIT` (MySQL 8+ features).
- Guarded updates for renewal/state changes.
- Keep transactions short; no external calls inside tx.
- On any exception: rollback; do not leave partial success.

### 6.11 Error handling

- Validation/auth/nonce/eligibility/key-format errors before durable claim: return normal 4xx; no idempotency row.
- If claim inserted and renewal fails before success commit: rollback entire tx (removes in_progress claim). No failed idempotency record is retained. Same key may be retried (Decision 8).
- If commit fails after DB uncertainty: client retries same key; server replays if succeeded row committed, or retries if rolled back.
- Same key + different fingerprint: 409 `nivas_idempotency_key_conflict`.
- Duplicate while processing / unexpected committed in_progress: 409 `nivas_renewal_in_progress`.
- No in-memory lock/map accepted as durability mechanism.

### 6.12 Retention and cleanup — binding (Decision 9)

- Retain **successful** idempotency records for **7 days**.
- Cleanup eligibility: succeeded records where `completed_at` (or `created_at` fallback only if documented/needed) is older than 7 days.
- Cleanup must run outside the renewal request transaction (WP-Cron/CLI/maintenance job in a future phase).
- No cleanup implementation in this documentation phase.
- No stale in-progress reclaim/cleanup is defined for MVP because committed in-progress rows are not expected; unexpected committed in-progress rows are operational anomalies.

## 7. Proposed schema

### 7.1 New table: `nivas_listing_renewal_idempotency` (PROPOSED migration 0.4.0 — separate owner approval required before any DDL)

Purpose: durable renewal idempotency claim/result store.

| Column | Type | Null | Default | Notes |
|---|---|---|---:|---|
| `id` | BIGINT UNSIGNED | NO | AI | PK |
| `broker_user_id` | BIGINT UNSIGNED | NO | — | owner broker (app-validated; scope) |
| `listing_id` | BIGINT UNSIGNED | NO | — | FK -> `nivas_listing.id` |
| `operation` | VARCHAR(32) | NO | — | validated value; MVP `renew_listing` |
| `idempotency_key_hash` | CHAR(64) CHARACTER SET ascii COLLATE ascii_bin | NO | — | SHA-256 hex of exact accepted key |
| `request_fingerprint` | CHAR(64) CHARACTER SET ascii COLLATE ascii_bin | NO | — | SHA-256 hex of canonical request |
| `status` | ENUM('in_progress','succeeded') | NO | `in_progress` | MVP durable states only; no failed terminal records |
| `response_http_status` | SMALLINT UNSIGNED | YES | NULL | set on success (200) |
| `response_code` | VARCHAR(64) | YES | NULL | e.g. `nivas_listing_renewed` |
| `response_json` | JSON | YES | NULL | deterministic sanitized original success response body for identical replay |
| `result_expires_at` | DATETIME(6) | YES | NULL | convenience/audit |
| `result_renewal_count` | INT UNSIGNED | YES | NULL | convenience/audit |
| `result_last_renewed_at` | DATETIME(6) | YES | NULL | convenience/audit |
| `created_at` | DATETIME(6) | NO | — | UTC |
| `updated_at` | DATETIME(6) | NO | — | UTC |
| `completed_at` | DATETIME(6) | YES | NULL | UTC success time; cleanup eligibility basis |

Indexes/constraints:
- `PRIMARY KEY (id)`
- `UNIQUE KEY uq_listing_renewal_idem (broker_user_id, listing_id, operation, idempotency_key_hash)`
- `KEY idx_listing_renewal_idem_listing (listing_id, created_at)`
- `KEY idx_listing_renewal_idem_status_completed (status, completed_at)` (7-day cleanup)

Foreign keys (proposed):
- `listing_id` -> `nivas_listing(id)` ON DELETE RESTRICT ON UPDATE CASCADE.
- `broker_user_id` is application-validated owner; optional FK to `nivas_broker_profile(broker_user_id)` is not required for MVP and can be decided separately.

MySQL 5.7.24 compatibility:
- InnoDB, utf8mb4/utf8mb4_unicode_520_ci consistent with existing tables.
- DATETIME(6) supported.
- JSON supported in 5.7.24.
- No partial indexes, no CHECK enforcement reliance, no SKIP LOCKED.
- Explicit UTC values supplied by application.

## 8. Concurrency strategy

- **Withdrawal/resubmission:** tx + `SELECT ... FOR UPDATE` listing row + guarded WHERE state update. Duplicate after state change => 409.
- **Renewal:** single tx + lock listing row + lock/check/insert idempotency row (unique key) + guarded renewal update + persist success response + commit.
- **Duplicate-key race:** on 1062, rollback entire tx, then re-read existing idempotency row in a new transaction/read flow and replay/conflict/return in-progress as defined.
- **No in-memory-only dedupe.** No PHP static cache/process mutex accepted as durability.
- **Lock ordering:** listing row first, then idempotency row. Single listing scope minimizes deadlock surface.
- **No stale in-progress reclaim in MVP.** Committed `in_progress` row is unexpected anomaly => 409 `nivas_renewal_in_progress`.

## 9. API request/response contracts

### 9.1 Withdraw listing (proposed)

- `POST /nivas/v1/broker/listings/{id}/withdraw`
- Headers: `X-WP-Nonce` required.
- Body: none.
- 200: `{code:"nivas_listing_withdrawn", message:"Listing withdrawn.", data:{listing:<own DTO>}}`
- 409: `nivas_listing_invalid_transition` when not withdrawable/already withdrawn/rejected-unpublished/unsupported.

### 9.2 Resubmit rejected listing (proposed)

- `POST /nivas/v1/broker/listings/{id}/submit`
- Headers: `X-WP-Nonce` required.
- Body: full listing payload (same schema as create).
- 200: `{code:"nivas_listing_resubmitted", message:"Listing resubmitted for review.", data:{listing:<own DTO>}}`
- 400: validation errors.
- 409: not rejected/unpublished (including withdrawn).

### 9.3 Renew listing (proposed, disabled until 0.4.0 applied + verified)

- `POST /nivas/v1/broker/listings/{id}/renew`
- Headers: `X-WP-Nonce` required; `Idempotency-Key` required (only transport).
- Body: none/empty; unknown fields rejected.
- 200 success (new or replay): **identical original success response** for same key+same fingerprint.
  ```json
  {
    "code": "nivas_listing_renewed",
    "message": "Listing renewed.",
    "data": { "listing": { /* own listing DTO after successful renewal */ } }
  }
  ```
- 400: missing/invalid idempotency key or invalid request.
- 401/403/404: auth/eligibility/ownership-not-found as existing patterns.
- 409: `nivas_idempotency_key_conflict` (same key different fingerprint), `nivas_renewal_in_progress` (duplicate while processing / unexpected committed in-progress), or `nivas_listing_not_renewable` / `nivas_listing_invalid_transition` as applicable.

No `idempotency_key_replayed` field is added because identical replay is required.

## 10. Security considerations

- Server-side owner resolution only; never trust client broker/listing owner IDs.
- Strict broker mutation eligibility gate on all broker lifecycle/renew endpoints.
- WP nonce required for all POST mutations.
- No public exposure of broker contact/PII in listing DTOs.
- Idempotency key is client-supplied opaque token; validate length/charset; store SHA-256 hash only, never raw key.
- Persist/replay only sanitized success DTO responses; no secrets/tokens/raw idempotency key/broker PII.
- Do not log raw idempotency keys or PII.
- Rate-limit renew/withdraw/resubmit endpoints (implementation recommendation) to reduce abuse.
- Admin review remains separate capability (`nivas_review_listings`).

## 11. MySQL compatibility

- Target: MySQL 5.7.24 / InnoDB.
- Use DATETIME(6) UTC values supplied by app.
- JSON column supported.
- No `CHECK` constraint reliance for enforcement.
- No `SKIP LOCKED` / `NOWAIT`.
- Unique constraints/indexes and FK supported (subject to existing FK patterns).
- DDL causes implicit commit in MySQL 5.7; migration must be idempotent/recoverable.

## 12. Migration strategy (proposed, no execution now)

Migration 0.4.0 is **proposed only** and requires separate owner approval before any DDL execution.

If owner approves migration 0.4.0:

1. Add `Migration_0_4_0` with `CREATE TABLE IF NOT EXISTS nivas_listing_renewal_idempotency ...` only.
2. Preflight: verify dedicated DB connection, schema inspector, existing 0.3.0 state complete, no unexpected drift.
3. Execute DDL outside transactional DDL assumptions; treat DDL as implicit-commit.
4. Post-verify exact columns/indexes/FK/unique key exist before recording migration version.
5. Record version/history only after successful verification.
6. Recovery: if partial failure, inspect actual schema; rerun idempotent CREATE TABLE IF NOT EXISTS / add-missing-index checks as approved; never drop existing tables/data.
7. No data backfill required.
8. Renewal endpoint remains disabled/unavailable until 0.4.0 is applied and schema verified.

## 13. Remaining open decisions (post-38.7.1)

The 10 owner decisions in §1.1 are resolved and binding. Remaining items:

1. **Migration 0.4.0 execution approval:** separate owner approval required before any DDL/migration run (architecture approval is not migration approval).
2. **Unexpected committed `in_progress` operational handling:** MVP returns 409 `nivas_renewal_in_progress`; any manual investigation/remediation procedure is operational and outside this phase.
3. **Cleanup job implementation details (future):** WP-Cron/CLI scheduling mechanism and observability for 7-day retention cleanup (policy is fixed: 7 days, outside request tx).
4. **Optional FK for `broker_user_id`:** app-enforced is sufficient for MVP; adding FK to `nivas_broker_profile(broker_user_id)` is optional and may be decided during migration implementation review.

## 14. Implementation sequence

1. **Owner review/approval** of this updated design (binding decisions already incorporated).
2. **Phase 38.7A (code, no schema):** implement broker withdraw + resubmit REST endpoints using existing service/repo foundations, but align code to binding rules: withdraw allowed only for pending/unpublished or approved/published; rejected-unpublished/withdrawn/unsupported => 409; tx+lock for withdraw; preserve pending revision on withdraw; block admin revision approve/reject when parent listing is withdrawn; resubmission only rejected/unpublished with full payload and cleared decision fields. No renewal endpoint.
3. **Phase 38.7B (schema proposal/implementation planning, then migration only with separate approval):** prepare migration 0.4.0 for `nivas_listing_renewal_idempotency`. Do not execute DDL without separate owner approval. After approved execution, verify schema before recording version.
4. **Phase 38.7C (code, only after 0.4.0 applied + verified):** implement renew endpoint with `Idempotency-Key` header-only validation, durable single-tx claim/replay/conflict flow, identical original response replay, 409 in-progress/conflict behavior, no failed-record persistence, and tests.
5. **Phase 38.7D:** local runtime smoke and acceptance.
6. Only then consider public listing/search phases.

## 15. Security and privacy notes

- No broker PII added to public DTOs.
- No secrets/tokens/raw idempotency keys logged.
- No in-memory-only idempotency claim.
- No schema changes executed now.
- Existing dirty worktree preserved.

## 16. Files inspected

- `backend/docs/phase-38-7-listing-lifecycle-and-renewal-idempotency-design.md` (updated)
- `backend/docs/phase-27-database-schema-design.md`
- `backend/docs/phase-38-2-listing-business-rules-api-contract-finalization.md`
- `backend/docs/phase-38-3-listing-repository-service-foundation-report.md`
- `backend/docs/phase-38-3-1-owner-decision-finalization-and-gap-assessment.md`
- `backend/docs/phase-38-6-admin-listing-review-api-report.md`
- `backend/wordpress/wp-content/plugins/nivas-marketplace/includes/Database/Migration_0_2_0.php`
- `backend/wordpress/wp-content/plugins/nivas-marketplace/includes/Database/Migrations.php`
- `backend/wordpress/wp-content/plugins/nivas-marketplace/includes/Repositories/ListingRepository.php`
- `backend/wordpress/wp-content/plugins/nivas-marketplace/includes/Repositories/ListingRevisionRepository.php`
- `backend/wordpress/wp-content/plugins/nivas-marketplace/includes/Services/ListingService.php`
- `backend/wordpress/wp-content/plugins/nivas-marketplace/includes/REST/BrokerListingController.php`
- `backend/wordpress/wp-content/plugins/nivas-marketplace/includes/REST/AdminListingReviewController.php`

## 17. Limitations

- Design only. No implementation or DB changes performed.
- Existing service withdraw/renew methods are foundation-only and not REST-exposed; they currently do not fully match the binding withdrawal/idempotency rules and must be aligned during implementation phases.
- Real concurrent race behavior remains to be proven in runtime tests when implemented.
- Dirty worktree preserved; no git actions.
