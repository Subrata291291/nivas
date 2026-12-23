# Phase 38.7B — Listing Renewal & Idempotency Pre-Implementation Audit Report

**Date:** 2026-12-22 (local)  
**Status:** READ-ONLY audit/documentation only. No code/schema/DB/migration/Git changes.  
**Project root:** `C:\Users\ASUS\Desktop\nivas`  
**Plugin:** `backend/wordpress/wp-content/plugins/nivas-marketplace/`  
**Current migration:** `0.3.0` (confirmed in code/registry; no migration executed)  
**Phase 38.7A:** accepted (withdrawal/resubmission implemented).

## 1. Executive summary

The existing renewal foundation is **partially ready**: `ListingService::renew_listing()` already implements the approved renewal math/state rules (720h, active extends from `expires_at`, expired extends from current UTC, preserves `published_at`, increments `renewal_count` once per successful DB update, updates `last_renewed_at`/`updated_at` UTC) and uses a transaction + `SELECT ... FOR UPDATE` row lock. `ListingRepository::mark_renewed()` updates only renewal fields.

However, renewal is **not API-ready** for the approved 38.7.1 idempotency rules. Gaps: no renew REST route/controller method; no `Idempotency-Key` header handling; no request fingerprint; no idempotency persistence table; no duplicate replay/conflict handling; no 409 in-progress handling; no original-success-response persistence; no 7-day retention/cleanup design implementation; no migration 0.4.0 class/registry/schema fixture/tests. Current service would double-extend on repeated successful requests (sequentially after lock release) because there is no durable dedupe key.

The 38.7.1 design document is directionally compatible with MySQL 5.7.24/InnoDB and the existing tx/lock style, but needs **small implementation-detail clarifications** before coding (duplicate-key 1062 detection in repository layer, deterministic JSON response storage/replay path, guarded renewal update, explicit "no body key" validation, and migration/registry/fixture/test scaffolding). No approved business rule needs to change.

## 2. Existing implementation findings

### 2.1 `ListingService::renew_listing()` (actual)

Source: `includes/Services/ListingService.php`.

Actual behavior:
- Requires eligible broker mutation gate (`require_eligible_broker_for_mutation()`): auth user id > 0, broker profile exists, `email_verified_at` non-null, `verification_status === 'verified'`, `account_status === 'active'` => else 403 `nivas_forbidden`.
- Accepts `(int $broker_user_id, int $listing_id, ?string $nowUtc = null)` only. **No idempotency key parameter. No fingerprint. No replay/conflict logic.**
- Uses `$now = $nowUtc ?? UtcTimestamp::now()` and validates format.
- Begins transaction.
- Locks listing row with `find_by_id_for_update($listing_id)` (`SELECT ... FOR UPDATE`).
- Verifies owner (`locked.broker_user_id == broker_user_id`) else rollback + 404.
- Verifies state `approved/published` else rollback + 409 `nivas_listing_not_renewable`.
- Validates `expires_at` format.
- Calculates new expiry via `calculate_renewal_expires_at($currentExpires, $now)`.
- Increments `renewal_count` in memory (`+1`) and calls `mark_renewed($listing_id, $newExpires, $newCount, $now, $now)`.
- On update failure rolls back + 500; on exception rolls back + 500.
- Commits, then reads listing by owner and returns 200 `nivas_listing_renewed` with own listing DTO.

Observations:
- **Correct/aligned:** tx+row lock, owner check after lock, approved/published check, 720h calc, active-from-expires_at / expired-from-now rule, preserves `published_at` (not updated), increments count once per successful update, sets `last_renewed_at` and `updated_at` to UTC now.
- **Gap:** no durable idempotency. Two separate successful requests both pass lock sequentially and both renew.
- **Gap:** no idempotency header validation.
- **Gap:** response is rebuilt after commit from DB read (fine today) but identical-replay rule will require storing the exact successful response payload at commit time.
- **Minor risk:** `mark_renewed()` WHERE clause is only `id=%d` (no state/owner guard). Safe in current locked flow but weaker than other guarded updates; implementation should keep state guard.

### 2.2 `ListingRepository` renewal methods (actual)

Source: `includes/Repositories/ListingRepository.php`.

- `find_by_id_for_update()`: `SELECT * FROM ... WHERE id=%d LIMIT 1 FOR UPDATE` - correct.
- `mark_renewed()`: updates `expires_at, renewal_count, last_renewed_at, updated_at WHERE id=%d`; returns `is_int($result) && $result > 0`. No owner/state guard, no expected previous renewal_count/expiry guard.
- Repository base (`Database/Repository.php`) exposes `begin_transaction/commit/rollback`, `prepare`, `query`, `get_row/get_results` patterns via `$this->db` (`wpdb`-style dedicated connection). No duplicate-key/errno helper visible.

### 2.3 Controller/route registration (actual)

Source: `includes/REST/BrokerListingController.php`, `includes/REST/RestRegistrar.php`.

- No renew route registered.
- No renew controller method.
- Existing mutation routes use `auth_broker_mutation_permission()` which checks logged-in + `nivas_manage_own_account` + `Nonce::verify_rest_request($request)`.
- Controller resolves owner from `get_current_user_id()` and maps request payloads explicitly.
- `service_response()` wraps service result as `code/message/data` and applies `no_store`.

### 2.4 Existing tests (actual)

- `tests/phase-38-3-listing-foundation.php` covers renewal calculation/apply basics (active extends from expires_at; expired extends from now; renewal_count increments). It does **not** cover idempotency key, replay, conflict, in-progress, header validation, or concurrency.
- No renewal route tests exist.

## 3. Migration 0.4.0 design review

**Actual repo state:** there is no `Migration_0_4_0.php`, no 0.4.0 registry entry in `Migrations.php`, no 0.4.0 schema fixture, no 0.4.0 migration test. Current cumulative expected tables are only 0.1.0+0.2.0+0.3.0 (`nivas_broker_profile`, `nivas_broker_email_verification`, `nivas_listing`, `nivas_listing_revision`).

**Design source reviewed:** `backend/docs/phase-38-7-listing-lifecycle-and-renewal-idempotency-design.md` §1.1, §6, §7, §8, §11, §12.

### 3.1 Proposed table assessment (`nivas_listing_renewal_idempotency`)

| Area | Assessment |
|---|---|
| Primary key | `id BIGINT UNSIGNED AI` - OK. |
| Unique scope | `(broker_user_id, listing_id, operation, idempotency_key_hash)` - matches binding decisions; prevents cross-listing/cross-operation/cross-broker reuse. Good. |
| Listing/broker association | `listing_id` FK to `nivas_listing(id)` proposed ON DELETE RESTRICT/UPDATE CASCADE - compatible with existing style. `broker_user_id` app-validated; optional FK to broker_profile remains unresolved (low risk). |
| Idempotency key storage | SHA-256 hash only (`CHAR(64) ascii_bin`) - matches decision 5/no-raw-key rule. Good. |
| Request fingerprint | `CHAR(64)` SHA-256 of canonical JSON - matches decision 2/3. Good. |
| Processing/success state | `ENUM('in_progress','succeeded')` only - matches decision 8 (no failed terminal records). Good. |
| Original response storage | `response_http_status`, `response_code`, `response_json` JSON - supports identical replay (decision 6) if deterministic serialization is used. Good, but implementation must define deterministic encoding. |
| Timestamps | `created_at/updated_at/completed_at` DATETIME(6) UTC - OK. Cleanup should use `completed_at` for succeeded rows. |
| Indexes | Unique scope + `(listing_id, created_at)` + `(status, completed_at)` for cleanup - reasonable. |
| MySQL 5.7.24 | InnoDB, utf8mb4, DATETIME(6), JSON, unique/FK supported; no CHECK reliance/SKIP LOCKED - compatible. DDL implicit commit risk must follow existing migration pattern. |
| Tx/concurrency | Unique key + tx + row locks is compatible. 1062 race handling is feasible but needs explicit code path. |

### 3.2 Design corrections/clarifications needed before implementation

1. **Duplicate-key detection mechanism:** Repository/wpdb wrapper currently does not expose MySQL errno. Implementation needs a safe way to detect 1062 duplicate-key on insert (e.g., inspect `$wpdb->last_error`/errno via dedicated db handle or add a narrow repo helper). Must not guess.
2. **Rollback-then-reread flow:** On 1062, design says rollback entire tx and re-read in new transaction/read flow. This is safe, but implementation must ensure no partial renewal update happened before insert attempt. Recommended order keeps renewal update after successful claim insert (as design states) - OK.
3. **Deterministic response JSON:** "Identical original response" requires storing canonical JSON bytes/string. PHP `wp_json_encode`/`json_encode` must be used consistently; avoid environment-dependent formatting. Prefer storing the exact encoded JSON string returned.
4. **Guarded renewal update:** keep/strengthen WHERE to include expected state/owner (and optionally previous renewal_count/expires_at) to prevent accidental double-apply if logic regresses.
5. **No stale reclaim:** design already resolved this - keep as-is.
6. **Migration scaffolding:** 0.4.0 will need migration class, registry entry, cumulative expected_tables/indexes update, schema fixture 0.4.0, migration test, and inspector compatibility. Not present now.

No approved business rule change required.

## 4. Concurrency analysis

| Scenario | Expected behavior (approved/design) | Current implementation | Design guarantee if implemented as written |
|---|---|---|---|
| Two simultaneous same key + same payload | Exactly one renewal; one request returns original 200, other replays identical original 200 (or 409 in-progress only transiently before commit; final replay after success). No double increment. | **Not guaranteed.** Both can renew sequentially and double-extend. | **Yes, with 1062 handling.** Unique key + tx claim insert prevents two committed claims; loser rolls back and replays succeeded row. |
| Two simultaneous same key + different payload | First valid claim may proceed only for its fingerprint; conflicting fingerprint must get 409 `nivas_idempotency_key_conflict`; no double renewal. | **Not guaranteed.** No key/fingerprint. | **Yes.** Fingerprint comparison on existing row / after 1062 reread returns 409. |
| Two different keys renewing same listing | Both are distinct logical requests; each may renew once (no cooldown/max rule). With row lock they serialize; second uses updated expiry/count from committed first result. | **Partially.** Serializes by row lock and would apply twice (which is allowed for different keys) but no idempotency records. | **Yes.** Different key hashes => different unique rows; both can succeed sequentially. |
| Request failure before renewal commit | No renewal effect, no persisted success idempotency record; same key may retry. | **Mostly yes** for renewal state (tx rollback). No idempotency row exists anyway. | **Yes.** Single tx rollback removes claim + renewal update. |
| Failure after transaction commit but before response delivery | Renewal committed once; client retries same key; server returns identical original stored success response; no second renewal. | **No.** Retry would renew again. | **Yes, if success response persisted in same tx before commit.** |
| Unexpected committed `in_progress` record | Return 409 `nivas_renewal_in_progress`; operational anomaly; no mutation. | N/A (no table). | **Yes by rule**, but anomaly should be rare/impossible in single-tx MVP; needs monitoring/runbook note. |
| Expired idempotency records | Not replayed after 7-day retention cleanup eligibility; cleanup outside request tx. | N/A. | **Partially.** Policy defined (7 days) but cleanup job not implemented; post-retention behavior depends on cleanup implementation. |
| Cleanup racing with replay requests | Cleanup must not run in request tx; deleting only succeeded rows older than 7 days should be safe. Replay after deletion would treat request as new key (acceptable only after retention window). | N/A. | **Needs care.** Use DELETE by completed_at threshold and limit batches; accept post-retention replay miss as by-design. Avoid deleting in_progress (should not exist committed). |

## 5. Security and authorization review

Intended renewal endpoint must enforce (design): authenticated broker, `nivas_manage_own_account`, valid WP REST nonce, eligible broker profile, listing ownership, valid listing state, valid `Idempotency-Key` format/length, bounded request payload, no cross-broker replay/data exposure.

Assessment against existing code/patterns:
- **Auth/cap/nonce:** existing controller pattern is suitable (`auth_broker_mutation_permission`). **Missing route/method.**
- **Eligible broker profile:** `require_eligible_broker_for_mutation()` already enforces active+verified+email_verified. Good.
- **Ownership:** service checks owner under FOR UPDATE; non-owner returns 404. Good.
- **Listing state:** approved/published + valid expires_at enforced. Good.
- **Idempotency-Key format/length:** not implemented. Must validate header-only, 16-128 chars, `[A-Za-z0-9._:-]`, no whitespace/surrounding junk, reject body/query/alternate transports.
- **Bounded request payload:** renew should accept no business body; unknown body params should be rejected (controller pattern already does this elsewhere).
- **Cross-broker replay/data exposure:** unique scope includes broker_user_id/listing_id/operation/hash and service verifies owner; stored response must be sanitized own-listing DTO only. No raw key/PII.
- **Response safety:** existing `service_response()`/DTOs are controlled; replay must not leak other broker data.

## 6. Test matrix

### Unit tests (isolated PHP, no live WP DB required where possible)
- `calculate_renewal_expires_at()` active extends from expires_at.
- `calculate_renewal_expires_at()` expired extends from now UTC.
- Exactly 720-hour delta.
- Invalid datetime format rejected.
- `published_at` not changed by renewal logic.
- Renewal count increment only on success.
- Idempotency key validator accepts valid header values and rejects missing/invalid/too short/too long/bad chars/body-supplied key.
- Canonical fingerprint generation stable for same input.
- Deterministic response JSON serialization for replay payload.

### Integration tests (existing isolated temp-DB pattern)
- First successful renewal for active listing (200, expires_at +720h from previous expires_at, count+1, last_renewed_at UTC, published_at preserved).
- First successful renewal for expired listing (extends from now UTC).
- Same key + same fingerprint replay returns identical original response and does not increment count / does not change expires_at.
- Same key + different fingerprint returns 409 `nivas_idempotency_key_conflict`.
- Missing idempotency header returns 400.
- Invalid idempotency header returns 400.
- Key supplied in body/query is rejected (header-only rule).
- Non-owner gets 404; no idempotency row created for unauthorized/invalid ownership path.
- Ineligible broker gets 403.
- Invalid nonce/capability denied by controller.
- Unapproved/unpublished/withdrawn listing not renewable (409).
- Different keys on same listing produce two renewals (allowed) with serialized counts/expiry.
- Transaction rollback on forced failure leaves no renewal mutation and no committed success idempotency record.
- Unexpected committed `in_progress` row returns 409 `nivas_renewal_in_progress`.
- Expired/retention-eligible records: cleanup helper/query selects only succeeded rows older than 7 days (if cleanup implemented).
- Migration 0.4.0 schema fixture/table/index/unique/FK checks (MySQL 5.7.24 temp DB) once migration is approved/implemented.

### Real runtime concurrency tests (manual/controlled, not unit-test claims)
- Two parallel HTTP requests, same key, same payload: one logical renewal, identical success replay/no double extension.
- Two parallel HTTP requests, same key, different fingerprint: one 200 or 409 conflict as applicable; no double extension.
- Request timeout after commit / client retry same key: identical replay.
- Cleanup job running while replay/read occurs (post-retention window only).

## 7. Identified risks and unresolved decisions

### Risks
- **R1 (blocker):** No durable idempotency table/route/logic exists; current renew endpoint would double-extend if exposed.
- **R2:** 1062 duplicate-key detection needs a concrete repository/DB error inspection method in this codebase.
- **R3:** "Identical original response" requires deterministic JSON persistence and replay path; rebuilding response after commit is not sufficient.
- **R4:** `mark_renewed()` currently updates by id only (weak guard).
- **R5:** Migration 0.4.0 scaffolding absent (class/registry/fixtures/tests/recovery path).
- **R6:** Cleanup job not implemented; retention policy fixed but operational enforcement deferred.
- **R7:** No real parallel concurrency test harness in repo; integration tests can simulate sequential 1062/conflict paths but true race needs controlled runtime test.

### Unresolved decisions (must be explicit)
- Migration 0.4.0 execution approval (separate owner approval before any DDL) - **still required**.
- Optional FK for `broker_user_id` to `nivas_broker_profile` in idempotency table (app-enforced is acceptable for MVP per design).
- Exact controller error code/message for missing/invalid `Idempotency-Key` header (recommend `nivas_invalid_input` / 400, consistent with existing patterns).
- Exact duplicate-in-progress HTTP mapping is fixed to 409 by decision; message/code should be `nivas_renewal_in_progress`.
- Cleanup mechanism scheduling (WP-Cron/CLI) deferred; policy fixed to 7 days.

No approved business rule change identified.

## 8. Recommended implementation sequence

1. **Owner approval checkpoint:** approve 0.4.0 migration design/execution separately; confirm no rule changes.
2. **Schema phase (code-only migration scaffolding, no execution):** add `Migration_0_4_0.php`, register in `Migrations.php` expected_tables/indexes/registry, add schema fixture + migration test updates. Keep migration not executed.
3. **Repo support:** add idempotency repository (or focused methods) for claim lookup/insert/success update and duplicate-key detection; add narrow DB error inspection helper if needed.
4. **Service implementation:** extend/replace renewal flow to require validated idempotency key/fingerprint, use single tx (lock listing, check/insert claim, renew, persist deterministic success response, commit), handle 1062 by rollback+reread+replay/conflict.
5. **Controller/route:** add `POST /broker/listings/{id}/renew` in `BrokerListingController` (not registered before 0.4.0 applied+verified per decision) with nonce/cap/auth checks and header-only key extraction/validation; reject body/query key.
6. **Tests:** unit + isolated integration temp-DB tests per matrix; add regression runs.
7. **Migration execution (separately approved):** run 0.4.0 on local, verify schema, record version only after verification.
8. **Runtime smoke:** synthetic-data local WP REST smoke including replay/conflict and cleanup verification of synthetic rows only.
9. **Post-implementation audit/report** before any broader rollout.

### Files likely needing modification (when implementation is approved)
- `backend/wordpress/wp-content/plugins/nivas-marketplace/includes/Services/ListingService.php`
- `backend/wordpress/wp-content/plugins/nivas-marketplace/includes/Repositories/ListingRepository.php` (guard strengthening) and/or new idempotency repository
- `backend/wordpress/wp-content/plugins/nivas-marketplace/includes/REST/BrokerListingController.php`
- `backend/wordpress/wp-content/plugins/nivas-marketplace/includes/REST/RestRegistrar.php` (only when endpoint is intentionally enabled post-migration verification)
- `backend/wordpress/wp-content/plugins/nivas-marketplace/includes/Database/Migrations.php`
- `backend/wordpress/wp-content/plugins/nivas-marketplace/tests/phase-38-3-listing-foundation.php` (if renewal signature/behavior expectations change) or new focused tests

### Files likely needing creation
- `backend/wordpress/wp-content/plugins/nivas-marketplace/includes/Database/Migration_0_4_0.php`
- `backend/wordpress/wp-content/plugins/nivas-marketplace/includes/Repositories/ListingRenewalIdempotencyRepository.php` (or equivalent)
- `backend/wordpress/wp-content/plugins/nivas-marketplace/tests/migration-0.4.0.php`
- `backend/wordpress/wp-content/plugins/nivas-marketplace/tests/fixtures/expected-schema-0.4.0.php`
- `backend/wordpress/wp-content/plugins/nivas-marketplace/tests/phase-38-7c-broker-listing-renewal-idempotency.php` (name TBD)
- Phase implementation/audit report docs as required.

## 9. Explicit confirmation

- No PHP code files modified.
- No existing documentation modified.
- No migrations created or executed.
- No DDL/DML executed.
- No migration history changed.
- No renewal endpoint enabled or registered.
- No React/frontend, WordPress core, or `wp-config.php` modified.
- No Hostinger/production access.
- No destructive tests run.
- No Git commit/push/reset/clean/stash/checkout performed.
- Existing dirty/untracked worktree files preserved.
- No secrets or environment variable values exposed.
