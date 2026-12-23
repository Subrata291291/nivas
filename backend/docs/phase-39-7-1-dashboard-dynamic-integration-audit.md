# Phase 39.7.1 — Complete Seller & Broker Dashboard Dynamic Integration Audit

**Scope:** READ-ONLY audit. No frontend/backend/tests/config/DB changes made.

## 1. Complete dashboard page inventory

### Authenticated Seller & Broker hub (primary scope)
| Route | Page / Component | Auth guard | Notes |
|---|---|---|---|
| `/seller/dashboard` | `src/pages/SellerBrokerDashboardPage.tsx` | `RequireAuth role="broker"` inside `SellerLayout` | Main seller/broker dashboard with tabs: Overview, My properties, Buyer leads, Plans & featured, Payment history, Profile & KYC. |
| `/seller/properties/new` | `src/pages/AddPropertyListingPage.tsx` (via router) | `RequireAuth role="broker"` / `SellerLayout` | Separate page linked from `SellerLayout` nav ("Add property"). **Not a dashboard tab** (tabs do not include Add Property) but is an authenticated seller hub page. |
| `/seller/billing/plans` | `src/pages/ListingPlansPage.tsx` | `SellerLayout` | Billing/pricing page (also used by admin route). |
| `/seller/billing/subscription` | `src/pages/BrokerSubscriptionPage.tsx` | `SellerLayout` | Subscription page. |
| `/seller/billing/featured` | `src/pages/FeaturedListingPurchasePage.tsx` | `SellerLayout` | Featured boost purchase page. |
| `/seller/billing/payments` | `src/pages/PaymentHistoryPage.tsx` | `SellerLayout` | Payment history page. |

### Seller dashboard internal components (all under `src/components/seller-dashboard/`)
- `SellerBrokerTabs.tsx` — tab navigation, hardcoded module labels/counts from data.
- `SellerBrokerOverview.tsx` — KPI cards, top listing performance, latest qualified leads.
- `SellerBrokerPanels.tsx` — Properties, Leads, Plans, Payments, Profile & KYC panels (Profile & KYC contains real password-change API integration).
- `sellerDashboardShared.tsx` — shared UI primitives (`DemoNote`, `NoOpButton`, `Panel`, `StatusBadge`).

### Shared/authenticated shell
- `src/layouts/SellerLayout.tsx` — nav includes Dashboard + Add property + billing links.
- `src/components/domain/DashboardShell.tsx` — uses real auth (`useAuth`), real logout, displays authenticated profile email; nav items static.
- `src/components/routes/RequireAuth.tsx` (guard) — real session check.

### Other authenticated dashboards (inventory context)
| Route | Page | Status |
|---|---|---|
| `/buyer/dashboard` | `BuyerDashboardPage.tsx` | Mock/demo (not audited in detail; outside seller/broker primary scope but authenticated). |
| `/admin/*` | `AdminOperationsDashboardPage.tsx`, `AdminLeadManagementPage.tsx`, billing pages | Mock/demo/admin-mixed; admin listing/broker review APIs exist but UI is mostly mock. |

## 2. Frontend mock-data inventory (seller/broker)

### Primary mock data source
`src/data/sellerBrokerDashboard.ts` (fully static):
- `SELLER_MODULES` — hardcoded counts (`My properties: 11`, `Buyer leads: 19`).
- `SELLER_KPIS` — all KPI values/notes/badges hardcoded (active listings, pending/rejected, subscription, inquiries, qualified leads, views/conversion).
- `TOP_LISTINGS` — 3 hardcoded demo listings with views/leads/status.
- `LATEST_LEADS` — 2 hardcoded demo leads.
- `SELLER_PROPERTIES` — 3 hardcoded demo properties.
- `SELLER_LEADS` — 2 hardcoded demo leads.
- `SELLER_PLANS` — 3 hardcoded plans/prices/features/active state.
- `SELLER_PAYMENTS` — 2 hardcoded invoices.
- `SELLER_PROFILE` — hardcoded agency/city/verification text.

### Component-level mock/static behavior
| Component | Mock/static dependency | Real integration |
|---|---|---|
| `SellerBrokerTabs.tsx` | Reads counts/labels from `SELLER_MODULES` static data. | None. |
| `SellerBrokerOverview.tsx` | All KPIs, top listings, latest leads from static data. "Manage all"/"View all" only switches tabs. | None. |
| `SellerBrokerPanels.tsx` > PropertiesPanel | Static table from `SELLER_PROPERTIES`; "Edit" opens local modal that saves nothing (`DemoNote`). Counts in title/description hardcoded. | None. |
| `SellerBrokerPanels.tsx` > LeadsPanel | Static table from `SELLER_LEADS`; actions are `NoOpButton`. Counts hardcoded. | None. |
| `SellerBrokerPanels.tsx` > PlansPanel | Static plans/prices/actions from `SELLER_PLANS`; all actions no-op. | None. |
| `SellerBrokerPanels.tsx` > PaymentsPanel | Static invoices from `SELLER_PAYMENTS`. | None. |
| `SellerBrokerPanels.tsx` > VerificationPanel (profile fields) | Agency/city/verification status hardcoded from `SELLER_PROFILE`; profile form local state only, not saved. | **None for profile/KYC.** |
| `SellerBrokerPanels.tsx` > VerificationPanel (change password) | N/A | **DYNAMIC (real):** `POST /broker/password/change` with `X-WP-Nonce`, error handling, session clear + redirect on success. |
| `sellerDashboardShared.tsx` | `DemoNote` default says "Demo snapshot..." `NoOpButton` shows demo-only titles and disables actions. | None. |
| `SellerLayout.tsx` | Static nav labels/routes. Includes "Add property" nav link (`/seller/properties/new`) and billing links. | Shell auth/logout is real. |
| `DashboardShell.tsx` | "Nivas · frontend foundation" footer text. | Real auth state, logout API, profile email display. |

### Seller hub billing/add-property pages (separate routes)
These are authenticated seller-hub pages but use mock/static data (not audited line-by-line for every field; classified by existing project pattern/docs):
- `AddPropertyListingPage.tsx` — mock/local form behavior (not wired to broker listing APIs).
- `ListingPlansPage.tsx`, `BrokerSubscriptionPage.tsx`, `FeaturedListingPurchasePage.tsx`, `PaymentHistoryPage.tsx` — static/demo billing content.

## 3. Existing API inventory (relevant)

| Endpoint | Method | Auth | Purpose | Frontend use |
|---|---|---|---|---|
| `/broker/auth/register` | POST | Public | Registration | Register flow (real). |
| `/broker/email/verify` | POST | Public | Email verification (auto-approves pending->verified per Phase 39.6.3) | Verify flow (real). |
| `/broker/email/verification/resend` | POST | Public | Resend verification | Real. |
| `/broker/auth/login` | POST | Public (credentials) | Login | Real. |
| `/broker/auth/nonce` | GET | Auth + `nivas_view_own_account` | REST nonce bootstrap | Real. |
| `/broker/me` | GET | Auth + `nivas_view_own_account` | Current broker profile | Real (session restore). |
| `/broker/auth/logout` | POST | Auth + `nivas_manage_own_account` + nonce | Logout | Real. |
| `/broker/password/change` | POST | Auth + `nivas_manage_own_account` + nonce | Change password | Real (dashboard Profile & KYC). |
| `/broker/password/reset/request` | POST | Public | Reset request | Real. |
| `/broker/password/reset/confirm` | POST | Public | Reset confirm | Real. |
| `/broker/profile` | GET | Auth + `nivas_view_own_account` | Profile read | **Not used by dashboard profile panel.** |
| `/broker/profile` | PATCH | Auth + `nivas_manage_own_account` + nonce | Profile patch | **Not used.** |
| `/broker/profile/change-requests` | POST | Auth + `nivas_manage_own_account` + nonce | Submit sensitive change request | **Not used.** |
| `/broker/profile/change-requests/current` | GET | Auth + `nivas_view_own_account` | Current change request | **Not used.** |
| `/broker/account/deactivate` | POST | Auth + `nivas_manage_own_account` + nonce | Deactivate | **Not used.** |
| `/broker/account/reactivate` | POST | Public (per controller) | Reactivate | **Not used.** |
| `/broker/listings` | GET | Auth + `nivas_view_own_account` | Own listings list (page/per_page) | **Not used.** |
| `/broker/listings` | POST | Auth + `nivas_manage_own_account` + nonce | Create listing | **Not used.** |
| `/broker/listings/{id}` | GET | Auth + `nivas_view_own_account` | Own listing detail | **Not used.** |
| `/broker/listings/{id}` | PATCH | Auth + `nivas_manage_own_account` + nonce | Update/resubmit | **Not used.** |
| `/broker/listings/{id}/withdraw` | POST | Auth + `nivas_manage_own_account` + nonce | Withdraw | **Not used.** |
| `/broker/listings/{id}/submit` | POST | Auth + `nivas_manage_own_account` + nonce | Submit/resubmit | **Not used.** |
| `/broker/listings/{id}/renew` | POST | Auth + `nivas_manage_own_account` + nonce | Renew (idempotency key) | **Not used.** |
| `/admin/broker-profile-change-requests*` | GET/POST | Admin caps | Broker profile change review | Not seller dashboard. |
| `/admin/listings*` | GET/POST | Admin caps | Listing review | Not seller dashboard. |

## 4. Missing backend API inventory (for seller/broker dashboard)

| Needed capability | Status | Notes |
|---|---|---|
| Dashboard overview KPIs aggregate (counts/views/leads/conversion) | BACKEND MISSING | No endpoint aggregates listing counts, lead counts, views, conversion, subscription summary. |
| Broker listing performance metrics (views/leads per listing) | BACKEND MISSING | Listing APIs exist but no view/lead metrics fields/endpoints. |
| Buyer leads / contact requests for broker | BACKEND MISSING | No lead/inquiry schema/API found in registered REST routes. |
| Lead detail/status transitions (qualified/contact/visit/close) | BACKEND MISSING | No workflow/API. |
| Subscription plan catalog (real) | BACKEND MISSING | No subscription API. |
| Broker current subscription/entitlements | BACKEND MISSING | No subscription API. |
| Featured boost purchase/credits | BACKEND MISSING | No featured purchase API. |
| Payment history/invoices | BACKEND MISSING | No payment/invoice API. Razorpay selected as gateway (not integrated); backend order/signature/webhook/DB persistence still required. |
| Notifications/counts | BACKEND MISSING | No notifications API. |
| Profile save for non-sensitive fields (agency/city display) | PARTIAL/BACKEND GAP | `GET/PATCH /broker/profile` exists but semantics/fields need contract check against dashboard needs; dashboard currently doesn't use it. Sensitive changes use change-request flow. |
| KYC document upload/status workflow | BACKEND MISSING / BLOCKED | No KYC upload/status endpoint; owner decision earlier said no mandatory KYC for initial registration. |
| Public listing read (for buyer side) | BACKEND MISSING (known blocker) | Already documented in Phase 39.5. |

## 5. Database mapping (high-level)

| Feature | Likely DB source (existing) | Gap |
|---|---|---|
| Broker profile / verification status / account status | `nivas_broker_profile` (+ WP user) | Dashboard profile panel not wired; field-level contract needs confirmation. |
| Password change/reset | WP auth/users + broker profile eligibility | Implemented. |
| Own listings | `nivas_listing`, `nivas_listing_revision` | API exists; dashboard not wired. |
| Listing moderation/publication status | `nivas_listing` moderation/publication fields | Available via listing DTO. |
| Leads/contact requests | None found | New schema/API needed. |
| Listing views/analytics | None found | New schema/event capture needed. |
| Subscriptions/plans/entitlements | None found | New schema/API needed. |
| Payments/invoices | None found | New schema/API needed (Razorpay selected as gateway; not integrated). |
| KYC docs/status | No dedicated KYC table found | Requires owner decisions + schema/API. |

## 6. Security and ownership findings

**Good (existing):**
- `RequireAuth` gate for broker dashboard routes.
- `DashboardShell` uses real auth state and real logout.
- Password change uses nonce + authenticated endpoint; clears local session on success.
- Broker listing APIs are owner-scoped (`find_by_id_for_broker`, ownership checks) and require auth/capability; mutations require nonce.
- Broker account/profile routes require auth and appropriate capabilities; sensitive changes use change-request flow.
- Login eligibility enforced server-side (email verified + verified + active).

**Risks/gaps to preserve in future integration:**
- Dashboard currently shows fake leads/contact requests; real lead integration must never expose buyer contact details without approved authorization rules.
- Any future KPI endpoint must be broker-scoped (current user only) and exclude cross-broker aggregates.
- SellerLayout nav includes `/seller/properties/new` route (outside dashboard tabs) — not a tab regression, but route/page is still mock and must be wired carefully with ownership/nonce.
- Profile & KYC panel currently stores edits locally (no save) — avoids accidental unsafe writes, but is misleading/demo-only.
- Admin/billing pages are also mock; do not connect them to broker-only endpoints without proper role/cap checks.
- No public private-broker-data leak found in seller dashboard itself (data is local mock), but real integration must keep DTO allowlists strict.

## 7. Complete integration matrix

| Feature | Frontend Page | Current Data Source | Existing API | Database Source | Status | Required Work |
|---|---|---|---|---|---|---|
| Auth/session shell (sidebar email, logout) | `DashboardShell.tsx` | `AuthProvider` + API | `/broker/me`, `/broker/auth/nonce`, `/broker/auth/logout` | WP session + broker profile | DYNAMIC | Minor: remove "frontend foundation" footer when appropriate. |
| Dashboard tab counts (properties/leads) | `SellerBrokerTabs.tsx` | `SELLER_MODULES` static | None | listings/leads tables (leads missing) | MOCK | Replace with real counts from broker listings summary + leads summary APIs. |
| Overview KPIs | `SellerBrokerOverview.tsx` | `SELLER_KPIS` static | None | listings/leads/subscriptions/analytics (most missing) | MOCK | Define KPI contract; add broker dashboard summary endpoint or compose existing APIs. |
| Top listing performance | `SellerBrokerOverview.tsx` | `TOP_LISTINGS` static | `/broker/listings` (partial) | `nivas_listing` exists; views/leads missing | PARTIAL/BACKEND MISSING | Wire listings list; add metrics fields/endpoints for views/leads or mark metrics blocked. |
| Latest qualified leads | `SellerBrokerOverview.tsx` | `LATEST_LEADS` static | None | No lead schema | BACKEND MISSING | Design+implement lead schema/API; then integrate. |
| My properties table | `SellerBrokerPanels.tsx` PropertiesPanel | `SELLER_PROPERTIES` static | `/broker/listings` GET exists | `nivas_listing` | BACKEND READY / FRONTEND MOCK | Wire GET /broker/listings, map statuses, pagination/loading/empty/error; replace demo modal with real edit flow (authorized separately). |
| Listing edit action | PropertiesPanel modal | local state only | PATCH `/broker/listings/{id}` exists | `nivas_listing` / revisions | BACKEND READY / FRONTEND MOCK | Implement real edit UX with nonce, validation, revision rules; respect approved/published revision flow. |
| Withdraw/submit/renew actions | not exposed in dashboard tab | none | withdraw/submit/renew endpoints exist | `nivas_listing` | BACKEND READY / FRONTEND MISSING | Add owner-authorized UI actions with proper status rules and confirmations. |
| Buyer leads table | LeadsPanel | `SELLER_LEADS` static | None | No lead schema | BACKEND MISSING | Full lead domain needed (schema/API/privacy rules). |
| Lead actions (confirm visit/unlock contact) | LeadsPanel | `NoOpButton` | None | No lead schema | BLOCKED | Requires business rules for contact unlock/visit workflow/privacy/consent. |
| Subscription & featured plans panel | PlansPanel | `SELLER_PLANS` static | None | No subscription schema | BLOCKED | Requires owner-approved pricing/plans/entitlements/payment rules. |
| Payment history panel | PaymentsPanel | `SELLER_PAYMENTS` static | None | No payment schema | BLOCKED | Razorpay selected as payment gateway (not integrated). Still requires backend payment/invoice model, Razorpay order/signature/webhook implementation, and pending owner decisions (pricing/capture/refunds/taxes/activation rules). |
| Profile display (agency/city/verification) | VerificationPanel | `SELLER_PROFILE` static + local state | `/broker/me`, `/broker/profile` GET/PATCH exist | `nivas_broker_profile` | PARTIAL | Load real profile from `/broker/me`/`/broker/profile`; decide editable fields; wire safe save flow. |
| Change password | VerificationPanel | form state | `/broker/password/change` | WP auth | DYNAMIC | Already integrated; keep session invalidation behavior. |
| KYC/verification status | VerificationPanel | hardcoded "Demo agency verification" | no KYC endpoint; verification_status exists in profile | broker profile fields | BLOCKED/PARTIAL | Show real verification/account status from profile; KYC upload/workflow needs owner decision. |
| Add property page (`/seller/properties/new`) | `AddPropertyListingPage.tsx` | mock/local | `POST /broker/listings` exists | `nivas_listing` | BACKEND READY / FRONTEND MOCK | Map form to actual listing contract (property_type allowlist, no unsupported fields), nonce/auth, errors. |
| Seller billing pages (separate routes) | ListingPlans/Subscription/Featured/Payments pages | static/demo | None | none | BLOCKED | Needs business rules + backend. |
| Admin profile change review UI | `AdminOperationsDashboardPage.tsx` | mock/demo | admin broker-profile-change-requests endpoints exist | broker change requests | BACKEND READY / FRONTEND MOCK | Separate admin integration phase. |
| Admin listing review UI | `AdminOperationsDashboardPage.tsx` | mock/demo | admin listings endpoints exist | listings/revisions | BACKEND READY / FRONTEND MOCK | Separate admin integration phase. |

## 7.1 Payment Gateway Decision — Razorpay

**Decision (owner-approved):** Razorpay is the selected payment gateway for Nivas Marketplace. This supersedes prior audit wording that treated the payment provider as undecided.

**Status:** SELECTED, NOT YET INTEGRATED. No Razorpay API credentials configured. No Razorpay orders/payments created. No payment/webhook endpoint implemented (no verified payment/webhook source found in current plugin REST routes). Existing Payment History dashboard remains mock/static until implementation. Actual integration requires a separately authorized implementation phase.

### Intended architecture direction (planned, not implemented)

```text
React Frontend
    |
    v
WordPress REST API
    |
    v
Razorpay Order Creation
    |
    v
Razorpay Checkout
    |
    v
Backend Payment Signature Verification
    |
    v
Razorpay Webhook Verification
    |
    v
Marketplace Database
    |
    v
Dynamic Payment History / Subscription Status
```

### Required constraints (for future authorized implementation)
1. Razorpay is the selected payment gateway.
2. WordPress backend will create Razorpay orders.
3. React frontend will initiate Razorpay Checkout using the backend-created order.
4. Backend will verify payment signatures.
5. Backend will process and verify Razorpay webhooks.
6. Payment status must be determined and persisted by the backend.
7. Payment history must use actual marketplace database records.
8. Payment processing must be idempotent.
9. Razorpay Key Secret must never be exposed to frontend code.
10. Webhook secrets must remain server-side.

### Pending owner decisions (NOT approved/finalized)
- Subscription pricing.
- Featured listing pricing.
- Subscription duration.
- Payment capture policy.
- Refund and cancellation policy.
- Taxes or GST treatment.
- Payment retry policy.
- Subscription activation and expiry rules.
- Lead quota or paid lead access rules.
- Commission rules.
- Payment settlement or payout rules.

## 8. Recommended implementation sequence

1. **Phase 39.7.2 (low-risk, backend-ready):** Wire "My properties" tab to `GET /broker/listings` (read-only list + status mapping + loading/empty/error/pagination). No new backend.
2. **Phase 39.7.3:** Wire profile display in Profile & KYC to real `/broker/me` (and/or `/broker/profile`) read-only fields; show real verification/account/email status. Keep password change as-is.
3. **Phase 39.7.4:** Wire Add Property page to `POST /broker/listings` (contract-mapped, nonce/auth), plus post-create navigation/refresh.
4. **Phase 39.7.5:** Wire listing actions already supported (edit pending, withdraw, resubmit, renew) with careful state-machine UX.
5. **Phase 39.7.6:** Overview KPIs derived only from existing real listing data (counts by status) — no fake leads/views/payments.
6. **Blocked until owner decisions/backend:** leads/contact requests, analytics/views, subscriptions/plans, payments/invoices, KYC uploads, public listing APIs.

## 9. Dependencies and blockers

### Dependencies
- Stable auth/nonce bootstrap (already implemented).
- Broker listing DTO/status contract (exists).
- Profile DTO contract (exists but UI mapping needs care).

### Blockers (owner decision / backend missing)
- **Leads domain:** no schema/API; privacy rules for buyer contact access undefined.
- **Analytics/views:** no event capture/storage/API.
- **Subscriptions/featured/payments:** Razorpay selected as payment gateway (not integrated). Still missing: pricing/business rules (pending owner decisions), schema/API, Razorpay order/signature/webhook implementation, and server-side payment status persistence.
- **KYC:** owner previously ruled no mandatory KYC for initial registration; upload/review workflow undefined.
- **Public listings:** missing public read API (Phase 39.5 blocked).
- **Add property field mapping:** current frontend concept may include fields not in listing API (must map to supported contract only).
- **Profile edit:** sensitive fields require change-request workflow; non-sensitive editable fields need explicit contract decision.

## 10. Acceptance criteria for every dashboard feature

1. **Auth shell/logout:** shows authenticated broker identity from API; logout clears session and redirects; no mock user.
2. **Tab counts:** counts come from real broker-scoped APIs; loading/error states; no hardcoded numbers.
3. **Overview KPIs:** each KPI sourced from defined real endpoint/aggregate; unavailable metrics hidden or marked "not available" (no fake numbers).
4. **Top listing performance:** lists real broker-owned listings; views/leads shown only when backend provides them; empty state when none.
5. **Latest leads:** real broker-scoped leads only; no fabricated buyers; privacy-safe fields only.
6. **My properties:** real `GET /broker/listings` data, correct status badges, pagination, empty/loading/error, owner-only.
7. **Listing edit/withdraw/submit/renew:** only valid transitions exposed; nonce+auth required; server errors surfaced; UI refreshes from API.
8. **Leads actions:** only after approved lead workflow; no contact unlock without backend authorization; audit/privacy enforced.
9. **Plans/subscription/featured/payments:** no fake prices/invoices/credits; only real backend-backed data after owner-approved business rules.
10. **Profile & KYC:** real profile fields from API; change-password remains functional; sensitive changes use approved change-request flow; no fake verification badge.
11. **Add property:** submits only supported listing fields; success/failure from API; no mock save.
12. **Security:** all broker data owner-scoped; 401/403 handled; no secrets/tokens/passwords logged; no admin/public endpoint misuse.

## 11. Git status before/after

**Before:** dirty worktree (pre-existing modified/untracked files; see audit start).

**After:** same pre-existing state plus this new untracked report file:
- `backend/docs/phase-39-7-1-dashboard-dynamic-integration-audit.md`

No other files modified.

## 12. Confirmation

READ-ONLY audit only. No frontend/backend/tests/DB/schema/migration/config/secret/deploy/package/git-destructive changes performed. Existing worktree changes preserved.
