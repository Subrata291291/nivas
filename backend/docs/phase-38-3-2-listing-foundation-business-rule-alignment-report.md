# Phase 38.3.2 — Listing Foundation Business Rule Alignment Report

**Status:** Complete (narrow local code+test fix only). **No REST endpoints. No DDL/migrations. No schema changes.**  
**Date:** 2026-12-22 (local)  
**Environment:** Local MAMP / WordPress + PHP plugin / PHP 8.2.14 / MySQL 5.7.24  
**WordPress DB:** `nivas` (global `$wpdb`)  
**Marketplace DB:** `nivas_marketplace` (dedicated connection)  
**Current migration:** `0.3.0` (unchanged)

## 1. Executive summary

Applied the two verified Phase 38.3.1 gaps in the existing Phase 38.3 foundation:

1. **Own-listing read eligibility** narrowed to match owner Decision 1: active authenticated broker + server-side ownership checks; email verification and business verification are no longer required for own-listing reads. Deactivated accounts remain denied.
2. **Property type validation** now enforces the owner-approved canonical MVP allowlist (exact, case-sensitive, no aliases/whitespace normalization).

Mutation eligibility remains strict and unchanged. No renewal idempotency was implemented. No REST endpoints, schema, DDL, migrations, frontend, wp-config, or core changes were made.

## 2. Own-listing read eligibility fix

**File:** `includes/Services/ListingService.php`  
**Method:** `require_broker_profile_owner_access()`

**Before:** denied reads when account was not active OR `email_verified_at` was empty.  
**After:** denies reads only when unauthenticated, profile missing, or `account_status !== 'active'`.

Preserved:
- authenticated broker context required (`broker_user_id <= 0` => 401)
- broker profile must exist
- `account_status` must be `active`
- deactivated accounts denied
- ownership remains enforced server-side by repository lookups (`find_by_id_for_broker()` / owner-scoped queries)
- no client-supplied broker ID authority in service methods

Not required for own-listing reads (per Decision 1): `email_verified_at`, `verification_status`.

## 3. Mutation eligibility preservation

**Unchanged:** `require_eligible_broker_for_mutation()` and `is_mutation_eligible_profile()` still require:
- `email_verified_at IS NOT NULL`
- `verification_status === 'verified'`
- `account_status === 'active'`

Mutation methods still use the strict gate: create, submit_revision, withdraw, resubmit_rejected_listing, renew_listing.

## 4. Property type validation fix

**File:** `includes/Services/ListingService.php`

**Allowlist (owner-approved, exact):**
- `apartment`
- `independent_house`
- `villa`
- `plot`
- `commercial`

**Validation behavior:**
- exact case-sensitive match (`in_array(..., true)`)
- no aliases
- no silent surrounding-whitespace normalization (`raw !== trimmed` rejected)
- empty/invalid/unsupported values rejected with controlled 400 `nivas_invalid_input`
- structural checks retained (string, max 60, no control chars)

**Deferred (unchanged):** `transaction_type` has no schema column and no approved vocabulary; no filter/sort/storage support added.

## 5. Tests and results

**Updated test:** `backend/wordpress/wp-content/plugins/nivas-marketplace/tests/phase-38-3-listing-foundation.php`

Added/covered cases:

### Own-listing read eligibility (Decision 1)
- Active + email verified + business verified: allowed (200).
- Active + email unverified + business pending: allowed (200).
- Active + email verified + business pending: allowed (200).
- Deactivated account: denied (403).
- Cross-owner listing: denied (404).
- Missing authenticated broker context: denied (401).
- Mutation by active but email-unverified broker: denied (403).
- Mutation by active but business-unverified broker: denied (403).

### Property type canonical validation (Decision 3)
- `apartment`, `independent_house`, `villa`, `plot`, `commercial`: accepted.
- Unsupported value (`house`, `flat`, `commercial_space`, `independent house`): rejected.
- Uppercase (`Apartment`, `APARTMENT`): rejected.
- Alias/whitespace variant (`villa `): rejected.
- Empty value: rejected.
- Missing property_type: rejected.

**Phase 38.3 foundation suite result:** PASS — **75 passed, 0 failed**.

## 6. Regression test results

Isolated temp-DB suites (no live DDL/migration):
- `tests/phase-37-3-account.php`: **PASS — 54 passed, 0 failed**
- `tests/phase-37-2-registration.php`: **PASS — 44 passed, 0 failed**
- `tests/migration-0.3.0.php`: **PASS — 40 passed, 0 failed**
- `tests/phase-37-1-recovery.php`: **PASS — 34 passed, 0 failed**

## 7. Files created and modified

**Created:**
- `backend/docs/phase-38-3-2-listing-foundation-business-rule-alignment-report.md`

**Modified:**
- `backend/wordpress/wp-content/plugins/nivas-marketplace/includes/Services/ListingService.php` (read-eligibility narrowing + canonical property_type allowlist/validation only)
- `backend/wordpress/wp-content/plugins/nivas-marketplace/tests/phase-38-3-listing-foundation.php` (focused tests for Decisions 1 and 3)

No other source files modified.

## 8. Schema impact

- **No schema change.**
- **No DDL.**
- **No migration created or executed.**
- No live database data modified.

## 9. Renewal idempotency deferred status

Durable renewal idempotency remains **deferred / blocked for renewal API completion** (Phase 38.3.1 finding unchanged). No renewal idempotency code, storage, endpoint, schema, or migration was added in this phase.

## 10. Git worktree preservation

- Existing dirty worktree preserved.
- No git commit/push/reset/clean/stash/checkout performed.
- Pre-existing modified/untracked files were not reverted.
- Only the requested code/test/report changes for this phase were made.

## 11. Phase 38.4 readiness assessment

**Ready for Phase 38.4 (Broker Listing Creation/Own-Listing Read API foundation work), with constraints:**
- Read-eligibility and property_type gaps are fixed and tested.
- Mutation eligibility remains strict.
- Renewal endpoint remains blocked until durable idempotency schema/contract is owner-approved.
- `transaction_type` remains deferred (no schema column/approved vocabulary).

Recommended next step: Phase 38.4 broker listing creation/list/get endpoints using existing foundation, nonce/capability/ownership checks, canonical property_type validation, and no renewal endpoint exposure until idempotency is resolved.
