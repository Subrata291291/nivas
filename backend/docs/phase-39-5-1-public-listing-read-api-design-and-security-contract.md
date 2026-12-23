# Phase 39.5.1 — Public Listing Read API Design & Security Contract (DESIGN ONLY)

## 1. Existing architecture audit

**Scope (read-only):** `RestRegistrar`, `BrokerListingController`, `AdminListingReviewController`, `ListingService`, `ListingRepository`, `ListingRevisionRepository` (referenced), schema/migrations/fixtures, phase docs listed in task.

### Current state
- **REST registration (`RestRegistrar`)**: registers only `HealthController`, `BrokerAuthController`, `BrokerAccountController`, `BrokerListingController`, `AdminBrokerReviewController`, `AdminListingReviewController`. No public listing controller/routes.
- **Broker listing routes (`BrokerListingController`)**: authenticated owner-scoped `/broker/listings` CRUD-like + withdraw/submit/renew. Read permission requires logged-in + `nivas_view_own_account`. Mutation requires logged-in + `nivas_manage_own_account` + REST nonce. Uses `ListingService` and returns `service_response()` with `Cache-Control: no-store, private` (`AbstractController::no_store()` pattern used by controller).
- **Admin listing routes (`AdminListingReviewController`)**: admin-authenticated review/approve/reject/list/detail. Not public-safe.
- **Service layer (`ListingService`)**: contains reusable business logic and DTO helpers:
  - `own_listing_dto()` (broker-owned full listing view; includes moderation/publication/rejection fields).
  - `public_listing_dto(array $row, ?string $nowUtc = null)` (already exists; returns id/title/description/property_type/city/area_locality/approx_map_cell/price_minor_units/currency_code/details_json/published_at/expires_at/expired/broker_display_name). **No endpoint currently uses it.**
  - `validate_public_search_input()` exists (partial groundwork): supports `page,per_page,sort,city,area_locality,property_type,min_price,max_price,q,include_expired`; validates sort against `SORT_WHITELIST` (`published_at_desc|asc|price_asc|price_desc`); rejects unknown params; default `include_expired=true`; default sort `published_at_desc`; max per page 50.
  - No `list_public_listings()` / `get_public_listing()` service methods exist.
- **Repository (`ListingRepository`)**: owner/admin/transition queries only. No public visibility query. Existing `list_for_admin_review()` builds SQL with controlled status branches; public query would need a new explicit method (no implementation in this phase).
- **Schema (`Migration_0_2_0`, expected schema 0.2.0)**: `nivas_listing` has fields needed for public browse (title/description/property_type/city/area_locality/approx_map_cell/price/currency/details_json/moderation_status/publication_status/published_at/expires_at). No exact address/lat/lng columns exist in listing table (good baseline).
- **Lifecycle (code-confirmed)**: moderation `pending|approved|rejected`; publication `unpublished|published|withdrawn`. Approved initial listing sets `publication_status=published`, `published_at=now`, `expires_at=now+720h`. Withdrawn allowed only from pending/unpublished or approved/published. Rejected stays unpublished. Approved/published edits create pending revision; live listing content not replaced until admin approves revision.

### Reusable components (design)
- Reuse `ListingService` for DTO/validation patterns and eligibility/time helpers.
- Reuse `ListingRepository` for DB access pattern (prepared statements via dedicated wpdb wrapper) but add dedicated public query methods (new methods, not reuse of owner/admin methods).
- Reuse `AbstractController` response/no-store pattern; public endpoints may override caching policy (see cache section).
- Reuse `SafeError`/service error conventions.

## 2. Existing listing schema (relevant)

Source: `Migration_0_2_0`, `tests/fixtures/expected-schema-0.2.0.php`.

`nivas_listing` public-relevant columns:
- `id` BIGINT PK (internal numeric ID)
- `broker_user_id` BIGINT (owner FK; private)
- `title` VARCHAR(190), `description` TEXT
- `property_type` VARCHAR(60) (MVP allowlist enforced in service: `apartment, independent_house, villa, plot, commercial`)
- `city` VARCHAR(100), `area_locality` VARCHAR(150)
- `approx_map_cell` VARCHAR(32) (approximate cell token; not exact coords/address)
- `price_minor_units` BIGINT NULL, `currency_code` CHAR(3) default INR
- `details_json` JSON NULL
- `moderation_status` ENUM pending/approved/rejected
- `moderation_decided_at/by_user_id/rejection_reason` (moderation/private)
- `publication_status` ENUM unpublished/published/withdrawn
- `published_at`, `expires_at` DATETIME(6) NULL
- `renewal_count`, `last_renewed_at` (lifecycle/internal)
- `created_at`, `updated_at`

Indexes: `idx_listing_public (publication_status, moderation_status, expires_at)`, `idx_listing_city_area (city, area_locality)`, `idx_listing_property_type (property_type)`, `idx_listing_published_at (published_at)`, broker index.

No exact address/latitude/longitude columns exist. Broker phone/profile live in broker profile/user tables (not listing row) and must not be joined into public DTO.

## 3. Public eligibility rules

### Already approved / code-confirmed (authoritative)
- Public visibility candidate is only listing with `moderation_status='approved'` AND `publication_status='published'`.
- Pending/rejected/unpublished listings are not public.
- Withdrawn listings are not public (`publication_status='withdrawn'`).
- Pending revisions do not mutate live listing content until admin approval; therefore public reads must use live `nivas_listing` row only, never `nivas_listing_revision` payload.
- Approved/published listing has `published_at` and `expires_at` set on approval (initial approval sets both).

### Proposed (design) — requires owner confirmation
- **Expired listing (`expires_at <= now UTC`)**: treat as not publicly visible in list by default; detail returns not-found/expired-safe response (see contract). Rationale: expired means no longer active public offer; avoids stale leads. (Also aligns with renewal logic treating expired as expired.)
- **Inactive/suspended broker owner**: hide listing from public list/detail unless owner explicitly decides otherwise. Rationale: prevents surfacing listings from accounts not eligible to operate; requires join/check against broker profile status.
- **Missing/invalid expires_at on approved+published row**: treat as not publicly visible (defensive fail-closed).

### Undecided (owner decision required)
- Whether expired approved/published listings remain publicly viewable by direct ID with an "expired" marker, or return 404/not-public.
- Whether listings owned by inactive/deactivated/unverified brokers remain publicly visible until withdrawn/expired.
- Whether `broker_display_name` (agency/display name, non-contact) is allowed in public DTO.

## 4. Public DTO allowlist

Explicit allowlist for public responses (field-by-field). Any field not listed is excluded.

### Proposed public list item DTO (`PublicListingListItem`)
| Field | Source | Notes |
|---|---|---|
| `id` | `nivas_listing.id` | Public identifier (see owner decision: numeric ID exposure). |
| `title` | title | Sanitized/escaped by frontend rendering; backend returns raw stored text as JSON string. |
| `summary` or `description_excerpt` | description | Optional; if included, server-side truncated plain text. (Decision) |
| `property_type` | property_type | Must be in allowlist vocabulary. |
| `city` | city | Public. |
| `area_locality` | area_locality | Public (locality, not exact address). |
| `approx_map_cell` | approx_map_cell | Only if owner confirms this token is safe/coarse-public. |
| `price_minor_units` | price_minor_units | Nullable. |
| `currency_code` | currency_code | Default INR. |
| `published_at` | published_at | Public timestamp. |
| `expires_at` | expires_at | Optional public; can also be omitted. (Decision) |
| `public_status` | derived | Fixed value `published` for eligible rows; do not expose moderation internals. |

### Proposed public detail DTO (`PublicListingDetail`)
All list-item fields plus:
| Field | Source | Notes |
|---|---|---|
| `description` | description | Full description (public). |
| `details_json` | details_json | Only if schema/owner confirms it contains no private fields (address/phone/coords/owner identity). Prefer server-side allowlist/filter of keys. |
| `property_media` | none currently | Not present in schema; omit. |

### Explicitly excluded (must never appear)
- `broker_user_id`, broker phone/email/login, broker profile private fields, verification docs/status internals beyond public-safe display name decision.
- `moderation_status`, `moderation_decided_at`, `moderation_decided_by_user_id`, `moderation_rejection_reason`.
- `publication_status` raw internal enum (except mapped public status if approved), `renewal_count`, `last_renewed_at`, `created_at`, `updated_at` internal metadata (unless explicitly approved).
- `revision_payload`, revision notes/rejection/internal revision rows.
- Any exact address/lat/lng fields (none exist today; must not be added to public DTO).
- Any secrets/tokens/nonces/HMAC/session/password data.

### DTO implementation rule (for future implementation phase)
- Build DTO by explicit assignment only (no `array_merge` of DB row, no `SELECT *` pass-through to response).
- Add automated test that asserts forbidden keys are absent and allowed keys match exact schema.

## 5. GET /listings contract

### Endpoint
- `GET /wp-json/nivas/v1/listings`
- Permission: public (`permission_callback` returns true). No auth, no nonce.
- Method: GET only.

### Query params (allowlist)
| Param | Type | Default | Validation |
|---|---|---|---|
| `page` | int | 1 | integer >=1 |
| `per_page` | int | 20 | integer 1..50 |
| `sort` | string | `published_at_desc` | allowlist: `published_at_desc`, `published_at_asc` (recommend only these initially; price sort undecided due index/semantics) |
| `city` | string | empty | trim, max 100, no control chars; exact/case policy defined (recommend normalized exact match) |
| `area_locality` | string | empty | trim, max 150, no control chars |
| `property_type` | string | empty | must be in `ListingService::PROPERTY_TYPE_ALLOWLIST` |
| `q` | string | empty | trim, max 80, no control chars; safe LIKE/FTS strategy defined below |

Reject unknown params with `400 nivas_invalid_input` (consistent with existing controllers). Reject invalid values with `400`.

### Response (success)
```json
{
  "code": "nivas_listings_ok",
  "message": "Listings loaded.",
  "data": {
    "listings": [ /* PublicListingListItem */ ],
    "page": 1,
    "per_page": 20,
    "total": 123,
    "total_pages": 7
  }
}
```

Notes:
- `total`/`total_pages` require `COUNT(*)` query with same filters; if omitted for performance, must be explicitly decided (not assumed). Recommended: include for UI pagination.
- Empty result returns `200` with empty `listings` array and totals.

### Error responses
- `400 nivas_invalid_input` invalid/unsupported params.
- `500 nivas_internal_error` generic only (no DB details).

## 6. GET /listings/{id} contract

### Endpoint
- `GET /wp-json/nivas/v1/listings/{id}`
- Permission: public. No auth/nonce.
- `id` arg: required, regex `^[1-9]\d*$`.

### Lookup rules
- Query only listings eligible for public visibility (approved+published+not expired+owner eligible per decision).
- Use public DTO only.
- Do not fallback to admin/broker lookup methods.

### Response (success)
```json
{
  "code": "nivas_listing_ok",
  "message": "Listing loaded.",
  "data": {
    "listing": { /* PublicListingDetail */ }
  }
}
```

### Error/visibility behavior
- Unknown ID / not publicly visible: `404 nivas_listing_not_found` (safe generic; no existence leak for withdrawn/pending/rejected/private).
- Invalid ID format: `400 nivas_invalid_input`.
- Expired listing: owner decision. Recommended default `404 nivas_listing_not_found` (same as not public) to avoid stale-detail probing; alternative `410`/custom code only if explicitly approved.
- Withdrawn listing: `404 nivas_listing_not_found` (no state leak).

## 7. Search and filter design

- Apply filters in SQL (WHERE clauses), not PHP in-memory filtering.
- Use prepared statements only; never interpolate raw user values.
- Whitelist sort columns/modes to fixed SQL snippets (no dynamic ORDER BY identifiers from input).
  - Recommended initial: `published_at DESC, id DESC` and `published_at ASC, id ASC`.
  - `price_asc/price_desc` exists in `validate_public_search_input()` whitelist already but no supporting index and NULL-price ordering needs decision; recommend defer until owner approves.
- `q` search: recommend simple safe prefix/contains on indexed or limited columns (`title`, maybe `city`, `area_locality`) using escaped LIKE with `%`/`_` escaping; define minimum length (e.g. 2) to limit abuse; do not use user-supplied SQL.
- `city`/`area_locality`: exact normalized match (case-insensitive collation or normalized compare) to use `idx_listing_city_area`.
- `property_type`: exact match against allowlist and index `idx_listing_property_type`.
- `min_price/max_price`: only if owner approves price filter public contract; numeric-only; ensure min<=max.
- `include_expired`: existing validator defaults true; for public UX/privacy/perf recommend default false for list and false/ignored for public detail. Owner decision needed.

## 8. Pagination design

- `page` default 1, min 1.
- `per_page` default 20, min 1, max 50 (`ListingService::MAX_PER_PAGE` already 50).
- Compute `offset = (page-1)*per_page`.
- Return `page`, `per_page`, `total`, `total_pages` (`ceil(total/per_page)`; 0 when total 0).
- Cap total pages by max page guard? Optional: reject page > 10000 or when offset too large.
- Stable ordering must include secondary key (`id DESC/ASC`) to avoid page drift.

## 9. Privacy/security review

- **No auth required** for public GET only; no nonce required (read-only).
- **Fail-closed DTO**: explicit allowlist; never return DB row.
- **No PII/contact leakage**: no broker phone/email/login/profile/contact; no buyer data.
- **No location leakage**: no exact address/lat/lng columns exist; do not expose future precise fields. `approx_map_cell` is coarse by naming but needs owner confirmation as public-safe.
- **No revision/moderation leakage**: never expose revision rows/payloads/notes/rejection reasons/moderation actor IDs.
- **Error safety**: generic 404/400/500 messages; no SQL errors.
- **SQL injection**: prepared statements + allowlisted sort/filter fields + typed ints.
- **Abuse controls**: max per_page 50, max `q` length 80, param allowlist rejection, optional rate limiting for public endpoints (WP/edge) — decision.
- **Caching**: see section 13.
- **Transport**: same-origin/HTTPS in production (deployment concern); local MAMP HTTP only for local dev.

## 10. Performance/index review

Existing indexes (from schema): 
- `idx_listing_public (publication_status, moderation_status, expires_at)` — supports public eligibility filter.
- `idx_listing_published_at (published_at)` — supports sort.
- `idx_listing_city_area (city, area_locality)` — supports location filters.
- `idx_listing_property_type (property_type)` — supports type filter.

Assessment:
- Base public list query (`WHERE publication_status='published' AND moderation_status='approved' AND (expires_at IS NULL OR expires_at > now) ORDER BY published_at DESC, id DESC LIMIT/OFFSET`) is index-friendly.
- Adding `q` LIKE `%...%` is not index-friendly on MySQL 5.7/InnoDB without FULLTEXT; acceptable only with tight limits and low volume, or defer `q`.
- Price sort/filter has no index; may require filesort. Recommend defer price sort/filter for MVP public API.
- Composite index for `(publication_status, moderation_status, published_at)` may help ORDER BY after eligibility filter; optional, not required now. No index changes in this phase.

MySQL 5.7.24 compatible: no DESC index syntax, no JSON path features beyond existing usage, no window functions required.

## 11. Frontend API contract (for Phase 39.5 after backend implementation)

Frontend should consume:
- `GET /listings?page=&per_page=&sort=&city=&area_locality=&property_type=&q=` (only params backend approves)
- `GET /listings/{id}`

Expected TS shapes (to be implemented later):
```ts
type PublicListingListItem = {
  id: number;
  title: string;
  description?: string; // or excerpt, per decision
  property_type: string;
  city: string;
  area_locality: string;
  approx_map_cell?: string | null;
  price_minor_units: number | null;
  currency_code: string;
  published_at: string | null;
  expires_at?: string | null;
};

type PublicListingsResponse = {
  code: string; message: string;
  data: { listings: PublicListingListItem[]; page: number; per_page: number; total: number; total_pages: number; };
};

type PublicListingDetail = PublicListingListItem & { description: string; details_json?: unknown; };
```

Frontend rules:
- Use existing `api` client GET (no nonce).
- Do not render any field not present in public DTO.
- Handle 400/404/500/network/empty.
- Map/format price client-side; do not assume broker contact.

## 12. Backend test strategy (for future implementation phase)

1. Anonymous GET `/listings` returns 200 with public DTO shape.
2. Approved+published+non-expired listing visible in list/detail.
3. Pending listing hidden (list/detail 404).
4. Rejected listing hidden.
5. Withdrawn listing hidden (detail 404).
6. Expired listing behavior per owner decision (hidden or marked).
7. Listing owned by inactive broker hidden (if rule approved).
8. Pending revision exists but public detail shows live listing content only.
9. Response contains no `exact_address`/address-like private field.
10. Response contains no exact lat/lng.
11. Response contains no broker phone/email/contact.
12. Response contains no moderation/revision/internal fields (`moderation_*`, `broker_user_id`, `renewal_count`, `revision_payload`, rejection reason).
13. Pagination boundaries (`page=1`, max per_page, over-max per_page rejected).
14. Invalid page/per_page/sort/types rejected with 400.
15. Invalid filter values/unknown params rejected.
16. SQL injection payloads in params treated as data/rejected; no SQL error leakage.
17. Missing listing ID route behavior (WP routing) / invalid ID 400.
18. Unknown listing ID 404.
19. Cache headers per policy (public cacheable or no-store as decided).
20. Cache invalidation/purge strategy when listing withdrawn/approved/revised/expired.

DTO allowlist test: assert exact allowed keys (deep for nested objects) and assert forbidden-key set is absent.

## 13. Cache strategy

- Public GET responses may be cacheable, but only for truly public-safe DTO data.
- Recommended: `Cache-Control: public, max-age=60, s-maxage=300` (short TTL) or start with `no-store` for safety until cache invalidation is implemented.
- Must invalidate/expire on: approval, rejection, withdrawal, revision approval (content change), expiry transition, resubmission/status change.
- Since WP/MAMP has no explicit CDN purge mechanism in repo, safest MVP is `no-store` or very short max-age with no surrogate assumptions. Owner decision.
- Vary on query string naturally; do not cache authenticated responses.

## 14. Owner decision register

### Already approved rules (authoritative)
- Public listing browse requires dedicated public read endpoints; do not reuse broker/admin endpoints.
- No exact address/lat/lng/broker contact/private profile/moderation notes/private revision data exposure.
- Frontend/backend local MAMP only for this project phase workflow.
- Listing lifecycle/revision/renewal semantics as implemented in Phase 38.x.

### Proposed rules (design recommendation)
- Public eligibility: `moderation_status='approved' AND publication_status='published' AND expires_at > now UTC`.
- Public detail for non-eligible/expired/withdrawn returns `404 nivas_listing_not_found` (no state leak).
- Default `include_expired` false (or omit param entirely from public contract).
- Initial sort allowlist only `published_at_desc|published_at_asc`.
- Defer `q`, price filters, and price sort until needed/indexed/approved.
- DTO excludes `broker_display_name` initially unless owner approves public display name.
- Start with `Cache-Control: no-store` for MVP safety, then relax.

### Undecided rules (owner decision required)

| # | Question | Choices | Recommended | Impact |
|---|---|---|---|---|
| D1 | Expose numeric listing `id` publicly? | (A) expose numeric id (B) add public slug/UUID | A for MVP (already used internally; low risk) | A simplest; B avoids enumerable IDs but needs schema/contract change |
| D2 | Show expired listings? | (A) hide from list/detail 404 (B) hide from list but detail returns expired marker (C) include in list with expired marker | A | A simplest/safest; B/C needs product/UX rules |
| D3 | Hide listings when broker becomes inactive/deactivated/unverified? | (A) hide (B) keep visible until withdrawn/expired | A | A requires broker-profile join/check; B simpler but may show unavailable broker listings |
| D4 | Include `broker_display_name` in public DTO? | (A) no (B) yes display name only | A initially | B useful for UX but is broker profile data; never include contact |
| D5 | Include `approx_map_cell` in public DTO? | (A) no (B) yes | B if truly coarse/non-reversible | Confirm token cannot reveal exact location |
| D6 | Include `details_json` publicly? | (A) no (B) allowlisted keys only (C) full JSON | B | C risky (may contain private/freeform data); B needs key allowlist |
| D7 | Support `q` search in MVP? | (A) defer (B) implement simple LIKE | A or B with limits | B adds abuse/perf considerations |
| D8 | Support price sort/filter? | (A) defer (B) support | A | B needs NULL ordering decision and possible index |
| D9 | Default/include `include_expired` param? | (A) no param, always hide expired (B) param default false (C) param default true | A | matches public catalog expectation; C leaks stale listings |
| D10 | Pagination totals? | (A) include total/total_pages (B) no totals | A | A needs COUNT query; B complicates UI |
| D11 | Cache policy? | (A) no-store MVP (B) short public cache | A initially | B needs invalidation confidence |

## 15. Backend implementation plan (future, owner-authorized phase only)

1. **Pre-implementation audit**: confirm no conflicting routes, confirm DTO field safety, confirm owner decisions D1-D11.
2. **Repository**: add `list_public(...)` and `find_public_by_id(...)` with explicit SELECT columns (no `SELECT *`), prepared filters, fixed ORDER BY allowlist, pagination/COUNT.
3. **Service**: add `list_public_listings()` / `get_public_listing()`; reuse/adjust `validate_public_search_input()` to match approved contract (remove unsupported params like `include_expired=true` default if disallowed); enforce eligibility and fail-closed DTO mapping.
4. **DTO**: implement strict public list/detail DTO builder (explicit allowlist). Do not reuse admin/own DTOs.
5. **Controller**: new `PublicListingController` (read-only). Routes: `GET /listings`, `GET /listings/{id}`. Public permission callback. No nonce. Param validation.
6. **RestRegistrar**: register `PublicListingController`.
7. **Errors/cache**: safe 400/404/500; cache headers per decision.
8. **Tests**: PHPUnit tests for visibility, DTO allowlist, params validation, SQLi payload handling, unknown IDs, expired/withdrawn/revision cases.
9. **Verification**: run `php tests/run.php` in plugin dir; local endpoint smoke via WP REST.
10. **Docs**: implementation report + contract doc update.

No implementation performed in this phase.

## 16. Git status before and after

### Before (captured at phase start)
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
?? backend/wordpress/wp-content/plugins/nivas-marketplace/includes/REST/AdminListingReviewController.php
?? backend/wordpress/wp-content/plugins/nivas-marketplace/includes/REST/BrokerAccountController.php
?? backend/wordpress/wp-content/plugins/nivas-marketplace/includes/REST/BrokerAuthController.php
?? backend/wordpress/wp-content/plugins/nivas-marketplace/includes/REST/BrokerListingController.php
?? backend/wordpress/wp-content/plugins/nivas-marketplace/includes/Repositories/
?? backend/wordpress/wp-content/plugins/nivas-marketplace/includes/Security/PhoneHashKeys.php
?? backend/wordpress/wp-content/plugins/nivas-marketplace/includes/Security/PhoneHasher.php
?? backend/wordpress/wp-content/plugins/nivas-marketplace/includes/Services/
?? backend/wordpress/wp-content/plugins/nivas-marketplace/includes/Utils/
?? backend/wordpress/wp-content/plugins/nivas-marketplace/tests/
```

### After
Same as before, plus this design report file created:
- `?? backend/docs/phase-39-5-1-public-listing-read-api-design-and-security-contract.md`

No source/config/database files modified.

## 17. Exact PASS / FAIL / BLOCKED counts

| Check | PASS | FAIL | BLOCKED |
|---|---:|---:|---:|
| Read-only architecture/schema audit completed | 8 | 0 | 0 |
| Public endpoint contract designed (list/detail) | 2 | 0 | 0 |
| Public DTO allowlist designed | 1 | 0 | 0 |
| Privacy/security review completed | 1 | 0 | 0 |
| Performance/index review completed | 1 | 0 | 0 |
| Test strategy documented | 1 | 0 | 0 |
| Owner decisions identified (unresolved) | 11 | 0 | 0 |
| Backend implementation | 0 | 0 | 1 |
| Frontend integration (Phase 39.5) | 0 | 0 | 1 |
| Source/config/database changes made | 0 | 0 | 0 |
| **Total** | **25** | **0** | **2** |

## 18. Confirmation no source/config/database changes

Confirmed: **no PHP source, React source, database, schema, migration files, wp-config.php, WordPress core, WordPress options, or environment secrets were modified**. No packages installed. No migrations executed. No mutating APIs called. No users/listing data created/modified. No deploy/Hostinger access. No commit/push/reset/clean/stash/checkout.

**Phase 39.5.1 status: PASS (design-only deliverable complete). Implementation remains BLOCKED pending owner decisions/authorization.**
