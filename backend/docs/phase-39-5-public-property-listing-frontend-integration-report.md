# Phase 39.5 — Public Property Listing Frontend Integration Report (BLOCKED)

## 1. Initial git status

Recorded before Phase 39.5 edits (`git status --short | Select-Object -First 30`):

```text
 M backend/wordpress/wp-content/plugins/nivas-marketplace/includes/Config/Capabilities.php
 M backend/wordpress/wp-content/plugins/nivas-marketplace/includes/Database/DedicatedWpdb.php
 M backend/wordpress/wp-content/plugins/nivas-marketplace/includes/Database/Migrations.php
 M backend/wordpress/wp-content/plugins/nivas-marketplace/includes/Database/Repository.php
 M backend/wordpress/wp-content/plugins/nivas-marketplace/includes/Installer.php
 M backend/wordpress/wp-content/plugins/nivas-marketplace/includes/REST/AbstractController.php
 M backend/wordpress/wp-content/plugins/nivas-marketplace/includes/REST/RestRegistrar.php
 M package-lock.json
 M package.json
 M src/app/router.tsx
 M src/components/domain/DashboardShell.tsx
 M src/components/seller-dashboard/SellerBrokerOverview.tsx
 M src/components/seller-dashboard/SellerBrokerPanels.tsx
 M src/data/sellerBrokerDashboard.ts
 M src/main.tsx
 M src/pages/EmailVerificationPage.tsx
 M src/pages/ForgotPasswordPage.tsx
 M src/pages/LoginPage.tsx
 M src/pages/RegisterPage.tsx
 M src/pages/ResetPasswordPage.tsx
 M tsconfig.app.json
 M vite.config.ts
?? backend/docs/
?? backend/wordpress/wp-content/plugins/nivas-marketplace/includes/Database/Migration_0_1_0.php
?? backend/wordpress/wp-content/plugins/nivas-marketplace/includes/Database/Migration_0_2_0.php
?? backend/wordpress/wp-content/plugins/nivas-marketplace/includes/Database/Migration_0_3_0.php
?? backend/wordpress/wp-content/plugins/nivas-marketplace/includes/Database/Migration_0_4_0.php
?? backend/wordpress/wp-content/plugins/nivas-marketplace/includes/Database/Migration_0_5_0.php
?? backend/wordpress/wp-content/plugins/nivas-marketplace/includes/Database/SchemaInspector.php
?? backend/wordpress/wp-content/plugins/nivas-marketplace/includes/REST/AdminBrokerReviewController.php
```

Worktree was already dirty/uncommitted. No files were reset, cleaned, stashed, checked out, committed, or pushed.

## 2. Backend public API readiness audit

Scope audited (read-only, actual source):
- `backend/wordpress/wp-content/plugins/nivas-marketplace/includes/REST/RestRegistrar.php`
- `backend/wordpress/wp-content/plugins/nivas-marketplace/includes/REST/*.php` (controller inventory + route grep)
- Existing controller route registrations for broker/admin listing endpoints

Findings:
- `RestRegistrar::register_routes()` registers only: `HealthController`, `BrokerAuthController`, `BrokerAccountController`, `BrokerListingController`, `AdminBrokerReviewController`, `AdminListingReviewController`.
- REST directory contains no public listing controller (`PublicListingController` absent). Controllers present: Abstract, AdminBrokerReview, AdminListingReview, BrokerAccount, BrokerAuth, BrokerListing, Health, RestRegistrar.
- Route grep shows no public `/listings` routes. Only authenticated/admin routes exist:
  - `/broker/listings` (GET/POST), `/broker/listings/{id}` (GET/PATCH), withdraw/submit/renew (POST) — broker-authenticated.
  - `/admin/listings` (GET), `/admin/listings/{id}` (GET), approve/reject (POST) — admin-authenticated.
- No public DTO serializer for listings was found in REST controllers.
- No public permission callback for property listing/detail was found.

## 3. Actual endpoint availability

| Required endpoint | Status | Evidence |
|---|---|---|
| `GET /wp-json/nivas/v1/listings` | **MISSING** | No route registration in any REST controller; not registered in `RestRegistrar`. |
| `GET /wp-json/nivas/v1/listings/{id}` | **MISSING** | No route registration in any REST controller; not registered in `RestRegistrar`. |

Critical readiness gate: **FAILED** (both required public endpoints missing).

## 4. API contract verification

Could not verify a public listing contract because no public listing endpoints exist in backend source.

What was verified instead:
- Admin listing endpoints exist but are admin-only (`AdminListingReviewController`) and therefore unsafe/forbidden for public frontend use.
- Broker listing endpoints exist but are broker-authenticated and owner-scoped (`BrokerListingController`) and therefore unsafe/forbidden for public frontend use.
- No public response DTO/allowlist for city/area/approximate location/public-safe fields exists for public listing read APIs.

Contract gaps (must be defined/implemented in backend before frontend integration):
- Public list endpoint path/method/permission (`GET /listings`, public).
- Public detail endpoint path/method/permission (`GET /listings/{id}`, public).
- Supported query params (only if implemented): `page`, `per_page`, `search`, `city`, `area_locality`, `property_type`, `sorting` (exact names/defaults/validation).
- Pagination metadata shape (total/pages/per_page/current page) and item envelope.
- Public status rules (only published/approved/non-withdrawn/non-expired as applicable).
- Public DTO allowlist (no exact address, no exact lat/lng, no broker phone/contact, no private broker profile, no internal moderation notes/private revision data/internal-only IDs not approved for public display).
- Not-found/expired/withdrawn behavior and error codes.

## 5. Frontend files changed

None. Phase 39.5 implementation was **stopped at the readiness gate**. No frontend source files were modified.

## 6. Property listing integration

**NOT IMPLEMENTED (BLOCKED).**

Current frontend state (audited):
- `src/pages/PropertySearchResultsPage.tsx` renders mock-driven results via `usePropertySearchResults`.
- `src/hooks/usePropertySearchResults.ts` filters/sorts client-side from `SEARCH_RESULT_PROPERTIES` mock data.
- `src/data/propertySearchResults.ts` contains mock listings/constants (`TOTAL_VERIFIED_LISTINGS = 42`, mock properties/images).
- `src/components/propertySearchResults/*` and `PropertyCard` are UI-only/mock-data oriented.

## 7. Search/filter integration

**NOT IMPLEMENTED (BLOCKED).**

Current frontend state (audited):
- Search/filter UI exists (`ResultsSearchBar`, `SearchFilterPanel`, `MobileFilterDrawer`) but operates on local mock state.
- Filters currently include property type/price/BHK/area/amenities/sort/mode in local hook; backend-supported public query params are unverified because public API is missing.
- No real API query param binding was added.

## 8. Property details integration

**NOT IMPLEMENTED (BLOCKED).**

Current frontend state (audited):
- `src/pages/PropertyDetailPage.tsx` uses local `getPropertyDetail` / `SEARCH_RESULT_PROPERTIES` mock data and `useParams`.
- `src/data/propertyDetail.ts` (mock detail source) is used; no real `GET /listings/{id}` integration exists.
- Mobile detail page also exists (`src/pages/MobilePropertyDetailPage.tsx`) and would require contract-aligned integration after backend readiness.

## 9. Pagination implementation

**NOT IMPLEMENTED (BLOCKED).**

Current frontend state:
- `Pagination` component exists and `PropertySearchResultsPage` uses local `SEARCH_RESULTS_LAST_PAGE` constant; no backend pagination metadata consumed.

## 10. Privacy/security review

- No public listing API integration was performed, so no restricted data was exposed by Phase 39.5 changes.
- Confirmed unsafe alternatives were NOT used: no admin endpoints, no broker-auth endpoints, no mock API replacement, no backend changes, no DB changes.
- Existing mock UI contains demo-only location/contact-like presentation in places; real integration must bind only public DTO-approved fields when backend exists.
- Backend privacy allowlist for public listing DTO remains unverified/missing because public endpoint is missing.

## 11. Vitest results

Not run (no frontend code changes made; phase stopped at readiness gate).

## 12. Build result

Not run (no frontend code changes made).

## 13. Lint result

Not run (no frontend code changes made).

## 14. Known limitations / blockers

- **Blocking:** Public `GET /listings` endpoint missing.
- **Blocking:** Public `GET /listings/{id}` endpoint missing.
- **Blocking:** No public listing DTO/allowlist contract verified.
- **Blocking:** No verified pagination/filter/sort/status/error contract for public endpoints.
- Frontend public listing/detail pages currently use mock/local data.

## 15. Required backend implementation (for owner-authorized next backend phase)

Implement (backend-only, separately authorized) before Phase 39.5 frontend integration:
1. Public listing read controller (e.g. `PublicListingController`) with public permission callbacks.
2. Register routes in `RestRegistrar`: `GET /listings`, `GET /listings/{id}`.
3. Public-safe DTO serializer with explicit allowlist (city/area/approved public fields/approximate map only if approved); exclude exact address/coords, broker phone/contact, private broker profile, moderation notes, private revision/internal-only fields.
4. Query validation/whitelisting for supported filters/sort/pagination; reject/ignore unsupported params safely per contract.
5. Public visibility rules (approved/published/active only; explicit handling for not-found/withdrawn/expired).
6. Pagination metadata contract.
7. Tests for DTO privacy, filters, pagination, status exposure, not-found/withdrawn/expired.

## 16. Frontend files that would need integration (after backend readiness)

- `src/api/types.ts` (public listing list/detail DTO + query param types)
- `src/api/client.ts` (reuse existing GET; no auth/nonce for public reads)
- `src/pages/PropertySearchResultsPage.tsx`
- `src/hooks/usePropertySearchResults.ts` (replace mock/local filtering with API-backed state/params)
- `src/data/propertySearchResults.ts` (remove mock from active flow or adapt types)
- `src/components/propertySearchResults/*` (bind to real fields/pagination/loading/empty/error)
- `src/pages/PropertyDetailPage.tsx`
- `src/pages/MobilePropertyDetailPage.tsx`
- `src/data/propertyDetail.ts` / detail components (public DTO only)
- `src/components/property/*` as needed for field availability/privacy-safe rendering
- Tests under `src/pages`/component tests for listing/search/detail/privacy/regressions

## 17. Owner decisions required

1. Approve a backend phase to implement public listing read endpoints + public DTO allowlist (separately authorized; backend scope).
2. Confirm exact public contract: endpoint names/params (`search/city/area_locality/property_type/sorting/page/per_page`) and pagination response shape.
3. Confirm public status exposure rules (published only? include expired? withdrawn returns 404 vs 410-like error code?).
4. Confirm which listing fields are public-approved (including whether approximate map is included and how).
5. Confirm identifier exposed publicly (numeric ID vs public slug/UUID) — must not expose unapproved internal identifiers.
6. After backend phase passes, authorize Phase 39.5 frontend integration.

## 18. Final git status

```text
 M backend/wordpress/wp-content/plugins/nivas-marketplace/includes/Config/Capabilities.php
 M backend/wordpress/wp-content/plugins/nivas-marketplace/includes/Database/DedicatedWpdb.php
 M backend/wordpress/wp-content/plugins/nivas-marketplace/includes/Database/Migrations.php
 M backend/wordpress/wp-content/plugins/nivas-marketplace/includes/Database/Repository.php
 M backend/wordpress/wp-content/plugins/nivas-marketplace/includes/Installer.php
 M backend/wordpress/wp-content/plugins/nivas-marketplace/includes/REST/AbstractController.php
 M backend/wordpress/wp-content/plugins/nivas-marketplace/includes/REST/RestRegistrar.php
 M package-lock.json
 M package.json
 M src/app/router.tsx
 M src/components/domain/DashboardShell.tsx
 M src/components/seller-dashboard/SellerBrokerOverview.tsx
 M src/components/seller-dashboard/SellerBrokerPanels.tsx
 M src/data/sellerBrokerDashboard.ts
 M src/main.tsx
 M src/pages/EmailVerificationPage.tsx
 M src/pages/ForgotPasswordPage.tsx
 M src/pages/LoginPage.tsx
 M src/pages/RegisterPage.tsx
 M src/pages/ResetPasswordPage.tsx
 M tsconfig.app.json
 M vite.config.ts
?? backend/docs/
?? backend/wordpress/wp-content/plugins/nivas-marketplace/includes/Database/Migration_0_1_0.php
?? backend/wordpress/wp-content/plugins/nivas-marketplace/includes/Database/Migration_0_2_0.php
?? backend/wordpress/wp-content/plugins/nivas-marketplace/includes/Database/Migration_0_3_0.php
?? backend/wordpress/wp-content/plugins/nivas-marketplace/includes/Database/Migration_0_4_0.php
?? backend/wordpress/wp-content/plugins/nivas-marketplace/includes/Database/Migration_0_5_0.php
?? backend/wordpress/wp-content/plugins/nivas-marketplace/includes/Database/SchemaInspector.php
?? backend/wordpress/wp-content/plugins/nivas-marketplace/includes/REST/AdminBrokerReviewController.php
```

Only addition from Phase 39.5 is this report under `backend/docs/` (untracked docs directory already existed). No source code changes.

## 19. Confirmation no backend/database/configuration changes

Confirmed: **no PHP backend source, WordPress plugin backend, database, schema, migration, wp-config.php, WordPress core, or WordPress option changes** were made in Phase 39.5. No packages installed. No deploy/commit/push/reset/clean/stash/checkout.

## 20. Exact PASS / FAIL / BLOCKED counts

| Check | PASS | FAIL | BLOCKED |
|---|---:|---:|---:|
| Pre-implementation safety audit (git status + frontend/backend inspection) | 6 | 0 | 0 |
| Public endpoint availability (`GET /listings`) | 0 | 1 | 0 |
| Public endpoint availability (`GET /listings/{id}`) | 0 | 1 | 0 |
| Public contract verification (DTO/pagination/filter/status/privacy) | 0 | 0 | 5 |
| Frontend listing integration | 0 | 0 | 1 |
| Search/filter integration | 0 | 0 | 1 |
| Property detail integration | 0 | 0 | 1 |
| Pagination integration | 0 | 0 | 1 |
| Privacy/security implementation tests | 0 | 0 | 1 |
| Vitest/build/lint execution (no code changes; gate blocked) | 0 | 0 | 3 |
| **Total** | **6** | **2** | **13** |

**Phase 39.5 status: BLOCKED (backend public listing API readiness gate failed). No frontend integration implemented.** 
