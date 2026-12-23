# Phase 39.1 — Existing Frontend Audit & API Integration Architecture (READ-ONLY)

**Status:** READ-ONLY audit completed. No source code/config/DB/WordPress modified. No packages installed. No mutating API calls made. No deployment.

## 1. Audit scope and method

- Audited local workspace: `C:\Users\ASUS\Desktop\nivas` (git repo, dirty/untracked worktree preserved).
- Frontend inspected (read-only): `package.json`, `vite.config.ts`, `src/main.tsx`, `src/app/router.tsx`, pages, layouts, key components, data models, hooks, styles/config presence.
- Backend inspected (read-only): actual registered REST controllers under `backend/wordpress/wp-content/plugins/nivas-marketplace/includes/REST/` and key service contracts (`BrokerRegistrationService`, `BrokerAccountService` signatures/validation paths; listing controller behavior).
- Docs inspected (read-only): phase 27/36/37.4/38.6.1/38.7A/38.7C.0/38.7C.5.4/38.7C.5.5/38.7C.5.7 reports (used as context; implementation verified against actual controller code where relevant).
- No live mutating endpoints invoked. No safe GET API inspection was required because route registration is directly visible in source.

## 2. Frontend project structure

### Stack / tooling
- **Framework:** React 19 + TypeScript + Vite 6 (`package.json`).
- **Routing:** `react-router-dom` v7 (`createBrowserRouter`).
- **Styling:** Tailwind CSS v4 (`@tailwindcss/vite`, `src/index.css`) + project CSS/theme tokens.
- **State/data:** local component state (`useState`), static mock data modules in `src/data/*`, one custom hook (`usePropertySearchResults`). No Redux/Zustand/React Query/TanStack Query.
- **API layer:** none found (no `src/api`, no `src/services` API client, no `fetch`/`axios` usage in inspected app code).
- **Auth layer:** none found (no auth context/provider, no session storage, no token/nonce handling).
- **Env config:** no `.env` / `.env.example`; `vite.config.ts` has no proxy and no API base config.
- **Scripts:** `dev` = `vite`, `build` = `tsc -b && vite build`, `lint` = `oxlint`, `preview` = `vite preview`.

### App entry / providers
- `src/main.tsx`: mounts app with `ThemeProvider` + `RouterProvider`.
- `src/app/providers/ThemeProvider.tsx` + `themeContext.ts`: theme context only.

### Directory map (actual)
- `src/app/` router + theme provider.
- `src/layouts/` `PublicLayout`, `AuthLayout`, `BuyerLayout`, `SellerLayout`, `AdminLayout`, `MobileLayout`.
- `src/pages/` 25 page components (see route inventory).
- `src/components/` domain/UI + feature components (homepage, property search/detail, seller dashboard, admin operations/lead management, add-property listing steps, etc.).
- `src/data/` mock data/models (homepage, property search/detail, seller dashboard, admin operations, leads, payments, commissions, etc.).
- `src/hooks/` `usePropertySearchResults`.
- `src/lib/cx.ts` utility.
- `src/assets/` SVG.

## 3. Existing routes and pages (UI preservation inventory)

Source of truth: `src/app/router.tsx`.

| Route | Layout | Page | Type | Notes |
|---|---|---|---|---|
| `/` | PublicLayout | `HomePage` | Public | Mock featured/recent/categories/locations; contact modal local state. |
| `/properties` | PublicLayout | `PropertySearchResultsPage` | Public | Mock search/filter/sort/pagination via local hook/data. |
| `/properties/:propertyId` | PublicLayout | `PropertyDetailPage` | Public | Mock detail by local data lookup. |
| `/account-type` | AuthLayout | `AccountTypeSelectionPage` | Auth/onboarding | Local selection only; "Continue" navigates to `/register`. |
| `/register` | AuthLayout | `RegisterPage` | Auth | Demo-only form; Buyer/Seller/Broker roles + RERA shown; no API call. |
| `/login` | AuthLayout | `LoginPage` | Auth | Demo-only form; no API call. |
| `/forgot-password` | AuthLayout | `ForgotPasswordPage` | Auth | Demo-only. |
| `/reset-password` | AuthLayout | `ResetPasswordPage` | Auth | Demo-only; no token/login/email params handled. |
| `/verify-email` | AuthLayout | `EmailVerificationPage` | Auth | Demo-only 6-digit code UI; no token/API. |
| `/buyer/dashboard` | BuyerLayout | `BuyerDashboardPage` | Buyer (UI) | Mock dashboard tabs. |
| `/seller/dashboard` | SellerLayout | `SellerBrokerDashboardPage` | Seller/Broker (UI) | Tabs: Overview/My properties/Buyer leads/Plans & featured/Payment history/Profile & KYC. **No “Add property” tab** (matches existing decision). |
| `/seller/properties/new` | SellerLayout | `AddPropertyListingPage` | Seller/Broker (UI) | Multi-step add-property form exists as route; local draft/validation only; demo submit. |
| `/admin` | AdminLayout | `AdminOperationsDashboardPage` | Admin (UI) | Mock operations tabs/panels. |
| `/admin/leads` | AdminLayout | `AdminLeadManagementPage` | Admin (UI) | Existing admin lead page. |
| `/admin/revenue` | AdminLayout | `RevenueAnalyticsPage` | Admin (UI) | Existing page. |
| `/admin/commissions` | AdminLayout | `CommissionManagementPage` | Admin (UI) | Existing page. |
| `/admin/subscriptions` | AdminLayout | `BrokerSubscriptionPage` | Admin (UI) | Existing page. |
| `/admin/plans` | AdminLayout | `ListingPlansPage` | Admin (UI) | Existing page. |
| `/admin/payments` | AdminLayout | `PaymentHistoryPage` | Admin (UI) | Existing page. |
| `/admin/featured` | AdminLayout | `FeaturedListingPurchasePage` | Admin (UI) | Existing page. |
| `/mobile/properties` | MobileLayout | `MobilePropertySearchResultsPage` | Public mobile | Mock mobile search results. |
| `/mobile/properties/:propertyId` | MobileLayout | `MobilePropertyDetailPage` | Public mobile | Mock mobile detail. |
| `/mobile/seller/properties/new` | MobileLayout | `MobileAddPropertyListingPage` | Seller mobile | Add-property mobile route exists. |
| `*` | PublicLayout | `NotFoundPage` | Public | 404. |

### Existing UI preservation notes
- Preserve all listed routes/pages/layouts/components/styles and mock behaviors until an explicitly approved integration phase changes them.
- **Seller Dashboard:** “Add property” is intentionally absent from Seller Dashboard tabs (`SELLER_MODULES` has no add-property tab); do not reintroduce in dashboard tabs. Separate add-property routes already exist (`/seller/properties/new`, `/mobile/seller/properties/new`) and must not be removed/renamed without approval.
- Admin/Broker/Buyer dashboards and public property pages are existing UI surfaces with mock data; integration must adapt data loading to them, not redesign them.

## 4. Current frontend behavior relevant to integration

### Authentication / onboarding (current)
- `LoginPage`: email + password local validation only; submits demo message (`Demo only — no login was performed...`). No session/cookie/nonce handling.
- `RegisterPage`: local validation; captures `fullName`, `email`, `mobile`, conditional `rera` for broker, `password`, `consent`; role selector includes **Buyer / Seller / Owner / Broker / Agent**. Demo-only. No API.
- `AccountTypeSelectionPage`: role selection only; navigates to `/register`.
- `ForgotPasswordPage`: captures email only; demo-only.
- `ResetPasswordPage`: captures new password + confirmation only; demo-only; no reset token/login identifier handling.
- `EmailVerificationPage`: 6-digit OTP UI (demo prefilled) and “Resend” demo action; no token/link handling.

### Listing / search UI (current)
- Search pages use local mock datasets and `usePropertySearchResults`.
- Property detail pages resolve by local mock `propertyId`.
- Add Property form is rich local draft (basic/details/location/photos/description/review), includes fields not present in backend contract (RERA, bathrooms/floor/age/amenities/features/country/landmark/photos/confirmation/for-rent/sale mode). Submission is demo/local only.
- Seller dashboard “My properties / leads / plans / payments / verification” are mock panels.

### Global concerns
- No centralized error normalization/toast system; pages use inline status/error text.
- No loading-state pattern for server calls (all local).
- No route guards/protected routes.
- No storage usage for auth/session observed.

## 5. Backend endpoint map (verified against actual controllers)

**Registered by `RestRegistrar`:** Health, BrokerAuth, BrokerAccount, BrokerListing, AdminBrokerReview, AdminListingReview only.  
**Not registered:** public listing endpoints (`/listings`, `/listings/{id}`) — no controller/route found.

### A. Broker registration / email verification

| Endpoint (actual) | Method | Auth | Nonce | Request (actual) | Success response | Main errors (actual) | Frontend mapping |
|---|---|---|---|---|---|---|---|
| `/broker/register` | POST | Public | No | JSON: `email`, `phone`, `password`, `password_confirmation`, `agency_name`, `office_address`, `accepted_terms` (true), `terms_version` | `201 nivas_registration_pending_verification` (or pending delivery variant) | 400 invalid input/weak password/terms; 409 email/phone/conflict; 429 rate limited | `RegisterPage` (but UI fields/roles do not match). |
| `/broker/email/verify` | POST | Public | No | JSON: `token` (raw token format validated) | `200 nivas_email_verified` | 400 invalid/expired token; 429 | `EmailVerificationPage` (UI currently OTP digits, not token). |
| `/broker/email/verification/resend` | POST | Public | No | JSON: `email` | `200 nivas_verification_resend_accepted` (generic) | 429 possible; generic success to avoid enumeration | `EmailVerificationPage` resend / possible forgot-verification flow. |

### B. Authentication

| Endpoint | Method | Auth | Nonce | Request | Success response | Main errors | Frontend mapping |
|---|---|---|---|---|---|---|---|
| `/broker/auth/login` | POST | Public | No | JSON: `identifier` (or `login`/`email`) + `password` | `200 nivas_login_ok`, data `{rest_nonce, profile}`; sets WP auth cookie | 401 generic `nivas_auth_invalid`; 429 | `LoginPage` (needs identifier semantics + cookie/nonce handling). |
| `/broker/auth/logout` | POST | Logged-in broker (`nivas_manage_own_account`) | **Yes** (`X-WP-Nonce`, action `wp_rest`) | none | `200 nivas_logout_ok` | 401/403 | Seller/Admin session UI (future). |
| `/broker/me` | GET | Logged-in broker (`nivas_manage_own_account`) | No (read permission) | none | `200 nivas_broker_me`, data `{profile}` | 401/403/not eligible | Session bootstrap / protected route guard. |

### C. Password

| Endpoint | Method | Auth | Nonce | Request | Success response | Main errors | Frontend mapping |
|---|---|---|---|---|---|---|---|
| `/broker/password/change` | POST | Eligible broker | **Yes** | JSON: `current_password`, `new_password`, `new_password_confirmation` | `200 nivas_password_changed` (sessions invalidated; re-login required) | 400 invalid current/password; 401/403; 429 | Seller profile/security UI (not present). |
| `/broker/password/reset/request` | POST | Public | No | JSON: `email` | `200 nivas_password_reset_requested` generic | generic response; rate-limited internally | `ForgotPasswordPage`. |
| `/broker/password/reset/confirm` | POST | Public | No | JSON: `token`, **exactly one of** `login` or `email`, `new_password`, `new_password_confirmation` | `200 nivas_password_reset_ok` | 400 invalid token/password; 429 | `ResetPasswordPage` (missing token + identifier inputs/handling). |

### D. Broker profile / change requests

| Endpoint | Method | Auth | Nonce | Request | Success response | Notes / mapping |
|---|---|---|---|---|---|---|
| `/broker/profile` | GET | Eligible broker | No | none | `200 nivas_broker_me` style `{profile}` | Seller profile/KYC screen. |
| `/broker/profile` | PATCH | Eligible broker | **Yes** | JSON partial: `phone`,`email`,`agency_name`,`office_address` (creates pending change request) | `200 nivas_profile_change_requested` or existing pending | `SellerBrokerPanels` Profile & KYC (read-only mock now). |
| `/broker/profile/change-requests` | GET | Eligible broker | No | none | `200 nivas_profile_change_requests` list | Profile/KYC history. |
| `/broker/profile/change-requests/current` | GET | Eligible broker | No | none | `200 nivas_profile_change_request_current` | Profile/KYC status. |

### E. Broker account state

| Endpoint | Method | Auth | Nonce | Request | Success response | Notes |
|---|---|---|---|---|---|---|
| `/broker/account/deactivate` | POST | Eligible broker | **Yes** | none | success code from service (`nivas_broker_deactivated`) | Profile/account settings (UI not present). |
| `/broker/account/reactivate` | POST | Eligible broker | **Yes** | none | success code from service (`nivas_broker_reactivated`) | Account settings; login contract is generic for ineligible states. |

### F. Broker listings

| Endpoint | Method | Auth | Nonce | Request | Success response | Notes / mapping |
|---|---|---|---|---|---|---|
| `/broker/listings` | GET | Logged-in broker (read) | No | query filters (service-defined) | list payload | Seller dashboard “My properties”. |
| `/broker/listings` | POST | Eligible broker mutation | **Yes** | JSON listing fields (see contract notes) | `201 nivas_listing_created` | Add Property flow (major field mismatch). |
| `/broker/listings/{id}` | GET | Logged-in broker read | No | path id | listing payload | Property edit/detail owner view. |
| `/broker/listings/{id}` | PATCH | Eligible broker mutation | **Yes** | JSON partial listing fields | `200 nivas_listing_updated` | Edit listing. |
| `/broker/listings/{id}/submit` | POST | Eligible broker mutation | **Yes** | none | `200 nivas_listing_submitted` | Listing submission action. |
| `/broker/listings/{id}/withdraw` | POST | Eligible broker mutation | **Yes** | none | `200 nivas_listing_withdrawn` | Seller property actions. |
| `/broker/listings/{id}/renew` | POST | Eligible broker mutation | **Yes** | none; **requires `Idempotency-Key` header (8-128 chars)** | `200 nivas_listing_renewed` (exact replay supported per 38.7C.5.7) | Seller property actions; must send idempotency key. |

### G. Admin

| Endpoint | Method | Auth | Nonce | Request | Notes / mapping |
|---|---|---|---|---|---|
| `/admin/listings` | GET | `nivas_review_listings` | No | query `status` optional allowlist (`pending_review`,`approved`,`rejected`) | Admin property/approval queue. |
| `/admin/listings/{id}` | GET | `nivas_review_listings` | No | path id | Admin listing detail/review. |
| `/admin/listings/{id}/approve` | POST | `nivas_review_listings` | **Yes** | JSON optional `note` | Admin approval action. |
| `/admin/listings/{id}/reject` | POST | `nivas_review_listings` | **Yes** | JSON `reason` required (or `note` alias) | Admin reject action. |
| `/admin/broker-profile-change-requests` | GET | `nivas_review_broker_profile_changes` | No | query `status` optional (`pending`,`approved`,`rejected`) | Admin broker management/KYC review. |
| `/admin/broker-profile-change-requests/{id}` | GET | `nivas_review_broker_profile_changes` | No | path id | Admin review detail. |
| `/admin/broker-profile-change-requests/{id}/approve` | POST | `nivas_review_broker_profile_changes` | **Yes** | none | Admin approve. |
| `/admin/broker-profile-change-requests/{id}/reject` | POST | `nivas_review_broker_profile_changes` | **Yes** | JSON `rejection_reason` | Admin reject. |
| `/admin/broker-profile-change-requests/{id}/retry-email-sync` | POST | `nivas_review_broker_profile_changes` | **Yes** | none | Admin operational action. |

### H. Public listings (requested by prompt)

| Requested endpoint | Actual status | Evidence |
|---|---|---|
| `GET /listings` | **NOT IMPLEMENTED / NOT REGISTERED** | No `PublicListingController`; no `/listings` route in REST controllers; `RestRegistrar` registers only 6 controllers. |
| `GET /listings/{id}` | **NOT IMPLEMENTED / NOT REGISTERED** | Same as above. |

This is a blocking contract gap for Phase 39.5 public listing integration.

## 6. Authentication architecture (actual backend behavior)

- **Model:** WordPress cookie authentication + WP REST nonce (`wp_rest`) for mutating broker/admin actions.
- **Login:** `POST /broker/auth/login` authenticates WP user, validates broker eligibility/profile + capability `nivas_manage_own_account`, sets WP auth cookie (`wp_set_auth_cookie`), returns `rest_nonce` and broker `profile`.
- **Session restore:** no dedicated restore endpoint besides `GET /broker/me` (cookie-authenticated). Frontend should call `/broker/me` on app/bootstrap when broker session is expected.
- **Logout:** `POST /broker/auth/logout` requires logged-in broker + valid nonce; server calls `wp_logout()`.
- **Nonce:** mutation controllers verify nonce via `Nonce::verify_rest_request` (header `X-WP-Nonce`, action `wp_rest`); login also returns nonce. Reads generally do not require nonce but do require auth/capability.
- **Eligibility gates:** broker mutation/read protections enforce logged-in + capability and (in service layer) eligible broker profile state; login denies ineligible states generically (no enumeration).
- **Rate limiting / anti-enumeration:** present on register/login/verify/reset flows (generic messages in several cases).
- **Password reset:** request is generic (no account existence leak); confirm accepts reset `token` + exactly one identifier (`login` or `email`) + new password/confirmation.
- **No JWT/custom token auth** in inspected backend.

### Local dev implications
- Frontend dev server is Vite (`localhost:5173` default) and WP backend is `http://localhost/nivas` (different origin) — cookie/nonce cross-origin setup will be required (credentials + CORS/allowed origin + cookie SameSite/secure domain behavior) or use same-origin proxy.
- Vite currently has no proxy. No env vars for API base/credentials mode.

## 7. Proposed API client architecture (design only, not implemented)

- Create a small typed client (e.g. `src/api/client.ts`) using `fetch` (no new deps) with:
  - `baseURL` from `import.meta.env.VITE_NIVAS_API_BASE_URL` (default local `http://localhost/nivas/wp-json/nivas/v1`).
  - `credentials: 'include'` for cookie auth.
  - JSON request/response helpers, timeout/abort (`AbortController`) support.
  - Central error normalizer mapping WP/Nivas error body `{code,message,data?}` and HTTP status to UI-safe errors.
  - Nonce manager (memory) seeded by login response `rest_nonce`; refresh path via re-auth/bootstrap strategy (or endpoint if later added).
  - Request wrapper that injects `X-WP-Nonce` for mutating methods.
  - Idempotency-Key header injection for renew endpoint (UUID/random opaque key per user action; retry same key only for same intended action).
- Typed endpoint modules: `authApi`, `brokerProfileApi`, `brokerListingsApi`, `adminReviewApi`, `publicListingsApi` (blocked until backend exists).
- Do not log secrets/tokens/raw passwords/reset tokens.

## 8. Frontend-to-backend data mapping (high level)

### Direct / near-direct
- Login identifier/password -> `/broker/auth/login` (but UI currently labels email only).
- Forgot-password email -> `/broker/password/reset/request`.
- Broker profile display fields (`email`, `phone`, `agency_name`, `office_address`, verification/account status) -> `/broker/me` or `/broker/profile`.
- Admin listing moderation actions (approve/reject reason) -> admin listing endpoints.
- Admin broker change-request review actions -> admin broker review endpoints.

### Requires transformation / UI adaptation
- **Register UI vs backend:** UI has `fullName`, role buyer/seller/broker, optional RERA; backend broker register requires `agency_name`, `office_address`, `accepted_terms`, `terms_version`, `password_confirmation`, and only broker registration. Buyer/seller registration is not supported by inspected backend.
- **Email verification UI:** 6-digit OTP inputs; backend expects `token` string. Needs token-link/param flow or UI change decision.
- **Reset password UI:** no token/login/email inputs; backend confirm requires token + one identifier.
- **Add property UI vs backend:** UI includes many fields not in current listing contract (RERA, carpet area, floor, age, amenities, features, country, landmark, exact address, photos, description/features/rent-sale mode). Backend listing contract must be confirmed from `ListingService`/DTO before mapping; do not invent fields.
- **Seller dashboard mock models:** `SellerListingRow`, leads, plans, payments, KYC cards are mock-only; only listing/profile subsets map to existing backend.

### Must remain hidden (privacy)
- Never expose exact property address publicly.
- Never expose broker phone numbers publicly.
- Public listing responses (when implemented) must be limited to safe fields (city/area/locality/approx map cell etc., per backend rules).
- Admin-only moderation/internal fields must not appear in public/broker views.

## 9. Environment / CORS / deployment audit

- Frontend dev command: `npm run dev` (Vite). Build: `npm run build`. Preview: `npm run preview`.
- Vite config: default React+Tailwind plugins only; no server proxy, no base path config, no env prefix customization.
- Current local backend URL (known): `http://localhost/nivas/`; REST base `http://localhost/nivas/wp-json/nivas/v1/`.
- CORS/cookie requirements for cross-origin dev: backend must allow frontend origin with credentials; frontend must send `credentials:'include'`; nonce header for mutations; cookie SameSite/Secure/domain constraints must be validated locally.
- No Netlify config inspected/changed; production API URL strategy not configured (`VITE_*` missing).

## 10. Proposed implementation roadmap (do not implement now)

### Phase 39.2 — API Client and Authentication Integration
- Files likely: `src/api/*` (new), `src/app/providers/*` (new auth provider), `src/main.tsx`, `src/app/router.tsx` (route guards), login/logout/session bootstrap touchpoints, possibly `vite.config.ts` for dev proxy.
- Endpoints: `/broker/auth/login`, `/broker/auth/logout`, `/broker/me`.
- Reuse: existing `LoginPage`/layouts/button/card patterns.
- Risks: CORS/cookie/nonce mismatch, session expiry handling, accidental secret logging.
- Tests: login success/failure, session restore, logout, 401/403 guard behavior.

### Phase 39.3 — Broker Registration and Email Verification
- Files likely: `RegisterPage.tsx`, `EmailVerificationPage.tsx`, `ForgotPasswordPage.tsx`, `ResetPasswordPage.tsx`, `AccountTypeSelectionPage.tsx` (copy/flow decisions).
- Endpoints: register/verify/resend/reset request/confirm.
- Dependencies: contract decisions for role mismatch + token-vs-OTP + reset identifier/token capture.
- Risks: account enumeration, PII exposure, broken UX due contract mismatch.
- Tests: field validation mapping, generic error handling, reset/verify token flows.

### Phase 39.4 — Broker Dashboard and Profile Integration
- Files likely: `SellerBrokerDashboardPage.tsx`, `SellerBrokerPanels.tsx`, `SellerBrokerOverview.tsx`, `data/sellerBrokerDashboard.ts` (replace mock), new API hooks/services.
- Endpoints: `/broker/me`, `/broker/profile`, change-requests, deactivate/reactivate.
- Risks: exposing sensitive profile fields, stale cache after profile change request.

### Phase 39.5 — Property Listing Integration
- Files likely: `AddPropertyListingPage.tsx`, add-property model/steps, seller properties panel, property search/detail pages.
- Endpoints: broker listing CRUD/submit/withdraw/renew; public listing endpoints **only if backend implemented**.
- Blockers: public listing endpoints missing; add-property field contract mismatch; image upload/storage contract not defined in inspected frontend/backend.
- Tests: idempotent renew, validation errors, ownership/eligibility errors.

### Phase 39.6 — Admin Dashboard Integration
- Files likely: admin operations/lead components/data, admin review panels.
- Endpoints: admin listings list/get/approve/reject; admin broker change-request endpoints.
- Risks: capability/nonce failures, leaking admin-only data into non-admin UI.

### Phase 39.7 — Frontend End-to-End Acceptance
- Local MAMP WP + Vite; real REST calls; synthetic test data only; cleanup.
- Verify auth, registration/verification, profile, listing lifecycle, admin moderation, no public private-data leaks.

## 11. Discrepancies / blockers

1. **Public listing endpoints missing (blocking for public integration):** requested `GET /listings` and `GET /listings/{id}` are not registered/implemented in backend REST.
2. **Register UI/contract mismatch:** UI supports Buyer/Seller/Broker and asks full name/RERA; backend register is broker-only and requires agency_name, office_address, accepted_terms, terms_version, password_confirmation.
3. **Login field mismatch:** UI labels "Email address"; backend accepts `identifier` (or login/email) + password.
4. **Email verification flow mismatch:** UI is 6-digit OTP; backend verify expects raw `token`.
5. **Reset confirm flow mismatch:** UI collects only new/confirm password; backend requires `token` and exactly one of `login` or `email`.
6. **Add-property contract mismatch:** UI captures many fields (RERA, floor/age/amenities/features/photos/exact address/for-rent-sale) not mapped to verified backend listing contract; backend listing field contract must be confirmed before integration.
7. **No frontend API/auth/env infrastructure:** no API client, no auth context/guard, no env/base URL/proxy config.
8. **Cross-origin auth risk:** Vite dev origin differs from WP origin; cookie + nonce + CORS/proxy needs explicit setup.
9. **Admin routes in frontend are not protected:** `/admin/*` renders without auth/capability checks.

## 12. PASS / FAIL / BLOCKED counts

| Check | Result |
|---|---|
| Frontend structure/routes/pages/components/data/layouts inspected (read-only) | PASS |
| Backend REST controllers/routes inspected (read-only) | PASS |
| Broker auth/account/profile/listing/admin review endpoint mapping documented from actual code | PASS |
| Public listing endpoint verification (`/listings`, `/listings/{id}`) | BLOCKED / MISSING (not implemented) |
| Auth architecture documented (cookie + WP REST nonce) | PASS |
| UI preservation inventory documented (incl. Add property not in Seller Dashboard tabs) | PASS |
| No source code/config/DB/WordPress modified | PASS |
| No packages installed / no lockfile changes | PASS |
| No mutating endpoints invoked | PASS |
| No Git destructive operations | PASS |

**Totals:** 8 PASS, 0 FAIL, 1 BLOCKED.

## 13. Files likely to change in future implementation phases (no changes made now)

**Frontend (future):** `src/main.tsx`, `src/app/router.tsx`, `src/vite-env`/env typings (if added), `src/api/*` (new), `src/app/providers/*` auth provider (new), `src/pages/LoginPage.tsx`, `src/pages/RegisterPage.tsx`, `src/pages/ForgotPasswordPage.tsx`, `src/pages/ResetPasswordPage.tsx`, `src/pages/EmailVerificationPage.tsx`, `src/pages/SellerBrokerDashboardPage.tsx`, `src/components/seller-dashboard/*`, `src/pages/AddPropertyListingPage.tsx`, `src/components/add-property-listing/*`, `src/pages/PropertySearchResultsPage.tsx`, `src/pages/PropertyDetailPage.tsx`, `src/data/*` (mock-to-API transition), `vite.config.ts` (proxy only if approved).

**Backend (future, only if contract gaps approved):** public listing controller/registration + service/DTO for public list/detail; possible CORS/nonce bootstrap support; only with explicit approval.

## 14. Confirmation

- Confirmed: **no React source files were modified** for this audit.
- Confirmed: **no CSS/design files were modified**.
- Confirmed: **no package.json / lockfiles / env files were modified**; no packages installed.
- Confirmed: **no backend code, DB, WordPress options, wp-config, or WP core were modified**.
- Confirmed: **no Hostinger access, no deployment, no mutating endpoint calls, no git destructive operations**.

**Phase 39.1 audit only. No Phase 39.2 implementation started.**
")