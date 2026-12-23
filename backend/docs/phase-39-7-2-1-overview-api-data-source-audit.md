# Phase 39.7.2.1 — Seller & Broker Overview API and Data-Source Audit

**Scope:** READ-ONLY audit. No source/tests/DB/config changes made.

## 1. Complete Overview UI inventory

### Page/component chain
- `src/pages/SellerBrokerDashboardPage.tsx` — mounts dashboard; local tab state (`overview` default).
- `src/components/seller-dashboard/SellerBrokerTabs.tsx` — tab buttons from `SELLER_MODULES` (static counts/labels).
- `src/components/seller-dashboard/SellerBrokerOverview.tsx` — Overview panel rendered when `active === 'overview'`.
- `src/components/seller-dashboard/SellerBrokerPanels.tsx` — other tabs; not Overview but shares same mock data source.
- `src/data/sellerBrokerDashboard.ts` — all Overview mock values.
- `src/components/seller-dashboard/sellerDashboardShared.tsx` — `StatusBadge`, `SELLER_CARD`, `SELLER_TABLE_HEAD`.
- Auth: `src/app/providers/auth/AuthProvider.tsx`, `src/app/providers/auth/AuthContext.ts`, `src/api/client.ts`, `src/api/types.ts` (real session/nonce bootstrap).

### Overview metrics (cards)
| UI element | Displayed value (current) | Source | Classification |
|---|---|---|---|
| Active listings | `8` | `SELLER_KPIS[0].value` | MOCK/static |
| Active listings note | `3 promoted as Featured` | `SELLER_KPIS[0].note` | MOCK/static |
| Active listings badge | `Live` / tone success | `SELLER_KPIS[0].badge/tone` | MOCK/static |
| Pending & rejected | `2 Pending · 1 Rejected` | `SELLER_KPIS[1].value` | MOCK/static |
| Pending/rejected note | `1 listing needs verification doc re-upload` | `SELLER_KPIS[1].note` | MOCK/static |
| Pending/rejected badge | `Action needed` | `SELLER_KPIS[1].badge` | MOCK/static |
| Subscription status | `Pro Agency Plan` | `SELLER_KPIS[2].value` | MOCK/static |
| Subscription note | `Renews 28 Dec 2026 · ₹9,999/mo` | `SELLER_KPIS[2].note` | MOCK/static |
| Subscription badge | `Active` | `SELLER_KPIS[2].badge` | MOCK/static |
| Total inquiries (30d) | `46` | `SELLER_KPIS[3].value` | MOCK/static |
| Inquiry growth | `+18% vs previous month` | `SELLER_KPIS[3].note` | MOCK/static |
| Qualified buyer leads | `19` | `SELLER_KPIS[4].value` | MOCK/static |
| Scheduled visits note | `6 visit requests scheduled` | `SELLER_KPIS[4].note` | MOCK/static |
| Listing views (30d) | `3,840` | `SELLER_KPIS[5].value` | MOCK/static |
| Inquiry conversion | `1.2% inquiry conversion` | `SELLER_KPIS[5].note` | MOCK/static |

### Top listing performance table
| UI element | Displayed value (current) | Source | Classification |
|---|---|---|---|
| Property title | e.g. `Demo 3 BHK Residence` | `TOP_LISTINGS[].title` | MOCK/static |
| Property location/detail | e.g. `Demo District A · Featured` | `TOP_LISTINGS[].detail` | MOCK/static (combines location + featured label) |
| Featured status | implied by detail text (`Featured`/`Standard`) | `TOP_LISTINGS[].detail` | MOCK/static |
| Views | `1,420` / `312` / `—` | `TOP_LISTINGS[].views` | MOCK/static |
| Leads | `14` / `0` / `—` | `TOP_LISTINGS[].leads` | MOCK/static |
| Approval status | `Approved`/`Pending`/`Rejected` | `TOP_LISTINGS[].status` | MOCK/static |
| Status tone | success/warning/error | `TOP_LISTINGS[].tone` | MOCK/static (derived in data) |
| "Manage all" action | switches to properties tab | local `onJump('properties')` | UI-only |

### Latest qualified leads
| UI element | Displayed value (current) | Source | Classification |
|---|---|---|---|
| Buyer name | `Demo Buyer 01/02` | `LATEST_LEADS[].name` | MOCK/static |
| Lead qualification/status | `Qualified` / `Contact Request` | `LATEST_LEADS[].status` | MOCK/static |
| Related property | inside detail string | `LATEST_LEADS[].detail` | MOCK/static |
| Visit date/time | `Visit Sat 11 AM` inside detail | `LATEST_LEADS[].detail` | MOCK/static |
| Contact info | not displayed | n/a | not shown (good) |
| "View all" action | switches to leads tab | local `onJump('leads')` | UI-only |

### Other Overview-adjacent static counts
- `SELLER_MODULES` hardcodes `My properties` count `11`, `Buyer leads` count `19` (tab badges).

## 2. Existing API inventory (verified)

| Endpoint | Method | Auth/permission | Actual source | Ownership | Notes |
|---|---|---|---|---|---|
| `/broker/me` | GET | logged in + `nivas_view_own_account` | `BrokerAccountController::me()` -> `BrokerAccountService::me()` | current user (`get_current_user_id()`) | Returns broker profile DTO. |
| `/broker/profile` | GET | logged in + `nivas_view_own_account` | `BrokerAccountController::profile()` -> `BrokerAccountService::get_profile()` | current user | Same as /broker/me in service (`get_profile()` returns `me()`). |
| `/broker/profile` | PATCH | logged in + `nivas_manage_own_account` + nonce | `BrokerAccountController::patch_profile()` | current user | Currently rejects all fields (`nivas_no_supported_fields`); no direct non-sensitive profile edit implemented. |
| `/broker/listings` | GET | logged in + `nivas_view_own_account` | `BrokerListingController::list_own()` -> `ListingService::list_own_listings()` | current broker user id | Supports `page`, `per_page` only (max 50). Rejects unknown params. Returns `data.listings[]`, `page`, `per_page` (no total count). |
| `/broker/listings/{id}` | GET | logged in + `nivas_view_own_account` | `BrokerListingController::get_own()` -> `ListingService::get_own_listing()` | owner check by broker_user_id | Returns listing + pending revision when present. |
| `/broker/auth/nonce` | GET | logged in + `nivas_view_own_account` | `BrokerAuthController::nonce()` | current user | Nonce bootstrap. |
| `/broker/auth/login/logout` etc. | POST | per endpoint | existing | n/a | Auth flows. |

### DTOs (verified)
- **Broker profile DTO** (`BrokerAccountService::public_profile()`): `broker_user_id,email,phone,agency_name,office_address,verification_status,account_status,email_verified_at,created_at,updated_at` (no subscription/plan/KYC docs).
- **Own listing DTO** (`ListingService::own_listing_dto()`): `id,broker_user_id,title,description,property_type,city,area_locality,approx_map_cell,price_minor_units,currency_code,details_json,moderation_status,publication_status,published_at,expires_at,renewal_count,last_renewed_at,created_at,updated_at,moderation_rejection_reason`.
- No views/leads/featured/subscription/inquiry fields in listing or profile DTOs.

## 3. Existing backend-ready functionality

| Item | Readiness | Evidence |
|---|---|---|
| `GET /broker/me` | READY | Registered in `BrokerAccountController`; owner-scoped; returns profile DTO. |
| `GET /broker/profile` | READY (same as /me) | Registered in `BrokerAccountController`; same service path. |
| `GET /broker/listings` | READY | Registered in `BrokerListingController`; owner-scoped; paginated (`page`,`per_page`, max 50). No total count/status aggregates. |
| `GET /broker/listings/{id}` | READY | Registered; owner-scoped; includes pending revision. |

**Not ready/missing for Overview:** no dashboard summary endpoint, no listing status-count aggregate endpoint, no leads endpoint, no subscription endpoint, no analytics/views endpoint.

## 4. Data-source mapping (required table)

| Overview Element | Current Frontend Source | Existing Backend API | Database Source | Ownership/Security | Status | Required Work |
|---|---|---|---|---|---|---|
| Active listings count | `SELLER_KPIS` static | Partial: `/broker/listings` (list only) | `nivas_listing` (`moderation_status`,`publication_status`,`expires_at`) | Owner-scoped by `broker_user_id` | PARTIAL | Add aggregate/count query or compute from paginated totals (needs total/aggregate API; current list has no total). Define "active" rule. |
| Pending listings count | static | Partial: `/broker/listings` | `nivas_listing.moderation_status='pending'` | owner-scoped | PARTIAL | Add status-count aggregate. |
| Rejected listings count | static | Partial: `/broker/listings` | `nivas_listing.moderation_status='rejected'` | owner-scoped | PARTIAL | Add status-count aggregate. |
| Featured/promoted count | static note "3 promoted as Featured" | None | No featured flag/schema found | n/a | MISSING DATA / BLOCKED | Define featured model (field/table) and business rules; then API. |
| Subscription status/plan/renewal/price | static | None | No subscription schema | n/a | MISSING DATA / BLOCKED | Owner-approved plan/pricing/renewal rules + schema + API (Razorpay selected, not integrated). |
| Total inquiries (30d) | static | None | No inquiry/lead table | n/a | MISSING DATA | Lead/inquiry schema + capture + broker-scoped API. |
| MoM inquiry growth | static | None | No inquiry data | n/a | MISSING DATA / BLOCKED | Define calculation window/rule; requires inquiry history. |
| Qualified buyer leads count | static | None | No lead table | n/a | MISSING DATA / BLOCKED | Define "qualified" rule + lead schema/API. |
| Scheduled site visits count | static | None | No visit table | n/a | MISSING DATA / BLOCKED | Define visit workflow/schema/API. |
| Listing views (30d) | static | None | No view/analytics table | n/a | MISSING DATA | Event capture/storage + aggregate API. |
| Inquiry conversion rate | static | None | No views/inquiries analytics | n/a | MISSING DATA / BLOCKED | Define conversion formula and required data. |
| Top listing title/location/status | `TOP_LISTINGS` static | READY/PARTIAL: `/broker/listings` | `nivas_listing` title/city/area/moderation_status/publication_status | owner-scoped | PARTIAL | Wire to listings API; map status safely. |
| Top listing featured flag | static detail text | None | No featured field | n/a | MISSING DATA / BLOCKED | Needs featured model. |
| Top listing views/leads | static | None | No analytics/lead linkage | n/a | MISSING DATA | Needs analytics/leads. |
| Latest qualified leads (name/status/property/visit) | `LATEST_LEADS` static | None | No lead/contact/visit schema | n/a | MISSING DATA / BLOCKED | Needs lead domain, privacy rules, broker ownership. |
| Lead contact info | not shown | None | none | must remain protected | N/A (good) | If ever added, require explicit authorization + backend allowlist. |
| Tab counts (properties/leads) | `SELLER_MODULES` static | Partial for properties | listings count possible; leads missing | owner-scoped | PARTIAL / MISSING DATA | Properties count from listing aggregate; leads blocked. |

## 5. Ownership/security findings

- `/broker/me` and `/broker/listings` enforce authentication + `nivas_view_own_account` and use current user ID (`get_current_user_id()`); listing queries filter by `broker_user_id`.
- Listing detail uses `find_by_id_for_broker()` (ownership check). Mutations require `nivas_manage_own_account` + nonce.
- No cross-broker listing access observed in broker listing service/controller.
- No lead/subscription/payment endpoints exist, so no current leakage; future endpoints must be broker-scoped and DTO-allowlisted.
- Overview must not expose buyer phone/email/contact unless explicitly approved and backend-authorized.
- Dashboard currently has no real analytics; do not add client-side fake metrics or third-party trackers exposing private data.
- Password/token/nonce rules remain unchanged.

## 6. Missing API and missing data inventory

### Missing API (backend)
- Broker dashboard overview summary/aggregate endpoint (optional but useful).
- Listing status-count aggregate (or total counts in list response).
- Leads list/summary endpoint.
- Subscription/current plan endpoint.
- Analytics/views summary endpoint.

### Missing data (DB/schema/business capture)
- Featured/promoted listing flag or relation.
- Subscription/plan/entitlement/payment records.
- Inquiry/lead records, qualification status, visit scheduling.
- Listing view events/aggregates.
- Conversion definition and supporting metrics.

## 7. Integration matrix

| Feature group | Status | Can integrate now? | Notes |
|---|---|---|---|
| Broker identity/profile basics | READY | Yes | Use `/broker/me` for real account/profile context (not currently shown in Overview cards). |
| Listing status counts | PARTIAL | Partially | Can compute only by fetching listings pages (inefficient/incomplete) unless aggregate API added. Best: add small aggregate endpoint or extend list response with totals. |
| Top listings (title/location/status) | PARTIAL | Yes (limited) | `/broker/listings` gives real owned listings and statuses; no views/leads/featured metrics. |
| Featured count | BLOCKED/MISSING DATA | No | No schema/rule. |
| Subscription card | BLOCKED/MISSING DATA | No | Razorpay selected but no plan/pricing/renewal rules/schema/API. |
| Inquiries/leads/visits/conversion | MISSING DATA/BLOCKED | No | No data model or definitions. |
| Views analytics | MISSING DATA | No | No capture/storage. |

## 8. Proposed Overview API contract (design only)

### Option A (recommended): single aggregate endpoint
`GET /wp-json/nivas/v1/broker/dashboard/overview` (auth: logged in + `nivas_view_own_account`, read-only)

Proposed response (only fields backed by real data):
```json
{
  "code": "nivas_broker_overview_ok",
  "message": "Overview loaded.",
  "data": {
    "profile": { "agency_name": "...", "verification_status": "...", "account_status": "..." },
    "listings": {
      "total": 0,
      "active_published": 0,
      "pending_review": 0,
      "rejected": 0,
      "draft_unpublished": 0,
      "withdrawn": 0,
      "expired_published": 0
    },
    "top_listings": [
      { "id": 1, "title": "...", "city": "...", "area_locality": "...", "moderation_status": "...", "publication_status": "...", "published_at": "..." }
    ],
    "metrics": {
      "featured_count": null,
      "inquiries_30d": null,
      "inquiry_growth_pct": null,
      "qualified_leads_30d": null,
      "scheduled_visits_30d": null,
      "listing_views_30d": null,
      "inquiry_conversion_pct": null
    },
    "subscription": null
  }
}
```

### Contract rules
- Return `null`/omit unavailable metric groups; never fake numbers.
- `top_listings` sourced from owned `nivas_listing` rows only.
- Counts computed by SQL aggregates filtered by `broker_user_id`.
- No buyer contact info.
- No-store/private response.

### DB queries required (now available)
- Aggregate counts from `nivas_listing` by owner + moderation/publication status (+ optional expiry condition).
- Recent owned listings ordered by `updated_at`/`published_at` (small limit).

### Not available now
- Featured count (no field).
- Subscription (no schema/rules).
- Leads/inquiries/visits/views/conversion (no schema/capture/definitions).

## 9. Business-rule blockers

| Blocker | Why blocked | Owner decision needed |
|---|---|---|
| Featured/promoted listings | No field/schema/definition of "featured" or "promoted" | Define featured model, eligibility, duration, purchase/credit rules. |
| Subscription card | No plan catalog, pricing, renewal, activation/expiry rules in backend | Approve plans/pricing/duration/renewal/entitlements; Razorpay selected but integration not implemented. |
| Inquiries (30d) / growth | No inquiry capture schema or growth formula | Define inquiry event, time window, dedupe, MoM formula. |
| Qualified leads / visits | No lead workflow/status definitions | Define lead states, qualification criteria, visit scheduling rules, contact access/privacy. |
| Views / conversion | No analytics capture or conversion definition | Define view event, uniqueness, conversion numerator/denominator. |

## 10. Recommended implementation sequence

1. **39.7.2.2 (backend, small):** add broker-scoped listing summary aggregate (counts by moderation/publication + total) and optionally top listings; reuse existing listing repository.
2. **39.7.2.3 (frontend):** wire Overview listing metrics/top listings to real API; remove fake numbers for unavailable metrics (show "Not available" / hide cards until data exists).
3. **39.7.2.4:** wire profile/subscription placeholder only when real subscription data exists (blocked now).
4. **Later (blocked):** leads/visits/analytics/subscriptions/featured after owner decisions + schema/API.

## 11. Acceptance criteria

- No mock KPI numbers rendered for metrics without real backend data.
- Listing counts/top listings come from authenticated broker-owned DB records only.
- Unavailable metrics are explicitly unavailable (not zero/fake).
- All new overview endpoints require auth + broker capability and owner scoping.
- No buyer PII/contact leakage.
- Responses are no-store/private.
- TypeScript/build/lint pass; existing tests unaffected.

## 12. Git status before/after

**Before:** dirty pre-existing worktree (tracked modifications + untracked docs/plugin dirs) unchanged.

**After:** same pre-existing state plus this new untracked report file only:
- `backend/docs/phase-39-7-2-1-overview-api-data-source-audit.md`

## 13. Confirmation

READ-ONLY audit only. No PHP/React/TS/tests/DB/schema/migration/config/secret/deploy/package/git-destructive changes. No mock data removed. Existing worktree preserved.
