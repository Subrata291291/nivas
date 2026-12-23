# Phase 38.1 — Listing Management API Architecture & Database Contract Design

**Status:** Planning/design only. **No source code implemented. No DB changes. No migrations created/executed. No frontend/wp-config/core changes.**  
**Date:** 2026-12-22 (local)  
**Environment:** Local MAMP / WordPress + PHP plugin / PHP 8.2.14 / MySQL 5.7.24  
**WordPress DB:** `nivas` (global `$wpdb`)  
**Marketplace DB:** `nivas_marketplace` (dedicated `Nivas\Marketplace\Database\Connection`)  
**Current migration:** `0.3.0` (verified)  
**REST namespace:** `/wp-json/nivas/v1/`

## 1. Executive summary

This document defines the Listing Management API architecture and database contract for Phase 38 implementation planning. It is grounded in the existing Phase 27 schema design, the actual 0.2.0 listing migrations, the Phase 36/37 broker-management contracts, and the Phase 37.4 acceptance baseline.

The existing schema already provides the core listing tables: `nivas_listing` (effective approved listing + moderation/publication/expiry/renewal state) and `nivas_listing_revision` (pending/historical post-approval edit snapshots). Phase 38 should reuse these tables first. No new table is strictly required for a minimal broker-create/admin-review/public-read MVP, but several owner decisions remain unresolved before implementation (edit-after-approval behavior, renewal extension base, public field set/search filters, and whether expired listings are publicly listable).

**Readiness:** Design baseline ready for owner review. Not implementation-ready until unresolved decisions are approved.

## 2. Existing architecture audit (read-only)

### 2.1 Files/docs inspected
- Docs: `backend/docs/phase-27-database-schema-design.md`, `phase-36-broker-management-api-design.md`, `phase-37-4-broker-management-final-integration-acceptance-report.md`, Phase 37.2–37.3.5 reports.
- DB/migrations: `includes/Database/Connection.php`, `DedicatedWpdb.php`, `Repository.php`, `Migrations.php`, `Migration_0_1_0.php`, `Migration_0_2_0.php`, `Migration_0_3_0.php`, `SchemaInspector.php`.
- REST: `includes/REST/RestRegistrar.php`, `AbstractController.php`, `BrokerAuthController.php`, `BrokerAccountController.php`, `AdminBrokerReviewController.php`, `HealthController.php`.
- Services/repos: `BrokerRegistrationService.php`, `BrokerAccountService.php`, `BrokerProfileRepository.php`, `BrokerProfileChangeRequestRepository.php`, `EmailVerificationRepository.php`.
- Security/utils/config: `Nonce.php`, `RateLimiter.php`, `SafeError.php`, `Sanitizer.php`, `PreparedSql.php`, `Redactor.php`, `PhoneNormalizer.php`, `Capabilities.php`.

### 2.2 Architecture facts (existing)
- Dedicated marketplace DB only: `Connection::get()` returns `DedicatedWpdb` for `nivas_marketplace`; global `$wpdb` remains WordPress DB (`nivas`).
- Marketplace session timezone set to `+00:00` (verified runtime preflight in 37.3.5).
- Migration history is option-backed (`nivas_marketplace_migrations`), current 0.3.0, history `["0.1.0","0.2.0","0.3.0"]` (verified).
- REST routes require callable `permission_callback` (`AbstractController` enforces).
- Cookie-auth writes require nonce (`Nonce::verify_rest_request()`); admin review uses capability + nonce.
- Broker identity is WP user (`wp_users.ID`) + marketplace `nivas_broker_profile`; no client-supplied broker IDs trusted.
- Broker eligibility (binding): login/protected broker actions require `email_verified_at IS NOT NULL` AND `verification_status='verified'` AND `account_status='active'`. Generic non-enumerating auth denial.

## 3. Existing listing schema audit

Source of truth inspected: `Migration_0_2_0.php` (actual DDL) and Phase 27 §3.3/§3.4/§8/§10/§15.

### 3.1 `nivas_listing` (existing)

| Column | Type | Null | Default | Notes |
|---|---|---:|---|---|
| id | BIGINT UNSIGNED AI | NO |  | PK |
| broker_user_id | BIGINT UNSIGNED | NO |  | FK -> `nivas_broker_profile.broker_user_id` ON DELETE RESTRICT ON UPDATE CASCADE |
| title | VARCHAR(190) | NO |  | public headline |
| description | TEXT | NO |  | public description |
| property_type | VARCHAR(60) | NO |  | vocabulary deferred |
| city | VARCHAR(100) | NO |  | search/filter |
| area_locality | VARCHAR(150) | NO |  | public area/locality only |
| approx_map_cell | VARCHAR(32) | NO |  | coarse location token; never exact coords |
| price_minor_units | BIGINT UNSIGNED | YES | NULL | integer minor units |
| currency_code | CHAR(3) | NO | INR |  |
| details_json | JSON | YES | NULL | non-indexed details |
| moderation_status | ENUM('pending','approved','rejected') | NO | pending | admin moderation |
| moderation_decided_at | DATETIME(6) | YES | NULL | UTC |
| moderation_decided_by_user_id | BIGINT UNSIGNED | YES | NULL | logical WP user ref |
| moderation_rejection_reason | VARCHAR(500) | YES | NULL |  |
| publication_status | ENUM('unpublished','published','withdrawn') | NO | unpublished | visibility lifecycle |
| published_at | DATETIME(6) | YES | NULL | original publication time; never changed by renewal (approved) |
| expires_at | DATETIME(6) | YES | NULL | initial published_at + 720 HOUR; renewal base deferred |
| renewal_count | INT UNSIGNED | NO | 0 | cumulative renewals |
| last_renewed_at | DATETIME(6) | YES | NULL | UTC |
| created_at | DATETIME(6) | NO |  | UTC |
| updated_at | DATETIME(6) | NO |  | UTC |

Indexes: PK(`id`), `idx_listing_broker`(`broker_user_id`), `idx_listing_public`(`publication_status`,`moderation_status`,`expires_at`), `idx_listing_city_area`(`city`,`area_locality`), `idx_listing_property_type`(`property_type`), `idx_listing_published_at`(`published_at`).  
FKs: real intra-marketplace FK to broker_profile only. No cross-DB FK to `wp_users`.

### 3.2 `nivas_listing_revision` (existing)

| Column | Type | Null | Default | Notes |
|---|---|---:|---|---|
| id | BIGINT UNSIGNED AI | NO |  | PK |
| listing_id | BIGINT UNSIGNED | NO |  | FK -> `nivas_listing.id` ON DELETE RESTRICT ON UPDATE CASCADE |
| submitted_by_user_id | BIGINT UNSIGNED | NO |  | logical WP user ref |
| revision_payload | JSON | NO |  | full snapshot of editable listing fields |
| revision_notes | VARCHAR(500) | YES | NULL | optional |
| status | ENUM('pending','approved','rejected') | NO | pending | review status |
| submitted_at | DATETIME(6) | NO |  | UTC |
| decided_at | DATETIME(6) | YES | NULL | UTC |
| decided_by_user_id | BIGINT UNSIGNED | YES | NULL | logical WP user ref |
| rejection_reason | VARCHAR(500) | YES | NULL |  |
| pending_key | BIGINT UNSIGNED GENERATED VIRTUAL | YES |  | `IF(status='pending', listing_id, NULL)` |

Indexes: PK(`id`), UNIQUE `uq_listing_one_pending`(`pending_key`), `idx_revision_listing`(`listing_id`,`submitted_at`), `idx_revision_status_submitted`(`status`,`submitted_at`).

### 3.3 Schema audit conclusion
- **Reusable:** both listing tables exist and match core Phase 27 needs for creation, moderation, publication, expiry, renewal counters, and revision snapshots.
- **No duplicate table needed** for basic listing/revision lifecycle.
- **Gaps/decision points:** no explicit `draft`/`expired`/`suspended`/`archived` status columns (expiry is derived; withdrawal exists; draft/suspended not modeled), no renewal history table, no explicit "active revision id" pointer, no full-text/search index, no server-side geospatial exact-point columns (by design).

## 4. Listing lifecycle and state transitions

### 4.1 Existing approved business rules (must preserve)
- Initial listing submission is stored in `nivas_listing` with `moderation_status='pending'`, `publication_status='unpublished'`, `published_at=NULL`, `expires_at=NULL` (Phase 27 §8).
- Admin approval: `moderation_status='approved'`, `publication_status='published'`, `published_at=UTC` (original, immutable), `expires_at=published_at + 720 HOUR`.
- Expired listing remains publicly visible with Expired label derived at query time (`expires_at <= UTC now`); inquiry submission disabled after expiry.
- Broker deactivation hides listings; reactivation restores eligible previously approved listings. No listing-row mutation on deactivation/reactivation.
- Post-approval edits create revision rows; `nivas_listing` remains unchanged until admin approves revision; rejected revision never replaces approved data.
- Renewal: 30 days (720 hours), `published_at` never modified, `renewal_count`/`last_renewed_at` updated on renewal. Extension base/expired-renewal/max/stacking/history are deferred.

### 4.2 Effective state model (proposed, schema-compatible)

This maps to existing columns (no new enum required):

| Effective state | moderation_status | publication_status | expires_at condition | Publicly visible | Inquiry eligible | Broker edit | Admin review |
|---|---|---|---|---:|---:|---:|---:|
| Draft (proposed) | pending | unpublished | NULL | No | No | Yes | No until submitted |
| Pending review (initial) | pending | unpublished | NULL | No | No | Limited/proposed | Yes |
| Approved published | approved | published | > now or NULL policy-blocked | Yes | Yes (if not expired) | Via revision/proposed | For revisions |
| Rejected | rejected | unpublished | NULL | No | No | Proposed (resubmit as revision/new submit) | Yes on resubmit |
| Expired (derived) | approved | published | <= now | Yes, labeled Expired (approved) | No (approved) | Proposed | Renewal/review as approved later |
| Withdrawn (existing field) | any | withdrawn | any | No | No | Proposed limited | Maybe |
| Suspended (proposed, not in schema) | n/a | n/a | n/a | No | No | No | Admin |

**Status labels note:** "suspended" and "archived" appear in the task as states to consider; they are **not** present in current schema. "withdrawn" exists in schema and can represent owner/admin withdrawal if approved.

### 4.3 Proposed transitions (owner approval required where noted)

| From | To | Actor | Condition | Notes |
|---|---|---|---|---|
| (new) | Draft | Broker | eligible broker | **Proposed**; current schema can represent as pending/unpublished but semantics differ |
| Draft | Pending review | Broker | owner + eligible + valid | submit for review |
| Pending review | Approved published | Admin | pending row, tx+lock | sets published_at/expires_at |
| Pending review | Rejected | Admin | pending row, tx+lock | sets rejection reason |
| Approved published | Pending review (revision) | Broker | owner + eligible | creates `nivas_listing_revision`; listing stays public/approved |
| Approved published | Approved published | Admin | approves revision tx | applies payload; does not change published_at/expires_at/renewal_count/broker |
| Approved published | Approved published | Admin | rejects revision | listing unchanged |
| Approved published/Expired | Approved published (renewed) | Broker/Admin per rule | approved policy | updates expires_at/last_renewed_at/renewal_count only |
| Any broker-visible | Withdrawn | Broker/Admin | owner/admin | proposed; requires policy |
| Withdrawn | Pending review | Broker | proposed | re-review required |
| Any | Suspended | Admin | proposed (needs schema/policy) | not in current schema |

**Invalid transitions (proposed):** broker cannot self-approve; broker cannot set moderation/publication/expiry/owner fields; cannot edit/renew another broker listing; cannot publish when ineligible/deactivated; cannot bypass revision review for approved listing (recommended).

## 5. Listing creation contract

### Proposed endpoint
`POST /wp-json/nivas/v1/broker/listings` (broker-authenticated, nonce required)

### Contract
- **Auth:** logged-in WP broker (`nivas_manage_own_account` or listing-specific cap if added later) + REST nonce + server-side broker eligibility guard (same binding rule).
- **Ownership:** `broker_user_id` derived from `get_current_user_id()` only; client-supplied owner fields rejected/ignored.
- **Required fields (proposed):** `title`, `description`, `property_type`, `city`, `area_locality`, `approx_map_cell` (or server-derived coarse cell; see unresolved), `terms/consent` not applicable. `price_minor_units`/`currency_code`/`details_json` optional per policy.
- **Validation:** type/length/charset/control-char; max lengths aligned to schema; property_type enum/allowlist (owner decision); city/area text sanitized; no exact address/lat-lng accepted for public location fields; price integer minor units >=0.
- **Duplicate protection:** no natural unique key in schema; optional dedupe heuristic (owner decision). Do not add unique constraint without migration approval.
- **DB transaction:** insert listing row in marketplace DB transaction; set UTC `created_at/updated_at`; optional audit hook.
- **Initial status (existing approved):** `moderation_status='pending'`, `publication_status='unpublished'`, `published_at=NULL`, `expires_at=NULL`, `renewal_count=0`.
- **Response:** 201 with safe listing summary (no broker private contact, no exact address). 
- **Errors:** 400 validation, 401 unauth, 403 ineligible/forbidden, 409 conflict, 429 rate limit, 500 safe internal.

## 6. Listing update contract

### Proposed endpoint
`PATCH /wp-json/nivas/v1/broker/listings/{id}` (owner broker, nonce required)

### Contract
- **Ownership validation:** load listing by id; require `listing.broker_user_id === current_user_id`; else 404/403 (prefer 404 to avoid IDOR leakage, or consistent 403 per existing convention) — **recommend 404 for non-owned resource** [Proposed safeguard].
- **Editable fields (proposed):** title, description, property_type, city, area_locality, approx_map_cell, price_minor_units, currency_code, details_json, revision_notes (for revision). 
- **Restricted (never client-set):** id, broker_user_id, moderation_status, moderation_decided_*, publication_status, published_at, expires_at, renewal_count, last_renewed_at, created_at.
- **Validation:** same as create; patch allowlist only.
- **Revision creation (Phase 27 approved for post-approval edits):** if listing is already approved/published, create `nivas_listing_revision` row with full snapshot in `revision_payload`; do not mutate effective `nivas_listing` content until admin approval. Use unique pending_key to prevent overlapping pending revisions.
- **If listing is pending/rejected (proposed):** allow direct update of pending listing or resubmission workflow; owner decision needed. Must not expose public unapproved content.
- **Concurrent updates:** transaction + `SELECT ... FOR UPDATE` on listing (and revision check) when creating revision/deciding.
- **Status after editing approved listing:** recommended/proposed — keep listing visible with current approved content; revision status pending; no public content change until approval. (Owner approval required.)
- **Admin review:** required for initial moderation and post-approval revisions per Phase 27.

## 7. Revision and audit design

Existing `nivas_listing_revision` is sufficient for MVP revision snapshots.

### Recommended behavior
- **Create revision:** only for post-approval edits (per Phase 27). Insert snapshot JSON of editable fields + submitted_by_user_id + submitted_at UTC + status pending.
- **One pending revision per listing:** enforced by `uq_listing_one_pending` (existing).
- **Approval:** tx + lock revision row and listing row; recheck revision pending and listing ownership/state; apply snapshot to `nivas_listing` (only allowed content fields); set revision approved/decided fields; do not touch `published_at`, `expires_at`, `renewal_count`, `last_renewed_at`, `broker_user_id`, publication/moderation except as explicitly defined.
- **Rejection:** tx + lock revision; mark rejected with reason/decided fields; listing unchanged.
- **Audit:** keep revision rows (no purge policy approved). `decided_by_user_id`/timestamps provide audit trail.
- **Additional fields potentially useful (deferred, migration required):** `applied_at`, `target_moderation_status` not needed, `previous_payload_hash`, `revision_number` (can be derived), `review_notes`. Not required now.

No migration in Phase 38.1.

## 8. Admin listing review API

### Proposed endpoints
- `GET /wp-json/nivas/v1/admin/listings` (list/filter by status)
- `GET /wp-json/nivas/v1/admin/listings/{id}` (detail including pending revision summary)
- `POST /wp-json/nivas/v1/admin/listings/{id}/approve` (approve initial or pending revision)
- `POST /wp-json/nivas/v1/admin/listings/{id}/reject` (reject initial or pending revision)

### Contract
- **Capability:** reuse existing `nivas_manage_platform` for platform admin actions OR introduce dedicated `nivas_review_listings` (owner decision; recommended dedicated cap for least privilege, but requires code+cap registration change in implementation phase).
- **Permission:** logged-in admin + capability + nonce for writes.
- **Validation:** listing exists; state is reviewable; revision (if any) pending; reason required for rejection.
- **Approval behavior (initial):** tx+lock listing; set approved/published/published_at/expires_at=published_at+720h UTC; record moderator.
- **Approval behavior (revision):** tx+lock revision+listing; apply payload; mark revision approved.
- **Rejection:** tx+lock; set rejected status/reason; do not mutate approved content for revision rejection.
- **Concurrency:** `SELECT ... FOR UPDATE` on listing/revision rows; atomic state conditions.
- **Audit:** store decided_by/decided_at/reason; no PII in logs.

## 9. Expiration and renewal design

### Existing approved rules (Phase 27)
- Active period 30 days (720 hours).
- Expired listing remains visible with Expired label.
- Inquiries disabled after expiry.
- Renewal and editing follow Phase 27 rules.
- `published_at` never modified by renewal.
- Repeated renewals represented by `renewal_count` and `last_renewed_at`.

### Proposed contract
- **Expiration calculation:** initial approval sets `expires_at = published_at + INTERVAL 720 HOUR` (UTC). Store as UTC DATETIME(6).
- **Expiry detection:** query-time `expires_at <= UTC_TIMESTAMP(6)` (or app UTC now comparison). No cron/status mutation required.
- **Public display:** approved+published listing with expired=true shows Expired label; still visible (approved rule).
- **Inquiry eligibility:** deny when expired, unpublished, unapproved, broker ineligible/deactivated.
- **Renewal endpoint (proposed):** `POST /wp-json/nivas/v1/broker/listings/{id}/renew` (owner broker, nonce, eligibility required).
- **Renewal eligibility (deferred/needs owner decision):** who can renew expired listings? extension base `expires_at` vs now? max renewals? stacking? cooldown? active subscription required? (inactive-subscription fee unresolved).
- **Renewal tx:** lock listing row; verify owner/eligibility/state; compute new expires_at per approved rule; increment renewal_count; set last_renewed_at UTC.
- **Admin review for renewal:** not specified by Phase 27; proposed default no re-review for pure time extension (owner decision).

## 10. Public listing and search API

### Proposed endpoints
- `GET /wp-json/nivas/v1/listings` (public)
- `GET /wp-json/nivas/v1/listings/{id}` (public)

### Public exposure rules (approved/proposed safeguards)
- Expose only safe fields: id, title, description, property_type, city, area_locality, approx_map_cell (or coarse public map token), price_minor_units/currency_code (if approved), selected details_json fields, published_at, expires_at/expired flag, moderation/publication-safe status indicators.
- Never expose: exact address, exact lat/lng, broker phone/email, broker_user_id (unless explicitly approved), office address, moderation_rejection_reason internal notes (decision), revision payloads, private admin fields.
- Exclude listings not publicly visible: require `publication_status='published'` AND `moderation_status='approved'` AND broker account eligible/active (and verification gating per policy).
- Expired listings: visible with expired label; inquiry/renew actions disabled as appropriate.

### Query contract (proposed)
- Pagination: `page`/`per_page` bounded (max 50).
- Filters: `city`, `area_locality`, `property_type`, `min_price`, `max_price`, `bedrooms` (if in details_json; indexing limitation noted), `min_carpet_area`, `status=expired|active` (public-safe derived), `q` (limited search).
- Sorting: `published_at_desc` default, `price_asc/desc` (if allowed).
- Search: simple LIKE on indexed columns initially; full-text deferred (MySQL 5.7/InnoDB FTS possible but migration/ops decision).

## 11. Security and authorization architecture

- **BOLA/IDOR:** owner checks by trusted current user; admin by capability; public by safe published filters; non-owned ids return 404 (proposed).
- **Broker eligibility:** reuse Phase 37 guard; all broker listing mutations require eligible broker.
- **Admin auth:** `is_user_logged_in()` + capability + nonce for writes.
- **CSRF:** WP REST nonce for cookie-auth writes.
- **SQL injection:** prepared SQL only via Repository/`$wpdb->prepare`.
- **Mass assignment:** strict allowlists per endpoint.
- **Validation:** type/length/enum/range/control chars; normalize text; reject unknown fields.
- **Output escaping:** JSON API responses; escape at render in any future admin UI.
- **Rate limiting:** login-style limits not needed; add mutation/search rate limits (proposed).
- **Pagination abuse:** hard max per_page.
- **Concurrent updates:** transactions + `SELECT ... FOR UPDATE` for approve/reject/revision/renew.
- **Private data leakage:** explicit public DTO allowlist; no raw DB row passthrough.
- **Uploads/docs:** out of scope in current schema; if added later require MIME/size/auth/AV/storage isolation.
- **DB isolation:** dedicated marketplace connection only; no global `$wpdb` for marketplace data.

## 12. API contract matrix

| Method | Route | Actor | Auth | Permission | Nonce | Request (key) | Validation | DB tables | Success | Errors | Security |
|---|---|---|---:|---|---:|---|---|---|---|---|---|
| POST | `/nivas/v1/broker/listings` | Broker | Yes | broker cap + eligibility | Yes | title,description,property_type,city,area_locality,approx_map_cell,price_minor_units?,currency_code?,details_json? | allowlist/type/len/enum/range | nivas_listing | 201 listing summary | 400/401/403/409/429/500 | owner=current user; no client owner id |
| GET | `/nivas/v1/broker/listings` | Broker | Yes | broker cap + eligibility | No | page,per_page,status? | bounds | nivas_listing | 200 list | 401/403 | only own listings |
| GET | `/nivas/v1/broker/listings/{id}` | Broker | Yes | broker cap + eligibility | No | id | int>0 | nivas_listing,(revision) | 200 detail | 401/403/404 | ownership check |
| PATCH | `/nivas/v1/broker/listings/{id}` | Broker | Yes | broker cap + eligibility | Yes | editable fields only | allowlist; no status/owner | nivas_listing or nivas_listing_revision | 200 updated/revision created | 400/401/403/404/409 | ownership + tx + no public bypass |
| POST | `/nivas/v1/broker/listings/{id}/submit` | Broker | Yes | broker cap + eligibility | Yes | optional note | state check | nivas_listing | 200 submitted | 400/401/403/404/409 | proposed; if draft model adopted |
| POST | `/nivas/v1/broker/listings/{id}/withdraw` | Broker | Yes | broker cap + eligibility | Yes | none | ownership/state | nivas_listing | 200 withdrawn | 400/401/403/404/409 | owner only |
| POST | `/nivas/v1/broker/listings/{id}/renew` | Broker | Yes | broker cap + eligibility | Yes | none | ownership/eligibility/expiry policy | nivas_listing | 200 renewed | 400/401/403/404/409 | tx+lock; rule deferred |
| GET | `/nivas/v1/admin/listings` | Admin | Yes | admin listing-review cap | No | status,page,per_page | allowlist/bounds | nivas_listing | 200 list | 401/403 | admin only |
| GET | `/nivas/v1/admin/listings/{id}` | Admin | Yes | admin listing-review cap | No | id | int>0 | nivas_listing,revision | 200 detail | 401/403/404 | admin only |
| POST | `/nivas/v1/admin/listings/{id}/approve` | Admin | Yes | admin listing-review cap | Yes | optional note | pending state | nivas_listing,revision | 200 approved | 400/401/403/404/409/500 | tx+FOR UPDATE |
| POST | `/nivas/v1/admin/listings/{id}/reject` | Admin | Yes | admin listing-review cap | Yes | reason | reason required; pending state | nivas_listing,revision | 200 rejected | 400/401/403/404/409/500 | tx+FOR UPDATE |
| GET | `/nivas/v1/listings` | Public | No | public callback | No | filters/page/sort | strict allowlist/bounds | nivas_listing,broker_profile | 200 public list | 400/429 | public DTO only; no private fields |
| GET | `/nivas/v1/listings/{id}` | Public | No | public callback | No | id | int>0 | nivas_listing,broker_profile | 200 public detail | 404 | hide non-public/ineligible |

*All routes are proposed for Phase 38 implementation; none registered now.*

## 13. Database impact assessment

| Item | Classification | Notes |
|---|---|---|
| `nivas_listing` existing columns/indexes/FK | Existing schema reusable | Core create/review/publish/expire/renew counters already present |
| `nivas_listing_revision` existing columns/indexes/FK | Existing schema reusable | Pending revision uniqueness and snapshot storage already present |
| Draft/withdraw/resubmit workflow | No schema change required (possible) | can map to existing statuses with clear rules; may be semantically awkward |
| Broker listing mutation endpoints | No schema change required | uses existing tables |
| Admin approval/rejection | No schema change required | uses existing fields |
| Public listing/search | No schema change required for MVP | LIKE/indexed filters; JSON detail filters limited |
| Renewal history table | New table potentially required (deferred) | only if owner approves renewal audit/payment/entitlement history |
| Listing suspension/archive states | Existing schema needs modification (if approved) | would require enum/column migration; not approved |
| Full-text search index | Existing schema needs modification (optional) | MySQL 5.7 InnoDB FTS possible; migration required |
| Extra audit fields (`applied_at`, `review_notes`, revision number) | Existing schema needs modification (optional) | not required for MVP |
| Inquiry/listing visibility integration | No schema change required | inquiry rules use existing listing/broker fields |

Any schema change would require: migration spec/approval, MySQL 5.7.24-safe DDL, idempotent/recoverable forward migration, preflight+post-verification, migration-history update only after verification, and no cross-DB FKs.

## 14. MySQL 5.7.24 and migration compatibility

- JSON supported (5.7.8+) — used by existing `details_json`/`revision_payload`.
- Generated virtual column + unique index supported (5.7+) — already used for revision pending key.
- `CHECK` not enforced before 8.0.16 — all constraints must be app-enforced.
- No `SKIP LOCKED` before 8.0.1 — do not design around it.
- DDL causes implicit commits — no transactional DDL assumption; idempotent guarded migrations only.
- FK requires InnoDB and matching types; intra-marketplace only.
- `DATETIME(6)` supported; store UTC explicit values.
- No destructive table drops/resets; no migration rerun of applied 0.3.0.

## 15. Implementation roadmap (proposed, not approved)

1. **Phase 38.2 — Schema delta decision/migration design (only if needed).** Confirm no-schema-change MVP vs required schema additions. Owner approval before any DDL.
2. **Phase 38.3 — Repository/service foundation.** Listing/revision repositories, DTO mappers, eligibility/ownership guards, validators.
3. **Phase 38.4 — Broker listing creation/list/read APIs.** Create/list/get own listings.
4. **Phase 38.5 — Broker update/revision API.** Patch + revision snapshot flow for approved listings.
5. **Phase 38.6 — Admin listing review API.** List/detail/approve/reject with tx+row locks.
6. **Phase 38.7 — Expiration/renewal API.** Renewal endpoint and expiry-aware rules.
7. **Phase 38.8 — Public listing/search API.** Safe public DTO + filters/pagination.
8. **Phase 38.9 — Runtime/security/integration tests.** BOLA, nonce/cap, concurrency, expiry, deactivated-broker visibility, regression.

Dependencies: 38.2 decisions gate any schema work; 38.3 gates endpoints; 38.6 depends on revision behavior decision; 38.8 depends on public-field/privacy decisions.

## 16. Unresolved owner decisions

1. **Edit-after-approval behavior:** require revision-only (recommended, Phase 27-consistent) vs direct edit for some states.
2. **Initial create status:** pending immediately vs draft then submit.
3. **Public visibility of expired listings:** keep visible with Expired label (Phase 27 says yes) — confirm for search list/detail and inquiry CTA behavior.
4. **Renewal rules:** extension base (`expires_at` vs now), renew-when-expired allowed?, max renewals, stacking/cooldown, admin review required?
5. **Unverified broker publish/listing gating:** Phase 27 assumption remains unresolved (login/eligibility is already approved as verified+active+email verified).
6. **Admin capability:** reuse `nivas_manage_platform` or add dedicated `nivas_review_listings`.
7. **Public fields:** confirm exact public DTO; is `broker_user_id`/broker display name exposed?
8. **Search/filter scope:** which `details_json` keys are supported/indexed? price/bedroom/area filters and sort options.
9. **Withdrawal/resubmission:** can broker withdraw/re-submit rejected listing? state mapping.
10. **Property type/currency/map-cell vocabularies:** controlled allowlists and approx_map_cell format.

## 17. Files inspected

Docs: `phase-27-database-schema-design.md`, `phase-36-broker-management-api-design.md`, `phase-37-4-broker-management-final-integration-acceptance-report.md` (and prior Phase 37.2–37.3.5 reports).  
Code: `Migration_0_1_0.php`, `Migration_0_2_0.php`, `Migration_0_3_0.php`, `Migrations.php`, `Connection.php`, `DedicatedWpdb.php`, `Repository.php`, `SchemaInspector.php`, `RestRegistrar.php`, `AbstractController.php`, `BrokerAuthController.php`, `BrokerAccountController.php`, `AdminBrokerReviewController.php`, `HealthController.php`, `BrokerAccountService.php`, `BrokerRegistrationService.php`, `BrokerProfileRepository.php`, `BrokerProfileChangeRequestRepository.php`, `EmailVerificationRepository.php`, `Nonce.php`, `RateLimiter.php`, `SafeError.php`, `PreparedSql.php`, `EmailNormalizer.php`, `PhoneNormalizer.php`, `Capabilities.php`.

## 18. Explicit scope limitations

- Documentation/design only. No code, schema, migration, frontend, wp-config, or WP core changes.
- No Hostinger/deployment actions.
- No DDL/migration execution. No live data modification.
- Proposed endpoints/lifecycle are not implemented or approved unless explicitly stated.
- Phase 38.2+ not started.
