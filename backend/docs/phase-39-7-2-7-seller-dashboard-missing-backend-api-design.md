# Phase 39.7.2.7 — Seller Dashboard Missing Backend APIs (Design & Planning Only)

**Status:** Design/planning only. **No PHP, TypeScript, React, DB schema, migration, config, or WordPress core changes implemented.**  
**Date:** 2026-12-23 (local)  
**Scope:** Seller/Broker dashboard gaps after Phase 39.7.2.6 (Buyer Leads, Plans & Featured, Payment History; plus subscription/entitlement visibility needed by Plans).  
**Environment context:** Local MAMP only; WordPress + plugin backend; dedicated `nivas_marketplace` DB; REST namespace `/wp-json/nivas/v1/`; WP cookie auth + REST nonce.

## 1. Executive summary

Phase 39.7.2.6 removed fake dashboard data and connected only the sections with real backend support: Overview (`GET /broker/dashboard/overview`) and My properties (`GET /broker/listings`) plus authenticated profile (`/broker/me`). The remaining tabs (Buyer leads, Plans & featured, Payment history) are intentionally unavailable because no approved backend contracts exist.

This document defines **proposed** backend API contracts for those gaps. It does **not** authorize implementation. It preserves existing Nivas business rules: leads are exclusive to the assigned broker, no reassignment, buyer contact access requires consent and is blocked on revocation, broker cannot export buyer contact details, admin controls authoritative lead lifecycle, and no frontend-trusted payment status.

Key reality check: the Phase 27 schema design describes `nivas_buyer_inquiry` and related flows, but **current migrations (0.1.0–0.5.0) do not create `nivas_buyer_inquiry` / buyer-report tables** (0.3.0 is email verification metadata; 0.4.0/0.5.0 are renewal idempotency). Subscription, featured-listing, and payment tables are also **not present** in current migrations and were explicitly deferred in Phase 27. Therefore most missing dashboard APIs require schema/contract decisions before implementation.

## 2. Existing architecture assessment

### 2.1 What exists (relevant)
- **Auth:** WordPress cookie session + REST nonce. Broker read permission pattern: logged-in + `nivas_view_own_account`. Broker mutation: logged-in + `nivas_manage_own_account` + `Nonce::verify_rest_request()`. Admin: `nivas_manage_platform` (per existing controllers).
- **Broker APIs:** registration/verification/login/logout/me/profile/password (`BrokerAuthController`, `BrokerAccountController`), listing CRUD/submit/withdraw/renew (`BrokerListingController`), dashboard overview (`GET /broker/dashboard/overview`).
- **Dashboard frontend (current):** Overview uses real overview API; My properties uses real listings API; Profile uses auth profile; Leads/Plans/Payments show unavailable states. `BrokerDashboardOverview` already reserves nullable fields for `featured_count`, `subscription`, `inquiries`, `qualified_leads`, `site_visits`, `views`, `conversion_rate`.
- **Data model present in migrations:** broker profile/change requests/email verification, listings/revisions, listing renewal idempotency. No inquiry/lead, subscription, featured-purchase, or payment tables in 0.1.0–0.5.0.
- **Phase 27 design (not fully migrated):** defines `nivas_buyer_inquiry` with consent, exclusive broker routing, dedupe by phone hash + canonical phone, revocation blocks contact access, no IP stored in marketplace table, admin-only report PII rules. Subscription/payment/commission tables explicitly not proposed.

### 2.2 Constraints to preserve
- Dedicated `nivas_marketplace` DB only; global `$wpdb` only for WP auth/core.
- Prepared SQL / identifier whitelist / `SafeError` / redaction.
- No secrets/PII leakage; no buyer contact export.
- No invented prices, quotas, tax, refund, commission, or auto-renew business rules.
- No frontend-trusted payment activation.

## 3. Buyer Leads API contracts (proposed)

### 3.1 Business rules (must hold)
- Lead/inquiry belongs to the listing's broker (`broker_user_id` copied/owned at submission time); **exclusive, no reassignment**.
- Broker cannot change assignment.
- Buyer consent mandatory at inquiry submission; consent revocation immediately blocks broker access to buyer contact details.
- Broker cannot export buyer contact details (no CSV/export endpoint; list/detail responses must not be bulk-export oriented; rate-limited; no raw phone in list unless explicitly allowed by approved rule — see below).
- Admin controls authoritative lead lifecycle (status transitions/review where applicable).
- Broker notes retain audit history (append-only audit records; no destructive overwrite without history).
- No unauthorized buyer PII.

### 3.2 Data availability / dependency
**Blocked by schema availability.** `nivas_buyer_inquiry` is designed in Phase 27 but not present in current migrations. Lead notes/audit table is not designed/created. Before implementation, owner must approve: migration for inquiry table (or confirm existing), notes/audit table design, lifecycle statuses, retention/erasure after revocation, and contact visibility rules.

### 3.3 Proposed endpoints

| Endpoint | Method | Purpose | Auth | Capability | Ownership |
|---|---|---|---|---|---|
| `/broker/leads` | GET | Paginated broker lead inbox | WP cookie + logged in | `nivas_view_own_account` | server binds to current broker user; only rows where `broker_user_id=current_user` |
| `/broker/leads/{id}` | GET | Lead detail for owner broker | WP cookie + logged in | `nivas_view_own_account` | row must belong to current broker |
| `/broker/leads/{id}/notes` | GET | Paginated notes/audit history for owner broker lead | WP cookie + logged in | `nivas_view_own_account` | lead must belong to current broker |
| `/broker/leads/{id}/notes` | POST | Add broker note (append-only) | WP cookie + logged in + REST nonce | `nivas_manage_own_account` | lead must belong to current broker; broker cannot change lead status/assignment |
| `/admin/leads` | GET | Admin lead queue/list (future) | WP cookie + nonce for reads per policy | `nivas_manage_platform` | admin-scoped |
| `/admin/leads/{id}/status` | POST | Admin authoritative lifecycle transition | WP cookie + REST nonce | `nivas_manage_platform` | admin-scoped; audited |

*No broker export endpoint is proposed.*

### 3.4 Request/response contracts (proposed)

#### GET `/broker/leads`
Query params:
- `page` (int, default 1, min 1)
- `per_page` (int, default 20, min 1, max 50)
- `status` (optional enum; **unresolved** — see §10)
- `listing_id` (optional int, owner-scoped filter)

Response 200:
```json
{
  "code": "nivas_broker_leads_listed",
  "message": "Leads loaded.",
  "data": {
    "leads": [
      {
        "id": 123,
        "listing_id": 45,
        "listing_title": "2BHK Apartment",
        "status": "new",
        "buyer_name": "Buyer Name",
        "buyer_phone_masked": "+91******3210",
        "buyer_phone_available": false,
        "consent_given": true,
        "consent_revoked": false,
        "created_at": "2026-12-23 10:00:00",
        "updated_at": "2026-12-23 10:00:00"
      }
    ],
    "page": 1,
    "per_page": 20,
    "total": 1
  }
}
```

PII rules:
- Never return `buyer_phone_hash`, `reporter_phone`, raw secrets, or IP.
- `buyer_phone` (full) may be returned **only** on detail endpoint when `consent_given=true` AND `consent_revoked_at IS NULL` AND broker owns lead AND business rule allows contact access. List endpoint should return masked/availability flag by default to reduce accidental exposure.
- On revocation: `buyer_phone_available=false`, no full phone/name per approved privacy rule; **owner decision needed** whether name remains visible or is redacted (Phase 27 notes contact details masked/blocked; recommend redacting both name and phone in broker responses after revocation).

#### GET `/broker/leads/{id}`
Response 200 includes allowed detail fields, listing summary, consent state, lifecycle status, and `notes_count` (or separate notes call). No admin-only fields.

#### POST `/broker/leads/{id}/notes`
Request:
```json
{ "note": "Called buyer, requested site visit." }
```
Rules: trim, non-empty, max length (proposed 2000 chars), plain text only, no PII export. Server stores `lead_id`, `broker_user_id`, `note`, `created_at` UTC; append-only. No edit/delete endpoint in v1.

Response 201:
```json
{ "code": "nivas_broker_lead_note_created", "message": "Note saved.", "data": { "note": {"id":1,"created_at":"..."} } }
```

### 3.5 Errors
- 401 `nivas_unauthorized`
- 403 `nivas_forbidden` (not broker / no capability)
- 403/404 ownership denial: use `nivas_not_found` or `nivas_forbidden` consistently with existing policy (recommend 404 to avoid ID enumeration) — **owner/implementation convention decision**.
- 404 `nivas_lead_not_found`
- 400 `nivas_invalid_request` / validation codes
- 409 `nivas_invalid_state` (e.g., note on inaccessible lead) — only if needed
- 429 `nivas_rate_limited`

## 4. Subscription API contracts (proposed)

### 4.1 Business rules / constraints
- No subscription pricing, plan catalog, payment activation rules, or renewal billing rules have been approved.
- Phase 27 states renewal is free when subscription active; inactive-subscription renewal fee is deferred. No schema exists.
- Dashboard must not fabricate plan/price/status.

### 4.2 Proposed endpoints (minimal, read-only)

| Endpoint | Method | Purpose | Auth | Capability |
|---|---|---|---|---|
| `/broker/subscription/current` | GET | Current broker subscription/entitlement summary | logged in | `nivas_view_own_account` |

No create/purchase/cancel endpoints proposed until pricing/business rules and Razorpay order/verification flows are approved.

### 4.3 Proposed response
```json
{
  "code": "nivas_broker_subscription_loaded",
  "message": "Subscription loaded.",
  "data": {
    "subscription": {
      "status": "none|active|expired|cancelled|pending",
      "plan_name": null,
      "plan_code": null,
      "started_at": null,
      "expires_at": null,
      "remaining_days": null,
      "renews_at": null,
      "renewal_mode": "manual",
      "is_active": false
    }
  }
}
```

All fields nullable/explicit when unknown. If no subscription system exists, endpoint should return `status:"none"` and null dates only after schema/business rule approval; until then frontend remains unavailable.

### 4.4 Unresolved decisions
- Plan catalog (names, durations, entitlements, limits).
- Pricing/currency/tax/GST treatment.
- Whether subscription is required for listing publication/renewal.
- Renewal behavior after expiry; grace period.
- Source of truth for entitlement (marketplace DB table vs admin-managed record).
- Manual vs auto-renew (Razorpay autopay is out of scope unless approved).

## 5. Featured Listing API contracts (proposed)

### 5.1 Approved/known constraints (from owner context)
- Featured listing is a separate paid add-on.
- Duration is 7 days.
- Manual purchase.
- No automatic renewal.
- Non-refundable.
- Placement: Homepage Featured Properties and above-search placement.
- Random rotation.

### 5.2 Unknown / not approved
- Price, currency display rules, taxes.
- Eligibility (only approved/published listing? max active featured slots? one per broker/listing?).
- Purchase/payment flow and server-side verification.
- Whether featured is per-listing purchase record or entitlement credit.
- Refund/chargeback operational handling (policy says non-refundable; operational process unresolved).
- Admin override/cancellation rules.

### 5.3 Proposed endpoints

| Endpoint | Method | Purpose | Auth | Capability |
|---|---|---|---|---|
| `/broker/featured/status` | GET | Summary of broker featured listings/eligibility | logged in | `nivas_view_own_account` |
| `/broker/listings/{id}/featured` | GET | Featured status for one owned listing | logged in | `nivas_view_own_account` |
| `/broker/featured/purchases` | GET | Paginated featured purchase/history records | logged in | `nivas_view_own_account` |
| `/broker/featured/checkout` | POST | Create server-side checkout/order intent (future) | logged in + nonce | `nivas_manage_own_account` + active verified broker |

No client-side activation endpoint. No endpoint accepts "payment succeeded" from frontend as truth.

### 5.4 Proposed response shapes

#### GET `/broker/featured/status`
```json
{
  "code": "nivas_broker_featured_status_loaded",
  "message": "Featured status loaded.",
  "data": {
    "active_featured_count": 0,
    "max_active_featured": null,
    "can_purchase": false,
    "featured_duration_days": 7,
    "items": [
      {
        "listing_id": 10,
        "listing_title": "...",
        "status": "active|expired|pending_payment|cancelled",
        "starts_at": null,
        "expires_at": null,
        "remaining_days": null,
        "placement": ["homepage_featured", "above_search"]
      }
    ]
  }
}
```

`can_purchase` must be computed server-side from approved rules; until rules are approved return `false` or `null` with explicit unavailable contract. No price field unless approved.

#### POST `/broker/featured/checkout` (future, blocked)
Request: `{ "listing_id": 10 }`
Server-side checks: ownership, listing eligible, no conflicting active featured state, broker active/verified, idempotency key required. Creates pending local order record before gateway order. Returns only checkout data needed by approved Razorpay flow; never secret key.

## 6. Payment History API contracts (proposed)

### 6.1 Business rules / constraints
- Razorpay selected as future gateway; not integrated.
- Never trust frontend payment status.
- Server-side verification required before marking payment captured/activating entitlement.
- Pricing/tax/refund/activation rules pending owner approval.
- No credentials/orders/payments/webhooks implemented.

### 6.2 Proposed endpoints

| Endpoint | Method | Purpose | Auth | Capability |
|---|---|---|---|---|
| `/broker/payments` | GET | Paginated broker payment history | logged in | `nivas_view_own_account` |
| `/broker/payments/{id}` | GET | Broker payment detail | logged in | `nivas_view_own_account` |
| `/payments/razorpay/webhook` | POST | Razorpay webhook (server-to-server) | webhook signature verification | N/A (signature, not WP nonce/cookie) |

No broker-facing endpoint to confirm payment. Webhook/admin reconciliation is internal.

### 6.3 GET `/broker/payments`
Query params: `page`, `per_page` (max 50), optional `status`, optional `purpose` (`subscription|featured_listing` — only when approved).

Response 200:
```json
{
  "code": "nivas_broker_payments_listed",
  "message": "Payments loaded.",
  "data": {
    "payments": [
      {
        "id": 501,
        "purpose": "featured_listing",
        "reference_type": "listing",
        "reference_id": 10,
        "amount_minor_units": null,
        "currency_code": "INR",
        "status": "created|authorized|captured|failed|refunded|partially_refunded|disputed|unknown",
        "razorpay_order_id": "order_...",
        "razorpay_payment_id": "pay_...",
        "receipt": "nivas_feat_...",
        "created_at": "2026-12-23 10:00:00",
        "updated_at": "2026-12-23 10:00:00",
        "captured_at": null,
        "refunded_at": null,
        "invoice_available": false
      }
    ],
    "page": 1,
    "per_page": 20,
    "total": 0
  }
}
```

Rules:
- Only current broker's records.
- Do not expose gateway secrets, signatures, full webhook payloads, or internal reconciliation notes.
- Amounts/tax breakdown only from server records; no client-supplied amount acceptance.
- Status reflects server-verified state machine, not frontend callback.

### 6.4 Server-side verification requirements (for future implementation)
- Create local pending payment/order record before calling Razorpay.
- Store amount/currency/purpose/reference/owner server-side; ignore client amount.
- Verify Razorpay payment signature on server for checkout flow.
- Verify webhook signature (dedicated secret) for webhook endpoint; idempotent processing.
- Reconcile by fetching order/payment from Razorpay API when needed.
- Activate entitlement only after verified captured state and matching local order.
- Handle duplicates/idempotency (same order/payment/webhook event).
- Record audit events/state transitions.
- Refund/dispute fields only if supported by approved business rules and gateway events.

## 7. Security and authorization matrix

| Proposed endpoint | Auth | Capability | Nonce | Ownership check | Rate limit | PII/notes |
|---|---|---|---|---|---|---|
| GET `/broker/leads` | required | `nivas_view_own_account` | no (read) | `broker_user_id=current_user` | yes (read throttle) | masked contact; no export |
| GET `/broker/leads/{id}` | required | `nivas_view_own_account` | no | owner row only | yes | full phone only if consent active + approved |
| GET `/broker/leads/{id}/notes` | required | `nivas_view_own_account` | no | owner lead only | yes | no buyer PII in notes response beyond needed |
| POST `/broker/leads/{id}/notes` | required | `nivas_manage_own_account` | yes | owner lead only | yes | plain text, max length |
| GET `/broker/subscription/current` | required | `nivas_view_own_account` | no | current user | light | no payment secrets |
| GET `/broker/featured/status` | required | `nivas_view_own_account` | no | current user/listings | light | no pricing secrets |
| GET `/broker/listings/{id}/featured` | required | `nivas_view_own_account` | no | listing owner | light | — |
| GET `/broker/featured/purchases` | required | `nivas_view_own_account` | no | current user | light | — |
| POST `/broker/featured/checkout` | required | `nivas_manage_own_account` | yes | listing owner + active broker | strict + idempotency | server-side amount/order only |
| GET `/broker/payments` | required | `nivas_view_own_account` | no | current user | light | no gateway secrets/signature payload |
| GET `/broker/payments/{id}` | required | `nivas_view_own_account` | no | current user | light | same |
| POST `/payments/razorpay/webhook` | signature-verified | n/a | n/a | gateway signature | webhook throttling/idempotency | raw payload not logged with secrets |

### 7.1 Common security controls
- Deny unauthenticated with `nivas_unauthorized` (401).
- Deny missing capability with `nivas_forbidden` (403).
- Validate `id` params as positive integers (`^[1-9]\d*$`).
- All SQL prepared; no user input in identifiers.
- `Cache-Control: no-store` for authenticated/private responses.
- Pagination caps (max 50). No unbounded list endpoints.
- No CORS relaxation. No custom JWT.
- Redact logs; never log phone numbers, tokens, signatures, webhook secrets, or raw payment payload secrets.

## 8. Database impact assessment

### 8.1 Existing tables sufficient?
**No.** Current migrations do not provide lead inbox/notes, subscription, featured purchase, or payment tables.

### 8.2 Likely schema needs (design-only; requires approval)

| Area | Needed | Notes |
|---|---|---|
| Buyer leads | `nivas_buyer_inquiry` (Phase 27 design) + `nivas_buyer_inquiry_note` (new, append-only audit) | Inquiry table exists in Phase 27 design but not in migrations 0.1.0–0.5.0. Notes table not designed before. |
| Subscription | `nivas_broker_subscription` or equivalent | No schema approved. Must not encode invented pricing. |
| Featured | `nivas_listing_featured_purchase` / `nivas_listing_featured` | Must represent 7-day window, manual purchase, no auto-renew, status, listing/owner linkage. |
| Payments | `nivas_payment_order` / `nivas_payment_event` (or equivalent) | Must store server-side amount/currency/status/order/payment IDs, purpose/reference, idempotency keys, verification state. |
| Audit/notes | append-only notes/events | Broker notes need audit history. Payment/webhook events need audit trail. |

### 8.3 Indexes / relationships (proposed when designed)
- Leads: `(broker_user_id, created_at DESC)`, `(broker_user_id, status, created_at DESC)`, `(listing_id)`, unique inquiry dedupe keys per approved Phase 27.
- Notes: `(inquiry_id, created_at DESC)`, `(broker_user_id)`.
- Featured: `(broker_user_id, status)`, `(listing_id, status, expires_at)`, `(expires_at)` for expiry job/query.
- Payments: `(broker_user_id, created_at DESC)`, unique `(razorpay_order_id)`, unique `(razorpay_payment_id)` where applicable, idempotency key unique.

### 8.4 Migration impact
- New migrations required (next available versions after 0.5.0). No existing migration modification.
- All MySQL 5.7-safe, idempotent, explicit-run rules apply.
- No migration execution in this phase.

## 9. Frontend integration contracts

### 9.1 Buyer Leads tab
- **Endpoint:** `GET /broker/leads?page=1&per_page=20` (after implementation).
- **TS interface (proposed):** `BrokerLeadListItem`, `BrokerLeadsResponse { code,message,data:{leads,page,per_page,total} }`.
- **Loading:** skeleton/table loading state.
- **Empty:** "No buyer leads yet."
- **Error:** retry button; no fake rows.
- **Unavailable (current):** keep not-connected state until endpoint exists.
- **Cache:** cache first page per session; invalidate on note create/status-affecting action (if added).

### 9.2 Subscription / Plans tab
- **Endpoint:** `GET /broker/subscription/current` and/or `GET /broker/featured/status`.
- **TS interface (proposed):** `BrokerSubscription`, `BrokerSubscriptionResponse`.
- **Empty/none:** explicit "No active subscription" from real API.
- **Unavailable (current):** keep not-connected state.
- **Cache:** cache on load; manual refresh; invalidate after successful verified purchase (future).

### 9.3 Featured listings
- **Endpoint:** `GET /broker/featured/status`.
- **TS interface:** `BrokerFeaturedStatusResponse`.
- **States:** loading/empty/error/unavailable.
- **Cache:** invalidate after checkout verification completes (future, server-confirmed).

### 9.4 Payment history
- **Endpoint:** `GET /broker/payments?page=1&per_page=20`.
- **TS interface:** `BrokerPaymentListItem`, `BrokerPaymentsResponse`.
- **Empty:** "No payments yet."
- **Error/unavailable:** explicit state; no fake invoices.
- **Cache:** cache first page; invalidate on verified payment status change/refresh.

### 9.5 Overview integration
When real data exists, populate existing nullable overview fields (`inquiries`, `qualified_leads`, `featured_count`, `subscription`) via same ownership-scoped services; keep unsupported metrics null until defined.

## 10. Unresolved business decisions

1. **Buyer inquiry schema rollout:** Phase 27 inquiry table is designed but not migrated in 0.1.0–0.5.0. Confirm approved schema/migration plan.
2. **Lead lifecycle statuses:** exact status enum (`new/contacted/visit_scheduled/closed_won/closed_lost` etc.) not approved.
3. **Broker visibility after consent revocation:** hide phone only vs hide name+phone; Phase 27 states contact access blocked — exact redaction contract needs owner confirmation.
4. **Lead notes policy:** editable/deletable vs append-only (recommend append-only audit).
5. **Lead PII exposure in list:** masked phone vs hidden until detail; export prohibition confirmed but UI detail access needs explicit rule.
6. **Subscription plans/pricing/entitlements/tax/renewal:** all deferred.
7. **Featured price, eligibility, slot limits, listing eligibility, purchase flow, refund operations:** partially unknown.
8. **Payment schema and reconciliation:** order/payment/event model, refund handling, invoice availability, Razorpay webhook idempotency details.
9. **Inquiry retention/erasure after revocation:** deferred in Phase 27.
10. **Admin lead management endpoints:** required for authoritative lifecycle but not designed in detail here.

## 11. Implementation dependency order (when approved)

1. **Owner decisions first:** lead lifecycle, consent redaction, notes policy, subscription/featured pricing & rules, payment/refund rules.
2. **Schema/migrations:** buyer inquiry (if not already migrated) + lead notes + featured + subscription + payment tables (MySQL 5.7 safe, idempotent, reviewed).
3. **Domain services/repositories:** owner-scoped queries, consent masking, append-only notes, server-side payment state machine.
4. **Broker read APIs:** leads list/detail, subscription current, featured status, payments list/detail.
5. **Admin/verification APIs:** lead lifecycle admin control, payment webhook/signature verification, reconciliation jobs.
6. **Frontend integration:** replace unavailable states with real API bindings; keep null/unavailable for still-undefined metrics.
7. **Tests:** PHPUnit for auth/ownership/PII masking/pagination/idempotency/state transitions; Vitest/RTL for UI states.

## 12. Acceptance criteria (for future implementation phase)

- No fake/mock business data in dashboard.
- All new endpoints enforce WP cookie auth + existing permission model + nonce for mutations.
- Broker can only access own leads/listings/payments/featured/subscription records.
- No buyer contact export endpoint.
- Consent revocation blocks buyer contact access immediately in broker APIs.
- Lead notes are audit-preserved per approved policy.
- Payment status changes only from server-verified gateway/webhook/reconciliation events.
- Featured duration 7 days, manual purchase, no auto-renew, non-refundable behavior reflected only as approved.
- Pagination capped and validated.
- No secrets/PII in logs or responses.
- PHPUnit + frontend tests + TS/lint/build pass.

## 13. Confirmation

- **Design only:** this document proposes contracts; it does not implement them.
- **No PHP/TS/React source files modified** for this phase.
- **No DB schema/migrations/records changed.**
- **No wp-config/WordPress core/auth architecture changes.**
- **No Hostinger/deploy/git destructive actions.** Dirty worktree preserved.
