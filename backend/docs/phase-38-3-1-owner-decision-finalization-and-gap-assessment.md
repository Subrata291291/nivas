# Phase 38.3.1 — Owner Decision Finalization & Gap Assessment

**Status:** Documentation/read-only audit only. **No code changes. No schema changes. No DDL/migrations. No endpoint implementation.**  
**Date:** 2026-12-22 (local)  
**Environment:** Local MAMP / WordPress + PHP plugin / PHP 8.2.14 / MySQL 5.7.24  
**WordPress DB:** `nivas` (global `$wpdb`)  
**Marketplace DB:** `nivas_marketplace` (dedicated connection)  
**Current migration:** `0.3.0` (per project state; no migration run)

## 1. Executive summary

This phase finalizes three owner-approved decisions and audits the existing Phase 38.3 foundation against them.

**Audit outcome:**
- **Decision 1 (own-listing read eligibility):** **PARTIAL MISMATCH.** Current foundation enforces ownership and active-account checks, but incorrectly requires `email_verified_at` for own-listing reads. Mutation eligibility is correctly strict.
- **Decision 2 (renewal policy):** **PARTIAL MATCH / BLOCKED FOR API COMPLETION.** Renewal math/state updates match the approved business rules (720h, active from `expires_at`, expired from now, preserve `published_at`, increment `renewal_count`, UTC `last_renewed_at`, no cooldown/max/payment). **Durable idempotency is not implemented** and current schema has no idempotency record table. Renewal API completion is blocked until an owner-approved schema/contract decision is made.
- **Decision 3 (property vocabulary):** **GAP.** Canonical MVP `property_type` allowlist is not enforced (constant is empty; structural validation only). `transaction_type` is correctly deferred (no schema column, no API support).

No code/schema changes were made.

## 2. Owner-approved decisions (binding)

### Decision 1 — Own listing read eligibility (Approved Option A)
- Authenticated broker may read own listings when `account_status='active'` and ownership matches authenticated broker.
- `email_verified_at IS NOT NULL` is NOT required for own-listing reads.
- `verification_status='verified'` is NOT required for own-listing reads.
- Business verification is not a read-access prerequisite.
- Deactivated brokers cannot access protected own-listing endpoints.
- Listing ownership must always be verified server-side.
- Broker cannot access another broker's listing by guessing an ID.
- Mutations continue to require strict eligibility: `email_verified_at IS NOT NULL` AND `verification_status='verified'` AND `account_status='active'`.

### Decision 2 — Renewal policy (Approved Option A)
- No cooldown. No max renewal count.
- Every successful renewal adds exactly 720 hours.
- Active listing: extend from existing `expires_at`.
- Expired listing: extend from current UTC time.
- Preserve original `published_at`.
- Increment `renewal_count` exactly once per successful renewal.
- Update `last_renewed_at` using UTC.
- No payment/subscription dependency in MVP.
- Renewal must have idempotency protection (same key must not extend twice; key cannot be reused for different listing/operation; concurrent duplicates must not double-extend; same key should return original successful result when safely possible). No in-memory-only durable claim. No DDL/migration in this phase.

### Decision 3 — Property vocabulary (Approved Option A)
Canonical MVP `property_type` values (exact):
- `apartment` — Flat / Apartment
- `independent_house` — Independent House
- `villa` — Villa
- `plot` — Residential Plot
- `commercial` — Commercial Property

Rules: exact canonical values; no silent aliases; case-sensitive unless explicit normalization rule is documented/approved; store canonical values consistently; invalid values rejected with controlled validation error; labels may be mapped separately.

`transaction_type` deferred from MVP: no `nivas_listing` column, no approved vocabulary; do not add column/enum/filter/sort or silently store in JSON as substitute.

## 3. Own-listing read eligibility audit

**Inspected:** `includes/Services/ListingService.php` (`get_own_listing()`, `list_own_listings()`, `require_broker_profile_owner_access()`), `includes/Repositories/ListingRepository.php` (`find_by_id_for_broker()`, `list_for_broker()`), `includes/Repositories/BrokerProfileRepository.php`.

| Requirement | Evidence | Result |
|---|---|---|
| Authenticated broker context required | `require_broker_profile_owner_access()` returns 401 when `broker_user_id <= 0` | PASS (foundation) |
| Account must be active | Checks `(string)($profile['account_status'] ?? '') !== 'active'` => 403 | PASS |
| Ownership resolved from trusted authenticated context | Service passes `broker_user_id` to `find_by_id_for_broker($listing_id,$broker_user_id)`; repository SQL requires both `id` and `broker_user_id` | PASS |
| Client-supplied broker IDs cannot override ownership | No client broker ID used; repository query binds owner id | PASS (foundation; endpoints must pass WP current user) |
| Email verification NOT required for own-listing reads | `require_broker_profile_owner_access()` rejects when `empty($profile['email_verified_at'])` | **FAIL / MISMATCH** |
| Business verification NOT required for own-listing reads | No `verification_status` check in read-access method | PASS |
| Deactivated account access rejected | Active-status check rejects deactivated | PASS |
| Cross-broker ID guessing blocked | `find_by_id_for_broker()` returns null when owner mismatch; service returns 404 | PASS |

**Gap (exact):** `ListingService::require_broker_profile_owner_access()` (around lines 321-337) currently enforces `email_verified_at` and active status. It must be narrowed for read access to: authenticated broker id, broker profile exists, `account_status === 'active'`, ownership verified by query. It must NOT require `email_verified_at` or `verification_status==='verified'`.

**Recommended narrow fix (later implementation phase only):** remove the `email_verified_at` requirement from `require_broker_profile_owner_access()`; keep active-status + profile-exists + auth checks; keep ownership-scoped repository methods unchanged. Add/adjust isolated tests for active+unverified-email broker read success and deactivated denial.

## 4. Mutation eligibility distinction audit

**Inspected:** `ListingService::require_eligible_broker_for_mutation()` and `is_mutation_eligible_profile()`.

| Requirement | Evidence | Result |
|---|---|---|
| Mutations require `email_verified_at IS NOT NULL` | `is_mutation_eligible_profile()` checks `! empty($profile['email_verified_at'])` | PASS |
| Mutations require `verification_status === 'verified'` | checks `verification_status === 'verified'` | PASS |
| Mutations require `account_status === 'active'` | checks `account_status === 'active'` | PASS |
| Generic 403 denial | returns `nivas_forbidden` / 403 | PASS |
| Used by mutation methods | create, submit_revision, withdraw, resubmit_rejected_listing, renew_listing all call mutation gate | PASS |

**Conclusion:** Mutation eligibility is correctly strict and must remain unchanged.

## 5. Renewal business rules audit

**Inspected:** `ListingService::renew_listing()`, `calculate_renewal_expires_at()`, `calculate_initial_expires_at()`, `ListingRepository::mark_renewed()`, `ListingRepository::find_by_id_for_update()`.

| Rule | Evidence | Result |
|---|---|---|
| No cooldown | No cooldown check present | PASS |
| No max renewal count | No max check present | PASS |
| Adds exactly 720 hours | `ACTIVE_PERIOD_HOURS = 720`; `modify('+720 hours')` | PASS |
| Active listing extends from existing `expires_at` | `$base = ($current > $now) ? $current : $now` | PASS |
| Expired listing extends from current UTC time | same expression chooses `$now` when expired | PASS |
| Preserves original `published_at` | `mark_renewed()` updates only `expires_at, renewal_count, last_renewed_at, updated_at` | PASS |
| Increments `renewal_count` exactly once per successful renewal | `$newCount = (int)$locked['renewal_count'] + 1` inside tx | PASS (per successful DB update) |
| Updates `last_renewed_at` using UTC | `$now` from `UtcTimestamp::now()` passed as `last_renewed_at` and `updated_at` | PASS |
| No payment/subscription dependency | No payment/subscription checks | PASS |
| Owner-only + eligible + approved/published only | ownership check via locked row broker_user_id; mutation gate; status checks | PASS |
| Transaction + row lock | `begin_transaction()`, `find_by_id_for_update()`, commit/rollback | PASS |

## 6. Renewal idempotency assessment

| Requirement | Evidence | Result |
|---|---|---|
| Same idempotency key must not extend twice | No idempotency key parameter or storage | **FAIL / NOT IMPLEMENTED** |
| Key cannot be reused for different listing/operation | No key model | **FAIL / NOT IMPLEMENTED** |
| Concurrent duplicates must not double-extend | Tx+`SELECT ... FOR UPDATE` serializes row updates, but two distinct requests (separate keys or no keys) can both succeed sequentially after lock release, each adding 720h | **FAIL for durable idempotency** |
| Same key should return original successful result | No stored result/key mapping | **FAIL / NOT IMPLEMENTED** |
| Durable mechanism (not in-memory only) | None | **FAIL / NOT IMPLEMENTED** |

**Schema assessment:** Current schema (0.1.0-0.3.0) contains no idempotency table/columns for listing renewals. A durable solution requires a new marketplace DB table (or equivalent unique-key record) storing at minimum: idempotency key (unique/scoped), broker_user_id, listing_id, operation, request hash/fingerprint, response/status snapshot, created_at/used_at, and uniqueness constraints to prevent reuse across listing/operation. This is a **schema change** requiring owner-approved migration design under MySQL 5.7.24 constraints.

**Blocker:** Renewal API completion is **BLOCKED** until an owner-approved durable idempotency schema/contract is designed. Do not claim idempotency implemented. Do not add in-memory-only workaround.

## 7. Property type canonical vocabulary

**Owner-approved canonical MVP values (exact):**

| Canonical value | Meaning |
|---|---|
| `apartment` | Flat / Apartment |
| `independent_house` | Independent House |
| `villa` | Villa |
| `plot` | Residential Plot |
| `commercial` | Commercial Property |

**Current implementation audit:** `ListingService::PROPERTY_TYPE_ALLOWLIST` is empty (`array()`), with comment "PROPOSED — OWNER APPROVAL REQUIRED". `normalize_listing_input()` only rejects when allowlist is non-empty and value not in allowlist. Current behavior accepts any non-empty string <=60 chars with no control chars.

**Gap:** Canonical allowlist is not enforced. Case-sensitive exact-match validation against approved values is not implemented. Invalid values (e.g. `Apartment`, `house`, random strings) would currently be accepted by structural validation.

**Required future fix (later implementation phase only):** set `PROPERTY_TYPE_ALLOWLIST` to the five approved canonical values; keep case-sensitive exact comparison (`in_array(..., true)` already used); reject invalid values with controlled 400 validation error; keep structural checks. Update tests.

## 8. Transaction type deferral

- `nivas_listing` schema (Migration 0.2.0 / Phase 27) has **no `transaction_type` column**.
- No owner-approved transaction type vocabulary exists.
- Current foundation does **not** expose transaction type as create/update/filter/sort field.
- Public search validation allowlist does **not** include `transaction_type`.

**Deferred (binding):** Do not add column/enum/filter/sort or silently store transaction type in JSON as a substitute. Requires separate owner-approved future schema/API decision.

## 9. Phase 38.3 implementation audit findings

| Area | Status | Notes |
|---|---|---|
| ListingRepository | OK | Dedicated DB, prepared SQL, allowlisted updates, owner-scoped reads, tx helpers. |
| ListingRevisionRepository | OK | Pending lookup, create, decision updates, uses existing uniqueness. |
| ListingService mutation eligibility | OK | Strict verified+email_verified+active. |
| ListingService own-listing read eligibility | **Mismatch** | Requires `email_verified_at` (not approved for reads). |
| Listing creation foundation | OK for MVP fields | Pending/unpublished, null published/expires, server-side owner. |
| Revision foundation | OK | Approved/published only, preserves live content, one pending. |
| Renewal calculation/state update | OK | 720h, active/expired base rules, published_at preserved, count/last_renewed_at updated. |
| Renewal idempotency | **Missing (blocker)** | No key/record/concurrency-safe duplicate prevention. |
| Property type canonical validation | **Missing** | Empty allowlist; structural only. |
| Transaction type | Correctly deferred | No schema/field/API. |
| Public DTO | OK | No broker email/phone/user_id/rejection reason/internal revision payload. |
| Search validation | OK | Whitelisted params/sort, per_page max 50, no JSON filters. |
| Capability | OK | `nivas_review_listings` admin-only. |

## 10. Exact code gaps

1. **`includes/Services/ListingService.php` — `require_broker_profile_owner_access()`**: requires `email_verified_at` non-empty; owner Decision 1 says email verification is NOT required for own-listing reads. Also conceptually couples read access too tightly to mutation-like checks.
2. **`includes/Services/ListingService.php` — `PROPERTY_TYPE_ALLOWLIST`**: empty; owner Decision 3 approved exact canonical values (`apartment`, `independent_house`, `villa`, `plot`, `commercial`) but code does not enforce them.
3. **`includes/Services/ListingService.php` — `renew_listing()`**: no idempotency key input/validation, no persistence, no duplicate-return path, no concurrency-safe duplicate suppression beyond row lock.
4. **Schema/migrations**: no durable idempotency storage for renewal operations.
5. **Tests**: no test proving active+unverified-email+unverified-business broker can read own listings; no test proving deactivated broker cannot read own listings via service; no test for canonical property_type allowlist acceptance/rejection; no idempotency tests (because feature not implementable without schema decision).

## 11. Schema impact assessment

- **Decision 1 (read eligibility):** no schema impact. Code-only fix.
- **Decision 2 (renewal math/rules):** no schema impact.
- **Decision 2 (durable idempotency):** **schema impact required** (new table or approved equivalent). Requires owner-approved migration design; MySQL 5.7.24-safe; idempotent/recoverable migration; no DDL in this phase.
- **Decision 3 (property_type vocabulary):** no schema impact for application-level allowlist validation. No enum/column change.
- **Transaction type:** future schema impact if ever approved (new column/index/contract), explicitly deferred.

## 12. Phase 38.4 prerequisites

Phase 38.4 (Broker Listing Creation API) may proceed only for creation/read foundation that does not depend on renewal idempotency schema.

### Required before/during 38.4 implementation
- Fix read-eligibility gap (Decision 1) in code + tests (narrow change).
- Enforce canonical `property_type` allowlist (Decision 3) in code + tests.
- Keep mutation eligibility strict (`email_verified_at` + `verification_status='verified'` + `account_status='active'`).
- Create endpoint: authenticated broker, server-resolved broker ownership, nonce/capability as per contract, immediate pending/unpublished submission, `published_at=NULL`, `expires_at=NULL`.
- Reject invalid property_type with controlled validation error.
- No broker owner ID accepted from request as authority.
- Prepared SQL only; dedicated DB only.
- Public DTO remains allowlisted; no private fields.

### Must remain deferred
- `transaction_type` (no schema/approved vocab).
- Payment/subscription integration.
- Renewal API endpoint/claim of durable idempotency until schema decision approved and implemented.
- Any unapproved schema change.

## 13. Blockers and recommended resolutions

| Blocker | Impact | Recommended resolution (owner approval required where noted) |
|---|---|---|
| Read-eligibility mismatch (`email_verified_at` required in read method) | Own-listing reads incorrectly denied for active unverified-email/unverified-business brokers | Narrow code fix in later implementation phase; add tests. No schema change. |
| Canonical property_type allowlist not enforced | Invalid/alias property types accepted | Add approved 5-value allowlist in later implementation phase; add tests. No schema change. |
| Durable renewal idempotency missing | Cannot safely expose renewal API without double-extension risk | Design/approve idempotency schema + contract (new migration) before renewal endpoint; then implement tx-safe key claim/check/response replay. |
| Transaction type deferred | No transaction_type field/filter | Keep deferred until owner approves schema/API. |

## 14. Security implications

- Current read-eligibility mismatch is **over-restrictive**, not a privilege escalation. It does not weaken mutation security.
- Mutation eligibility remains strict and aligned with binding rules.
- Renewal without durable idempotency is a **business-integrity/idempotency risk** (duplicate extension) if exposed as an API; foundation method should not be treated as API-complete.
- Canonical property_type enforcement is needed to prevent inconsistent/untrusted classification values; current structural validation still blocks control chars/oversized values but not semantic invalid values.
- Ownership checks remain server-side and ID-guessing safe for existing read methods.

## 15. Next-phase recommendation

- **Phase 38.4 can start** for broker listing creation/read endpoint foundation after applying the two small code-only gaps (Decision 1 read eligibility, Decision 3 property allowlist) with focused tests.
- **Renewal endpoint work should be split/blocked** until durable idempotency schema is owner-approved and migrated (separate schema decision phase/subphase).
- Keep transaction_type deferred.

## 16. Files inspected

- `backend/docs/phase-27-database-schema-design.md`
- `backend/docs/phase-36-broker-management-api-design.md`
- `backend/docs/phase-38-1-listing-management-api-architecture-design.md`
- `backend/docs/phase-38-2-listing-business-rules-api-contract-finalization.md`
- `backend/docs/phase-38-3-listing-repository-service-foundation-report.md`
- `backend/wordpress/wp-content/plugins/nivas-marketplace/includes/Services/ListingService.php`
- `backend/wordpress/wp-content/plugins/nivas-marketplace/includes/Repositories/ListingRepository.php`
- `backend/wordpress/wp-content/plugins/nivas-marketplace/includes/Repositories/ListingRevisionRepository.php`
- `backend/wordpress/wp-content/plugins/nivas-marketplace/includes/Repositories/BrokerProfileRepository.php`
- `backend/wordpress/wp-content/plugins/nivas-marketplace/includes/Config/Capabilities.php`
- `backend/wordpress/wp-content/plugins/nivas-marketplace/includes/Database/Migration_0_2_0.php`
- `backend/wordpress/wp-content/plugins/nivas-marketplace/tests/phase-38-3-listing-foundation.php`

## 17. Files created / modified

- **Created:** `backend/docs/phase-38-3-1-owner-decision-finalization-and-gap-assessment.md`
- **Modified:** none (documentation-only audit)

## 18. Schema impact

- No schema/DDL/migration changes made.
- Durable renewal idempotency would require future owner-approved schema change (blocker).

## 19. Git worktree preservation

- Existing dirty worktree preserved.
- No git commit/push/reset/clean/stash/checkout performed.
- Only the requested documentation file was created.
