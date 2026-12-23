# Phase 39.1.1 — Frontend–Backend Contract Reconciliation Design (DESIGN ONLY)

**Status:** READ-ONLY design/reconciliation completed. No source/config/DB/WordPress/runtime behavior modified. No packages installed. No mutating API calls made. No deployment.

## 1. Objective / scope

Reconcile the existing React frontend (preserve UI) with the actual implemented WordPress REST backend contracts, and define implementation-ready integration design for future authorized phases.

Inputs inspected (read-only):
- `backend/docs/phase-39-1-frontend-audit-and-api-integration-architecture.md` (Phase 39.1 audit)
- Phase 36/37.4/38.6.1/38.7A/38.7C.5.7 docs
- Actual frontend routes/pages/forms/data models: `src/app/router.tsx`, `LoginPage.tsx`, `RegisterPage.tsx`, `AccountTypeSelectionPage.tsx`, `ForgotPasswordPage.tsx`, `ResetPasswordPage.tsx`, `EmailVerificationPage.tsx`, `AddPropertyListingPage.tsx`, `components/add-property-listing/model.ts`, `SellerBrokerDashboardPage.tsx`, `data/sellerBrokerDashboard.ts`, property pages/data
- Actual backend REST/controllers/services: `RestRegistrar.php`, `BrokerAuthController.php`, `BrokerAccountController.php`, `BrokerListingController.php`, `AdminListingReviewController.php`, `AdminBrokerReviewController.php`, `BrokerRegistrationService.php`, `BrokerAccountService.php`, `ListingService.php`

## 2. Verified backend contract baseline (actual)

### Registered routes (actual)
- `GET /health` (HealthController)
- `POST /broker/register`
- `POST /broker/email/verify`
- `POST /broker/email/verification/resend`
- `POST /broker/auth/login`
- `POST /broker/auth/logout` (auth + nonce)
- `GET /broker/me` (auth)
- `POST /broker/password/change` (auth + nonce)
- `POST /broker/password/reset/request`
- `POST /broker/password/reset/confirm`
- `GET|PATCH /broker/profile` (GET auth, PATCH auth+nonce)
- `GET /broker/profile/change-requests`
- `GET /broker/profile/change-requests/current`
- `POST /broker/account/deactivate` (auth+nonce)
- `POST /broker/account/reactivate` (auth+nonce)
- `GET|POST /broker/listings` (GET auth, POST auth+nonce)
- `GET|PATCH /broker/listings/{id}` (GET auth, PATCH auth+nonce)
- `POST /broker/listings/{id}/submit` (auth+nonce)
- `POST /broker/listings/{id}/withdraw` (auth+nonce)
- `POST /broker/listings/{id}/renew` (auth+nonce, `Idempotency-Key` header required)
- `GET /admin/listings` (+ query `status` allowlist)
- `GET /admin/listings/{id}`
- `POST /admin/listings/{id}/approve` (admin+nonce)
- `POST /admin/listings/{id}/reject` (admin+nonce, `reason`)
- Admin broker profile change-request routes: list/get/approve/reject/retry-email-sync

### Not implemented
- `GET /listings` (public) — **missing**
- `GET /listings/{id}` (public) — **missing**

### Auth model (actual)
- WordPress cookie auth + WP REST nonce (`X-WP-Nonce`, action `wp_rest`) for mutations.
- Login sets WP auth cookie and returns `{ rest_nonce, profile }` (`nivas_login_ok`).
- Session restore via `GET /broker/me`.
- Logout requires auth+nonce and calls `wp_logout()`.
- No JWT/custom auth.

## 3. Frontend/backend reconciliation matrix

| Frontend page/component | Current frontend fields/behavior | Actual backend endpoint(s) | Backend request contract (actual) | Backend response (actual/high-level) | Auth/nonce | Mismatch | Proposed resolution (no code now) | Likely files (future) | Owner decision |
|---|---|---|---|---|---|---|---|---|---|
| `RegisterPage.tsx` | Role: Buyer/Seller(Broker)/Broker+RERA; fields: fullName,email,mobile,rera,password,consent; demo submit | `POST /broker/register` | `email, phone, password, password_confirmation, agency_name, office_address, accepted_terms(true), terms_version` | 201 pending verification / pending delivery; 400/409/429 | Public, no nonce | Role model mismatch (buyer/seller not supported); field names/required set mismatch; RERA/fullName not in backend contract; no terms_version/confirm password/agency/office fields | Keep UI layout; adapt broker flow to collect required backend fields (map full name/agency as decided); disable or "coming soon" buyer/seller submit paths without inventing endpoints; explicit terms version handling | `src/pages/RegisterPage.tsx`, `AccountTypeSelectionPage.tsx`, future API/types | **Yes** (role scope + field mapping) |
| `EmailVerificationPage.tsx` | 6-digit OTP inputs; resend demo; no token param | `POST /broker/email/verify`, `POST /broker/email/verification/resend` | verify: `token`; resend: `email` | verify 200 `nivas_email_verified`; resend generic 200 | Public | OTP UI incompatible with token-based backend; no email capture for resend; no token URL handling | Support verification link token (`?token=`) + fallback token paste field; keep visual style; require email for resend or carry from registration state; handle invalid/expired/used generically | `src/pages/EmailVerificationPage.tsx`, router/query parsing, API client | **Yes** (UX choice) |
| `LoginPage.tsx` | Email + password; demo only | `POST /broker/auth/login` | `identifier` (or `login`/`email`) + `password` | 200 `nivas_login_ok` `{rest_nonce, profile}` + auth cookie; 401 generic | Public | Label says email but backend accepts identifier; no session/nonce storage; no role routing | Treat field as email/identifier (label copy decision); call login; store nonce in memory; bootstrap `/broker/me`; route by role/capability | `LoginPage.tsx`, auth provider, router guards | Minor copy decision |
| `ForgotPasswordPage.tsx` | Email only; demo | `POST /broker/password/reset/request` | `email` | generic 200 (anti-enumeration) | Public | Mostly compatible; no API/error states | Wire as-is with generic success handling/rate-limit messaging | `ForgotPasswordPage.tsx`, API client | No |
| `ResetPasswordPage.tsx` | New/confirm password only; no token/login/email | `POST /broker/password/reset/confirm` | `token`, exactly one of `login` or `email`, `new_password`, `new_password_confirmation` | 200 reset ok; 400 invalid token/password; 429 | Public | Missing token and identifier; cannot complete real reset | Read `token` + `login`/`email` from URL params (or user input fallback); keep password UI; submit required backend fields | `ResetPasswordPage.tsx`, router/query parsing | **Yes** (URL param contract) |
| `SellerBrokerDashboardPage.tsx` + panels | Mock properties/leads/plans/payments/verification | broker profile/listing endpoints; no leads/plans/payments endpoints | N/A mixed | N/A | Mixed | Most tabs have no backend; listings/profile partially mappable | Integrate only supported tabs incrementally: Profile/KYC + My properties; keep others as existing mock/placeholder until APIs exist | seller dashboard components/data | **Yes** (scope for unsupported tabs) |
| `AddPropertyListingPage.tsx` + model/steps | Rich local draft: title,type,listingFor,askingPrice,reraId,bedrooms,bathrooms,carpetArea,floor,propertyAge,amenities,country,state,city,locality,landmark,exactAddress,photos,description,features,confirmation | `POST /broker/listings`, `PATCH /broker/listings/{id}`, `POST /broker/listings/{id}/submit` | Backend accepts: `title, description, property_type, city, area_locality, approx_map_cell, price_minor_units?, currency_code(INR), details_json?` (+ strict validation) | 201/200 listing payload (`own_listing_dto`) | Auth+nonce | Many UI fields have no backend columns/contract; backend requires `description/property_type/city/area_locality/approx_map_cell`; price is minor units; property type enum mismatch (`Apartment` vs `apartment` etc.); no photo upload API; no rent/sale mode field | Map supported fields only; store extra UI fields inside `details_json` only if explicitly approved; generate/collect `approx_map_cell` via approved UX (not exact lat/lng exposure); block unsupported required backend fields until UI provides them; keep existing visual layout | add-property page/model/steps, API mapper | **Yes** (field mapping + approx map cell UX) |
| Seller property actions (future in My properties) | Mock withdraw/edit | `withdraw`, `submit`, `renew` | renew requires `Idempotency-Key` header | success/error codes incl. 409 in-progress/conflict | Auth+nonce (+idempotency) | No idempotency key handling in frontend | Add per-action idempotency key generation/retry-same-key policy for renew | seller properties panel/API | No |
| `PropertySearchResultsPage.tsx` / `PropertyDetailPage.tsx` | Mock local datasets, filters/sorts | **No public backend routes** (service has validation/DTO only) | Proposed only | Proposed only | Public | Backend public endpoints missing | Design new read-only public endpoints; until then keep mock or explicitly gated integration | future backend public controller + frontend data adapters | **Yes** |
| `AdminOperationsDashboardPage.tsx` / admin pages | Mock admin operations | Admin listing/broker review endpoints exist for subsets | admin endpoints above | service envelopes | Admin auth+nonce | Most admin tabs have no backend (buyers/sellers/deals/payments/subscriptions/analytics etc.) | Integrate only review queues supported by backend; keep others unchanged/mock until APIs exist | admin components/data | **Yes** |
| `EmailVerificationPage.tsx` resend | No email input | `/broker/email/verification/resend` | needs `email` | generic 200 | Public | missing email input/source | Use email from registration context/query or add minimal email field (UI-preserving) | verify page | **Yes** |

## 4. Registration reconciliation (design)

### Actual backend (broker-only)
`POST /broker/register` accepts only:
- `email` (normalized, unique)
- `phone` (normalized, unique)
- `password` + `password_confirmation` (8-128, strength checks)
- `agency_name` (required)
- `office_address` (required)
- `accepted_terms` must be `true`
- `terms_version` required

Behavior: creates WP broker user + broker profile (pending verification), sends verification email/token; generic/conflict-safe errors.

### Frontend current
- `AccountTypeSelectionPage`: Buyer / Seller / Broker.
- `RegisterPage`: role selector Buyer / Seller / Broker, RERA for broker, full name, email, mobile, password, consent checkbox. No confirm password, no agency_name, no office_address, no terms_version.

### Design options (owner decision required)

**Option R1 (recommended, least risky):** Broker-only real registration; keep Buyer/Seller UI visible but disabled/"Coming soon" with clear copy; no backend calls for buyer/seller.
- Impact: preserves UI/layout; avoids fake account creation; aligns with backend.
- Technical: conditional field set by role; block submit for unsupported roles.

**Option R2:** Hide buyer/seller roles now.
- Impact: smaller UX surface but changes visible product promise.

**Option R3:** Keep buyer/seller forms but store no data / fake success.
- **Not recommended** (misleading, unsafe).

### Broker field mapping proposal
- `fullName` -> `agency_name` candidate only if owner confirms semantics; otherwise add/repurpose copy to collect Agency name (UI-preserving label adjustment needs approval).
- `mobile` -> `phone`.
- `password` + new confirm field (or UI decision) -> `password`, `password_confirmation`.
- Add `office_address` (required by backend) — missing in current UI (owner decision on placement/copy).
- Add `accepted_terms` + fixed `terms_version` constant from frontend config (owner-approved legal text/version).
- `rera`: no backend field in register contract; do not send. If retained, keep as UI-only until backend supports.

## 5. Email verification reconciliation (design)

### Actual backend
- `POST /broker/email/verify` body `{token}`. Token format validated; single-use/expiry enforced server-side; generic invalid/expired response.
- `POST /broker/email/verification/resend` body `{email}`. Generic success response (anti-enumeration).

### Frontend current
- 6-digit OTP boxes, no token handling, no email field, demo resend.

### Recommended UX (least disruptive)
**Option V1 (recommended):** Make verification page support link-token first.
- Route accepts `/verify-email?token=...&email=...` (query names to be finalized; read-only now).
- On load: if token present, show "Verifying..." and call verify endpoint once; show success/failure state.
- Keep page layout; replace OTP boxes with a token status/paste-token fallback (or secondary accordion) only if owner approves minimal copy change.
- Resend: use known email (query/state) or show small email input if missing.
- Handle states: verifying, success, invalid/expired/used (generic), resend accepted, rate-limited.

**Option V2:** Keep OTP visual but treat as token entry (confusing; not recommended).

**Option V3:** Backend OTP migration (out of scope; owner decision; major security/product change).

Do not implement OTP/SMS.

## 6. Password reset reconciliation (design)

### Actual backend
- Request: `POST /broker/password/reset/request` `{email}` -> generic 200 always (anti-enumeration/rate-limit safe).
- Confirm: `POST /broker/password/reset/confirm` with `{token, login? or email? (exactly one), new_password, new_password_confirmation}`.
  - Invalid token/login/email mismatch -> generic invalid token error.
  - Password rules enforced.

### Frontend current
- Forgot page: email only (compatible).
- Reset page: new password + confirm only; no token/login/email capture.

### Design
- Forgot page: keep as-is; on submit call request endpoint and show generic success message regardless of account existence.
- Reset page: read `token` and `login` or `email` from URL query params (e.g. link from email). If missing, show safe error requesting a valid reset link; optionally allow token+identifier inputs only with owner approval (more UI change).
- Submit confirm with backend-required fields.
- On success: show "password reset, please log in" and route to `/login`.
- Errors: invalid/expired token, weak password mismatch, rate limit.

## 7. Property form reconciliation (design)

### Actual backend listing contract (ListingService)
Required for create/normalize: `title`, `description`, `property_type`, `city`, `area_locality`, `approx_map_cell`.
Optional: `price_minor_units` (int/string digits), `currency_code` (must be INR), `details_json` (object/JSON string array/object, max 65535 chars).
Property type allowlist (exact, case-sensitive): `apartment`, `independent_house`, `villa`, `plot`, `commercial`.
No `transaction_type` (deferred/empty allowlist).

Own listing DTO returns: id, broker_user_id, title, description, property_type, city, area_locality, approx_map_cell, price_minor_units, currency_code, details_json, moderation/publication fields, published/expires/renewal timestamps, moderation_rejection_reason.

### Frontend add-property model (current)
Has: title, propertyType(label), listingFor(sale/rent), askingPrice, reraId, bedrooms, bathrooms, carpetArea, floor, propertyAge, amenities, country,state,city,locality,landmark, exactAddress (private), photos, description, features, confirmation.

### Mapping

| UI field | Backend field | Status | Notes |
|---|---|---|---|
| title | `title` | Direct (validate length) | OK. |
| description | `description` | Direct | Required by backend. |
| propertyType | `property_type` | Transform | UI labels -> canonical enum (`Apartment`->`apartment`, `Independent Villa`->`independent_house`/`villa` owner mapping decision, `Penthouse` no backend enum, `Commercial Office`->`commercial`, `Residential Plot`->`plot`). |
| city | `city` | Direct | OK. |
| locality | `area_locality` | Direct | Public locality only. |
| askingPrice | `price_minor_units` | Transform | Convert INR rupees to minor units (paise) integer; confirm currency INR. |
| (missing) | `approx_map_cell` | **Missing in UI** | Backend-required. Must be collected/generated without exposing exact coordinates publicly. |
| country/state/landmark/exactAddress | none | No backend equivalent | Keep in UI only if owner approves storing selected subset in `details_json` (private/admin-safe) and never public. exactAddress must never be public. |
| reraId | none | No backend equivalent | Candidate for `details_json` if approved. |
| bedrooms/bathrooms/carpetArea/floor/propertyAge/amenities/features | none | No backend equivalent | Candidate for `details_json` structured object if approved. |
| photos | none | No backend equivalent | No upload/media API; keep UI but disable real upload or mark "coming soon" pending media phase. |
| listingFor (sale/rent) | none | No backend equivalent | Backend has no transaction_type; do not send. Owner decision. |
| confirmation | none | UI-only | OK. |

### Privacy constraints (must preserve)
- Exact address: never public API response; only private/admin/internal if ever stored.
- Broker phone: never public.
- Public location: city + area_locality + approx_map_cell only.
- Approx map cell must not reveal exact address; UI must not show/collect precise lat/lng as public data.

## 8. Public listing API gap (design only; not implemented)

### Existing implemented
- Broker-owned listing CRUD/submit/withdraw/renew endpoints.
- Admin listing review endpoints.
- ListingService already contains `public_listing_dto(...)` and `validate_public_search_input(...)` / sort whitelist / max-per-page logic.

### Missing (required for public frontend)
- `GET /wp-json/nivas/v1/listings` (search/list)
- `GET /wp-json/nivas/v1/listings/{id}` (public detail)

### Proposed contract (owner approval required before implementation)

**GET /listings** (public, read-only)
- Query: `page`, `per_page` (<=50), `sort` (`published_at_desc|published_at_asc|price_asc|price_desc`), `city`, `area_locality`, `property_type`, `min_price`, `max_price`, `q` (limited), `include_expired` (default false; owner decision for public behavior).
- Response: `{code,message,data:{listings:[PublicListingDTO], page, per_page, total?}}` (total optional; requires count query decision).
- Only `moderation_status=approved AND publication_status=published`; exclude expired by default unless explicitly requested and approved.
- DTO allowlist (from service): id,title,description,property_type,city,area_locality,approx_map_cell,price_minor_units,currency_code,details_json,published_at,expires_at,expired,broker_display_name.
- Never include: broker_user_id, broker phone/email, exact address, moderation internals, rejection reason.

**GET /listings/{id}** (public, read-only)
- Returns single PublicListingDTO if approved+published and not withdrawn; expired behavior owner decision (404 vs visible with expired flag).
- 404 for missing/non-public/withdrawn.

### Security/perf
- Strict query allowlist (already in service), rate limiting, no wildcard expensive search without indexes, pagination cap 50.
- Cache: short public cache possible (Cache-Control public/max-age small) only when no private data; owner decision.
- Abuse: rate limit by IP, reject unsupported params.

## 9. Authentication, CORS, cookie design

### Cross-origin reality
- Frontend: `http://localhost:5173`
- Backend/WP REST: `http://localhost/nivas` (different origin)
- Cookie+nonce auth across origins requires careful config.

### Option A — Vite dev proxy (recommended for local dev)
- Proxy `/wp-json` (and optionally `/wp-admin` if ever needed) from Vite to `http://localhost/nivas`.
- Frontend uses same-origin relative API base (`/wp-json/nivas/v1`) in dev.
- Cookies become same-origin; CORS complexity reduced; nonce/header handling unchanged.
- Pros: simplest/safer local setup, no WP CORS code change. Cons: dev-only; must document production origin.

### Option B — Explicit WP CORS
- Add/confirm CORS headers for allowed origin `http://localhost:5173`, `Access-Control-Allow-Credentials: true`, allowed methods/headers (`Content-Type, X-WP-Nonce, Idempotency-Key`), handle OPTIONS preflight.
- Requires `credentials:'include'` on frontend and cookie settings compatible with cross-site requests.
- Risks: cookie SameSite/Secure behavior on HTTP localhost, CSRF surface if misconfigured, accidental broad origin allowlist.
- Not recommended as first local step.

### Production considerations (separate)
- Prefer same-site deployment (frontend behind same domain/path) or tightly controlled CORS allowlist.
- HTTPS required for Secure cookies.
- Keep nonce for mutations; CSRF protections; no wildcard origins with credentials.

## 10. API client design (future, not implemented)

- `VITE_NIVAS_API_BASE_URL` (dev proxy: `/wp-json/nivas/v1`; direct: `http://localhost/nivas/wp-json/nivas/v1`).
- `fetch` wrapper: JSON parse, timeout/AbortController, `credentials:'include'`, optional `X-WP-Nonce`, optional `Idempotency-Key`.
- Normalized error shape: `{status, code, message, details?, raw?}` from WP/Nivas `{code,message,data}`.
- Auth state: memory for `rest_nonce` + `profile`; bootstrap via `/broker/me`; clear on logout/401.
- Endpoint modules: auth, brokerProfile, brokerListings, adminReviews, publicListings (when backend exists).
- Do not store passwords/tokens in localStorage; do not log secrets.

## 11. UI preservation rules

- Preserve existing React UI, Stitch-designed visual layout, routes, components, and styles.
- Preserve Seller Dashboard tabs exactly: **Overview, My properties, Buyer leads, Plans & featured, Payment history, Profile & KYC**.
- Do **not** reintroduce Add Property as a Seller Dashboard tab.
- Preserve separate add-property routes (`/seller/properties/new`, `/mobile/seller/properties/new`).
- Any integration must be additive (data wiring, state handling) without redesign.

## 12. Owner decision register

| # | Decision | Recommended | Alternatives | Business impact | Technical impact | Files affected |
|---|---|---|---|---|---|---|
| D1 | Buyer/seller registration scope | R1: broker real; buyer/seller visible but coming soon/disabled | R2 hide roles; R3 fake (reject) | avoids misleading users; preserves roadmap | minimal UI gating; no backend change | `RegisterPage.tsx`, `AccountTypeSelectionPage.tsx` |
| D2 | Broker registration field mapping | Add/label required agency_name + office_address + password confirmation + terms version; keep visuals | overload fullName as agency_name (ambiguous) | legal/profile data quality | form validation + payload mapping | `RegisterPage.tsx` |
| D3 | RERA field handling | Keep UI field but store only in `details_json` (or hide until backend) with owner approval | send as top-level (backend rejects) | compliance messaging vs data loss | mapper/contract | `RegisterPage.tsx`, profile/listing mapping |
| D4 | Email verification UX | V1 token-link handling + resend email input when missing | OTP backend (major) | affects onboarding completion | query param handling + verify call | `EmailVerificationPage.tsx`, router |
| D5 | Reset confirm UX | Token/login/email via URL params; keep password form | manual token entry fields | user friction | parse params/build payload | `ResetPasswordPage.tsx` |
| D6 | Add-property unsupported fields | Keep UI; map supported core fields; optionally pack extras into `details_json` (approved keys only); photos/rent-sale as coming soon | block publish until backend supports all | feature honesty vs richness | mapper + validation + backend contract clarity | add-property model/steps/page |
| D7 | approx_map_cell UX | Owner-approved map-cell picker/generator (non-precise public) | manual code entry (error-prone) | privacy + usability | new UI control + validation | add-property location step |
| D8 | Public listing API | Implement read-only public endpoints with DTO allowlist | keep mock only | required for real public search/detail | new backend controller/service wiring + tests | backend REST/service + frontend property pages |
| D9 | Public listing expired/filters/pagination | Default hide expired; allowlisted filters/sort; per_page<=50 | expose expired by default | SEO/UX/legal clarity | query validation/index use | backend public controller |
| D10 | Dev auth transport | Vite proxy same-origin | WP CORS | speed/risk | vite config/proxy | `vite.config.ts`, API base env |
| D11 | Unsupported tabs (leads/plans/payments/subscriptions/analytics) | Keep existing mock/read-only until APIs exist | remove/hide tabs | product expectation | no-op or feature flags | seller/admin data/components |
| D12 | Login identifier label | “Email or username” or keep “Email” but send as identifier | keep ambiguous | small UX clarity | copy only | `LoginPage.tsx` |

## 13. Updated implementation roadmap

### Phase 39.2 — API Client and Authentication
- Scope: API client, auth provider, login/logout/session bootstrap, route guards, dev proxy/env strategy.
- Deps: D10, D12.
- Endpoints: `/broker/auth/login`, `/broker/auth/logout`, `/broker/me`.
- Likely files: `src/api/*`, `src/app/providers/*`, `src/main.tsx`, `src/app/router.tsx`, `src/pages/LoginPage.tsx`, `vite.config.ts` (if proxy approved), env typings.
- Acceptance: login works, cookie session restored via `/broker/me`, logout clears state, 401/403 handled safely.
- Owner auth: required before code.

### Phase 39.3 — Broker Registration and Email Verification
- Scope: broker registration + verify/resend/reset request/confirm wiring.
- Deps: D1-D5.
- Endpoints: register, verify, resend, password reset request/confirm.
- Likely files: `RegisterPage.tsx`, `AccountTypeSelectionPage.tsx`, `EmailVerificationPage.tsx`, `ForgotPasswordPage.tsx`, `ResetPasswordPage.tsx`.
- Acceptance: broker can register, verify, resend, reset password; no enumeration leaks.
- Owner auth: required.

### Phase 39.4 — Broker Dashboard and Profile
- Scope: profile/me/change-requests/deactivate/reactivate; My properties read.
- Deps: 39.2, D11.
- Endpoints: `/broker/me`, `/broker/profile*`, account deactivate/reactivate, `/broker/listings` GET.
- Likely files: seller dashboard page/panels/overview/data adapters.
- Acceptance: real profile/listing data rendered; unsupported tabs remain preserved.

### Phase 39.5 — Property Listing Integration
- Scope: create/update/submit/withdraw/renew + field mapping.
- Deps: D6-D7, 39.2.
- Endpoints: broker listing CRUD + submit/withdraw/renew (Idempotency-Key).
- Likely files: add-property page/model/steps, seller property actions/panels, API mappers.
- Acceptance: valid listing lifecycle from UI; renew idempotency safe; no private fields exposed.

### Phase 39.6 — Admin Dashboard
- Scope: admin listing review + broker profile change review queues/actions.
- Deps: 39.2.
- Endpoints: admin listing/broker review endpoints.
- Likely files: admin operations/lead/panels/data.
- Acceptance: admin can list/review/approve/reject with nonce+capability.

### Phase 39.7 — Public Listing API and integration (if approved)
- Scope: new backend public read endpoints + frontend property search/detail wiring.
- Deps: D8-D9, 39.2.
- Endpoints: proposed `GET /listings`, `GET /listings/{id}`.
- Likely files: backend new `PublicListingController.php`, `RestRegistrar.php`, service/repo read methods/DTO tests; frontend property pages/data/hooks.
- Acceptance: public search/detail uses safe DTO; no broker phone/exact address leakage.

### Phase 39.8 — Frontend End-to-End Acceptance
- Scope: local E2E acceptance on MAMP + Vite with synthetic data.
- Deps: prior phases completed.
- Acceptance: end-to-end broker/admin/public flows pass; cleanup evidence.

## 14. Worktree safety

- Git status inspected (dirty/untracked worktree present, including prior frontend/backend changes).
- No reset/clean/stash/checkout/commit/push performed.
- Existing worktree changes preserved.

## 15. PASS / FAIL / BLOCKED counts

| Check | Result |
|---|---|
| Frontend/backend contract reconciliation matrix produced | PASS |
| Registration reconciliation (broker-only actual vs buyer/seller/broker UI) | PASS |
| Email verification token-vs-OTP reconciliation | PASS |
| Password reset reconciliation (missing token/identifier identified) | PASS |
| Add-property to listing contract mapping (incl. required approx_map_cell gap) | PASS |
| Public listing API gap design (`/listings`, `/listings/{id}` missing) | PASS |
| Auth/CORS/cookie design (proxy recommended) | PASS |
| API client design (no implementation) | PASS |
| UI preservation rules documented | PASS |
| Owner decision register documented | PASS |
| No source/config/DB/WordPress/runtime behavior modified | PASS |
| No mutating API calls / no Hostinger / no git destructive actions | PASS |

**Totals:** 12 PASS, 0 FAIL, 0 BLOCKED (design deliverable complete; implementation remains blocked pending owner decisions/authorization).

## 16. Confirmation

- Confirmed: **no React/PHP/CSS/config/env/wp-config/DB/WordPress options/core files modified**.
- Confirmed: **no packages installed**.
- Confirmed: **no mutating endpoints invoked; no users/listings created**.
- Confirmed: **no Hostinger access; no deployment; no git destructive operations**.

**Phase 39.1.1 design only. No Phase 39.2 implementation started.**