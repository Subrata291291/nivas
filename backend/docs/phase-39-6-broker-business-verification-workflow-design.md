# Phase 39.6 — Broker Business Verification Workflow (DESIGN REVISED)

## Status / provenance
- Original phase: 39.6 (DESIGN ONLY) — audit completed.
- 39.6.1 review: D1–D15 extracted for owner review.
- 39.6.2: Owner explicitly approved D1–D15 **for the previous Admin-approval model** (recorded for history; see superseded register below).
- **39.6.2-R (this revision):** New explicit owner decision supersedes initial broker approval model.

**Superseding owner decision (explicit, 39.6.2-R):** Initial broker approval MUST be AUTOMATIC. Admin approval is NOT required for initial broker registration or activation. A broker becomes automatically approved after successfully verifying their registered email address using the existing single-use email verification token. Existing email verification implementation must be reused. No separate approval token. No mandatory KYC.

This revision preserves historical audit findings but supersedes the previous Admin-approval workflow for **initial broker approval/activation**.

## 1. Existing architecture audit (historical, preserved)

**Scope (read-only):** `BrokerRegistrationService`, `BrokerAccountService`, `BrokerProfileRepository`, `EmailVerificationRepository`, `BrokerAuthController`, `BrokerAccountController`, `AdminBrokerReviewController`, `AdminListingReviewController`, `RestRegistrar`, `Capabilities`, migrations 0.1.0/0.3.0, frontend admin/verification pages.

### Confirmed current implementation
- **Registration (`BrokerRegistrationService::register`)**: creates WP user + broker profile with `verification_status='pending'`, `account_status='active'`, `email_verified_at=NULL`; generates CSPRNG token (`random_bytes(32)`, base64url), stores SHA-256 hash in `nivas_broker_email_verification` (`EmailVerificationRepository::create`), sends email with raw token.
- **Email verification (`verify_email`)**: validates token format, rate limit, finds valid hash (`used_at NULL`, `invalidated_at NULL`, `expires_at > now`), checks profile exists and email binding, then `consume()` token (atomic UPDATE WHERE unused/unexpired/uninvalidated), then `mark_email_verified()` (sets `email_verified_at`, `updated_at`), then invalidates other active tokens. Returns `nivas_email_verified`.
- **Atomicity gap (current code):** token consumption and `mark_email_verified()` are separate statements with no DB transaction wrapping both. `mark_email_verified()` return value is ignored. This creates partial-state risk (token consumed but profile not marked verified; or future extension verifying status but token/profile update split). Also no row lock on profile.
- **Login/eligibility (`BrokerAccountService`)**: `is_login_eligible_profile()` requires `email_verified_at != NULL` AND `verification_status === 'verified'` AND `account_status === 'active'`. Login denies with generic `401 nivas_auth_invalid`. Protected actions use `require_eligible_broker()`.
- **No status transition path:** no code sets `verification_status` to verified/rejected/suspended. Registration sets pending only.
- **Admin broker review controller:** profile-change-request review only (`nivas_review_broker_profile_changes`), not broker business verification.
- **Capabilities:** no `nivas_review_broker_verifications` capability.
- **Frontend:** email verification page submits token to existing verify endpoint; admin dashboard is mock/demo.

### Observed problem (historical)
Email-verified brokers remained `verification_status=pending` and could not log in. New owner decision resolves initial activation by making email verification also set `verification_status='verified'` atomically.

## 2. Existing status lifecycle (preserved) + revised target

### Schema (existing)
- `email_verified_at` DATETIME(6) NULL
- `verification_status` ENUM(`pending`,`verified`,`rejected`,`suspended`) DEFAULT `pending`
- `account_status` ENUM(`active`,`deactivated`) DEFAULT `active`

### Current implemented lifecycle
| Event | email_verified_at | verification_status | account_status |
|---|---|---|---|
| Registration | NULL | pending | active |
| Email verified (current code) | set | pending (unchanged) | active |

### Revised target lifecycle (initial approval)
| Event | email_verified_at | verification_status | account_status |
|---|---|---|---|
| Registration | NULL | pending | active |
| Successful email token verification (new required behavior) | set (UTC now) | verified | active (unchanged) |

## 3. Revised business verification workflow (INITIAL APPROVAL = AUTOMATIC)

### Primary workflow
1. Broker submits registration.
2. Backend creates WordPress user and broker profile (`pending`, `active`, `email_verified_at=NULL`).
3. Backend sends existing email verification link containing existing single-use token.
4. Broker opens verification link.
5. Frontend submits token to existing endpoint: `POST /broker/email/verify`.
6. Backend validates: token exists; hash matches; not expired; not used; not invalidated; belongs to correct broker/email; single-use.
7. On success, backend atomically (single transaction) consumes token and sets: `email_verified_at=current UTC`, `verification_status='verified'`.
8. `account_status` remains `active`.
9. Broker can log in using existing auth flow (password + existing eligibility rule).

### Domain separation preserved
- Email verification token proves email control.
- In this revised policy, successful email verification is also the owner-approved automatic business-verification trigger for initial activation.
- Profile-change-request review remains separate.
- Account deactivation/reactivation remains separate.
- No Admin approval required for initial activation.

## 4. State transitions (revised)

### Initial approval transitions (approved)
| Transition | Allowed | Trigger | Preconditions | Atomicity/audit | Session/login effect |
|---|---|---|---|---|---|
| `pending + email_unverified -> verified + email_verified` | Yes (automatic) | Successful `POST /broker/email/verify` token validation | Valid single-use unexpired token bound to broker/email; broker profile exists | Token consume + profile update must be atomic in one DB transaction; token row `used_at` gives consumption trace | Becomes login-eligible if account active and password valid |
| already `verified` + email already verified (replay/re-click) | No new transition | Replayed/used token | Token consume will fail (used_at set) | Return safe invalid/expired/already-used generic response; no duplicate transition | No change |
| `verified` but token replay attempt | No | Replayed token | token not consumable | no state change | no change |

### Admin moderation transitions (NOT approved by 39.6.2-R)
Previous D6/D7/D8/D15-style admin rejection/suspension/reinstatement flows are **not required for initial approval** and are **not automatically approved** by this revision. Any future suspension/rejection/re-review moderation workflow requires separate owner authorization, including roles/capabilities/endpoints/audit policy.

## 5. Atomicity and security contract (design)

### Current risk
Current code path: `consume()` token (atomic SQL) then `mark_email_verified()` (separate SQL) then invalidate other tokens; no transaction; no profile row lock; no verification_status update.

### Required implementation design (future, authorized)
- Use dedicated marketplace DB transaction (`begin/commit/rollback`).
- Lock token row and/or broker profile row for update (`SELECT ... FOR UPDATE`) in same transaction.
- Validate token still valid/unused/unexpired/uninvalidated and email/profile binding.
- Validate broker profile current state is eligible for automatic verification (expected `verification_status='pending'` or already-verified idempotency rule; `account_status` must remain active as-is).
- Consume token (single-use) inside transaction.
- Update broker profile in same transaction: set `email_verified_at=now UTC`, `verification_status='verified'` (and `updated_at=now UTC`) only when preconditions hold.
- Commit only after both succeed. Rollback on any failure.
- Invalidate other active tokens for broker after commit (or safely inside same transaction if using same connection/locking rules; prefer minimal lock scope but correctness first).
- Handle duplicate/replay: token consume affects 0 rows => rollback/no state change, safe generic error.

### Avoided partial states
- Token consumed but broker remains pending: prevented by transaction.
- Broker verified without successful token validation: prevented by validating/consuming token first in same transaction.
- Replayed token causing repeated transitions: prevented by atomic consume predicate and status precondition.

### Security controls preserved
- CSPRNG token generation (`random_bytes`).
- Hash-only token storage (SHA-256).
- Single-use + expiry + invalidation.
- User/email binding check.
- Rate limiting on verify/resend/register.
- Generic safe errors (no enumeration/token leakage).
- No token logging; no token storage in browser localStorage/sessionStorage.
- Existing WP password auth, REST nonce requirements where applicable, existing session invalidation architecture.

## 6. Login eligibility (unchanged)

Preserve exactly:
- `email_verified_at IS NOT NULL`
- `verification_status = 'verified'`
- `account_status = 'active'`

Successful email verification now satisfies the first two (and account remains active by default), so broker becomes eligible under existing rule. No password check weakening.

## 7. Audit and traceability

### Existing traceability
`nivas_broker_email_verification` token row provides: broker_user_id, email, token_hash, expires_at, used_at, invalidated_at, created_at. Successful consumption sets `used_at` (evidence of single-use token consumption).

### Design assessment
- Sufficient for minimal proof that a verification token was consumed (when transaction succeeds).
- Not a full business-decision audit table (no previous/new status, no reviewer, because no admin decision).
- Previous proposed `nivas_broker_verification_decision` admin audit table is **not required for initial automatic approval** and must not be created automatically.

### If future audit table considered
Only if owner later authorizes moderation/admin decisions or needs explicit status-change audit rows. Not approved/required now.

## 8. Existing broker accounts (examples only, no changes)

Examples (diagnostic only): broker 54 and broker 55 had `email_verified_at != NULL`, `verification_status=pending`, `account_status=active`.

### Impact
- **New registrations:** after successful email verification they become `verified` automatically (under revised implementation) and can log in.
- **Existing pending brokers whose email is already verified (e.g., 54/55):** they remain pending until an explicitly owner-authorized, audited reconciliation action is performed. No automatic background change, no SQL UPDATE in this phase.
- **Previously verified brokers:** no change.

### Reconciliation (future, owner-authorized only)
Possible options to evaluate later: one-time audited admin script/CLI/SQL with explicit approval and backup/rollback notes; or manual admin-assisted re-verification flow. Not selected or executed now.

## 9. Frontend contract (design only)

Preserve existing registration and verification UI.

On successful verification:
- Show verification success.
- Explain broker account is now eligible to sign in (no Admin approval messaging).
- Allow navigation to login.
- Do not add KYC upload UI.
- Do not store tokens in browser storage.

## 10. Test strategy (future)

- Valid token automatically verifies email and sets broker verified (atomic).
- Expired token rejected.
- Invalid token rejected.
- Replayed token rejected.
- Token/email mismatch rejected.
- Token consumption + profile update atomicity (no partial state).
- Concurrent verification attempts: one succeeds, others fail safely.
- Broker can log in after successful verification.
- Pending unverified broker cannot log in.
- Deactivated broker cannot log in even if verified/email verified.
- Existing password checks remain mandatory.
- No Admin approval endpoint required for initial activation.
- No public status mutation endpoint introduced.

## 11. Updated owner decision register

### Already approved (authoritative, preserved)
- Email verification and business verification remain separate concepts; this revision uses successful email verification as the automatic initial-approval trigger.
- No mandatory Admin KYC for initial broker registration.
- Login eligibility remains: `email_verified_at IS NOT NULL AND verification_status='verified' AND account_status='active'`.
- No public broker verification mutation endpoint. No auth bypass. No direct SQL broker status changes.

### 39.6.2-R approved decision (supersedes initial approval model)
- **A1 (APPROVED):** Initial broker approval is AUTOMATIC after successful existing email verification token validation.
- **A2 (APPROVED):** Reuse existing email verification flow/token/endpoint (`POST /broker/email/verify`); no separate approval token.
- **A3 (APPROVED):** On successful verification, atomically set `email_verified_at=current UTC` and `verification_status='verified'`; keep `account_status='active'`.
- **A4 (APPROVED):** No Admin approval required for initial registration/activation.
- **A5 (APPROVED):** No mandatory KYC.

### Historical D1–D15 (from previous Admin-approval model) — SUPERSEDED for initial approval
The following were recorded as approved in 39.6.2 for the prior model, but are **superseded for initial broker approval/activation** by 39.6.2-R. They must not be implemented as requirements for initial activation. Any future moderation use requires separate owner authorization.

| ID | Prior question | Prior approved option (39.6.2, historical) | 39.6.2-R status |
|---|---|---|---|
| D1 | Reviewer role | A Administrator only | Superseded for initial approval |
| D2 | Dedicated capability `nivas_review_broker_verifications` | A dedicated capability | Superseded for initial approval |
| D3 | Self-approval disallowed | A disallow | Superseded for initial approval |
| D4 | Email verified before admin approval | A yes | Superseded as admin-approval precondition; email verification itself remains required by flow |
| D5 | Rejection reason mandatory | A required | Superseded for initial approval |
| D6 | Rejected -> pending re-review | A | Superseded for initial approval |
| D7 | verified -> suspended | A allowed | Not required now; future moderation requires separate owner authorization |
| D8 | suspended -> verified | A | Not required now; future moderation requires separate owner authorization |
| D9 | Broker-visible safe reason | B | Not required now; future moderation requires separate owner authorization |
| D10 | No mandatory KYC/manual review | A | Reaffirmed (no mandatory KYC) |
| D11 | Dedicated immutable audit table | A | Not required for initial automatic approval |
| D12 | Append-only immutable audit | A | Not required for initial automatic approval |
| D13 | Invalidate sessions on reject/suspend | A | Not applicable to initial approval; keep session invalidation architecture for future authorized moderation |
| D14 | Same-state 409 | A | Not applicable to initial approval flow; replay handled by token invalid/consumed response |
| D15 | Single reviewer MVP | A | Superseded for initial approval |

## 12. Implementation roadmap (future, owner-authorized only)

1. **Owner-authorized implementation phase:** update `BrokerRegistrationService::verify_email()` / repository methods to atomically consume token and set `email_verified_at` + `verification_status='verified'` in one transaction with proper locking/failure handling.
2. **Repository support:** add atomic verify+consume method (or transaction-scoped sequence) in dedicated DB connection; ensure `mark_email_verified`/status update is conditional.
3. **Tests:** unit/integration tests for atomicity, replay, expiry, mismatch, concurrency, login eligibility.
4. **Frontend message review:** confirm success copy states "eligible to sign in" (no admin approval) — only if owner authorizes frontend change.
5. **Existing-account reconciliation plan:** separate owner-authorized audited one-off for brokers 54/55 (no automatic change).
6. **Future moderation (separate):** only if owner explicitly authorizes suspension/rejection workflow.

## 13. Final git status (for this doc revision)

Initial status before this doc edit: dirty worktree preserved (pre-existing modified/untracked files; no source changes by this phase).

## 14. Confirmation

No PHP source, React source, database, schema, migration, wp-config.php, WordPress core/options, or env secrets modified. No migrations/tests/runtime API calls. Brokers 54/55 untouched. No commit/push/reset/clean/stash/checkout.

**Phase 39.6.2-R status: DESIGN REVISION COMPLETE (documentation only). Implementation blocked pending explicit owner authorization.**
