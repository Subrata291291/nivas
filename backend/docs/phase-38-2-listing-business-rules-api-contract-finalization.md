# Phase 38.2 — Listing Business Rules & API Contract Finalization

**Status:** Planning/finalization only. **No source code implemented. No DB changes. No migrations created/executed. No frontend/wp-config/core changes.**  
**Date:** 2026-12-22 (local)  
**Environment:** Local MAMP / WordPress + PHP plugin / PHP 8.2.14 / MySQL 5.7.24  
**WordPress DB:** `nivas` (global `$wpdb`)  
**Marketplace DB:** `nivas_marketplace` (dedicated `Nivas\Marketplace\Database\Connection`)  
**Current migration:** `0.3.0` (verified in prior phases; not rerun)  
**REST namespace:** `/wp-json/nivas/v1/`

## 1. Executive summary

This document finalizes the proposed Listing Management business rules and REST API contracts for Phase 38, based on the existing Phase 27 schema, actual 0.2.0 listing migrations, Phase 36/37 broker-management rules, Phase 37.4 acceptance baseline, and the Phase 38.1 architecture draft.

**Core conclusion:** the existing `nivas_listing` and `nivas_listing_revision` schema is sufficient for an MVP listing workflow **without a schema migration**, provided the owner approves the recommended contract choices (revision-only post-approval edits; immediate pending submission or explicit draft-submit mapped to existing statuses; renewal as broker-initiated time extension with server-side eligibility checks; public DTO allowlist; bounded search/filter whitelist). Several business decisions remain owner-approval items and are explicitly labeled `PROPOSED — OWNER APPROVAL REQUIRED`.

No new business rule in this document is approved by default.

## 2. Existing approved rules (binding)

These are already approved/binding and must be preserved:

| Rule | Source | Status |
|---|---|---|
| Broker protected actions require `email_verified_at IS NOT NULL` AND `verification_status='verified'` AND `account_status='active'` (generic non-enumerating denial) | Phase 37 owner decisions / 37.3.4 / 37.4 | Approved/binding |
| Broker identity comes from authenticated WP user + server-side broker profile lookup; never trust client `broker_user_id` | Phase 27/36/37 | Approved/binding |
| Dedicated marketplace DB connection only; global `$wpdb` untouched; marketplace TZ `+00:00` | Project constraints / 37.4 | Binding |
| Listing active period 30 days (720 hours). `expires_at = published_at + 720 HOUR` on initial approval | Phase 27 §8 | Approved |
| `published_at` is original publication time and never overwritten by renewal | Phase 27 §8 | Approved |
| Expired listing remains publicly visible with Expired label (derived at query time); inquiry submission disabled after expiry | Phase 27 §8/§9 | Approved |
| Post-approval edits create `nivas_listing_revision`; `nivas_listing` remains unchanged until admin approves revision; rejected revision never replaces approved data | Phase 27 §8 | Approved |
| Deactivation hides listings by query predicate; reactivation restores eligible previously approved listings; no listing-row mutation on deactivation/reactivation | Phase 27 §7.1/§8/§15 item 10 | Approved |
| Public listing must not expose exact property address, exact coordinates/exact map pin, broker phone number, private broker information | Phase 27 §4.4/§10 | Approved |
| Public location uses city/area/approximate map information (`approx_map_cell`) | Phase 27 §3.3 | Approved/design constraint |
| MySQL 5.7.24 compatibility; UTC DATETIME(6); no cross-DB FK to `wp_users`; no DDL in this phase | Project/Phase 27 | Binding |
| No production email/SMS/OTP/WhatsApp/voice OTP; no real account modification | Project constraints | Binding |

### Discrepancy record (resolved)
- **Verification-status wording:** owner text historically used "approved" for broker business eligibility; actual schema enum is `pending|verified|rejected|suspended`. Implemented/binding rule uses `verification_status='verified'` (schema-correct). No contract change proposed.

## 3. Existing schema findings

### 3.1 `nivas_listing` (Migration 0.2.0, existing)

Columns (actual DDL): `id` PK AI; `broker_user_id` BIGINT UNSIGNED NOT NULL FK->`nivas_broker_profile.broker_user_id` RESTRICT/CASCADE; `title` VARCHAR(190) NOT NULL; `description` TEXT NOT NULL; `property_type` VARCHAR(60) NOT NULL; `city` VARCHAR(100) NOT NULL; `area_locality` VARCHAR(150) NOT NULL; `approx_map_cell` VARCHAR(32) NOT NULL; `price_minor_units` BIGINT UNSIGNED NULL; `currency_code` CHAR(3) NOT NULL DEFAULT 'INR'; `details_json` JSON NULL; `moderation_status` ENUM('pending','approved','rejected') NOT NULL DEFAULT 'pending'; `moderation_decided_at` DATETIME(6) NULL; `moderation_decided_by_user_id` BIGINT UNSIGNED NULL; `moderation_rejection_reason` VARCHAR(500) NULL; `publication_status` ENUM('unpublished','published','withdrawn') NOT NULL DEFAULT 'unpublished'; `published_at` DATETIME(6) NULL; `expires_at` DATETIME(6) NULL; `renewal_count` INT UNSIGNED NOT NULL DEFAULT 0; `last_renewed_at` DATETIME(6) NULL; `created_at` DATETIME(6) NOT NULL; `updated_at` DATETIME(6) NOT NULL.

Indexes: `idx_listing_broker`, `idx_listing_public(publication_status,moderation_status,expires_at)`, `idx_listing_city_area`, `idx_listing_property_type`, `idx_listing_published_at`. No unique natural business key.

### 3.2 `nivas_listing_revision` (Migration 0.2.0, existing)

Columns: `id` PK AI; `listing_id` FK->`nivas_listing.id` RESTRICT/CASCADE; `submitted_by_user_id` BIGINT UNSIGNED NOT NULL; `revision_payload` JSON NOT NULL; `revision_notes` VARCHAR(500) NULL; `status` ENUM('pending','approved','rejected') NOT NULL DEFAULT 'pending'; `submitted_at` DATETIME(6) NOT NULL; `decided_at` DATETIME(6) NULL; `decided_by_user_id` BIGINT UNSIGNED NULL; `rejection_reason` VARCHAR(500) NULL; `pending_key` BIGINT UNSIGNED GENERATED VIRTUAL `IF(status='pending', listing_id, NULL)`.

Indexes: UNIQUE `uq_listing_one_pending(pending_key)`, `idx_revision_listing(listing_id,submitted_at)`, `idx_revision_status_submitted(status,submitted_at)`.

### 3.3 Schema implications
- No `draft` enum/state exists. `pending/unpublished` exists and can represent "submitted pending review".
- No `suspended`/`archived` listing status exists.
- `withdrawn` publication status exists.
- One pending revision per listing is already enforceable by existing unique `pending_key`.
- `details_json` structure is not defined by schema/Phase 27 beyond "non-indexed listing details; keys assumption"; JSON keys are not SQL-indexed.

## 4. Listing creation policy

### Options evaluated

| Option | Summary | Pros | Cons |
|---|---|---|---|
| A. Create as draft | Create unpublished draft, edit, explicit submit | Broker can save incomplete work; fewer accidental submissions | Needs draft semantics; current schema has no `draft` status (can map to unpublished+pending-not-submitted convention only by adding rule/field or overloading state) |
| B. Immediate submission | Create listing directly as pending review | Matches Phase 27 §8 exactly ("submission ... moderation_status='pending', publication_status='unpublished'"); no schema change; simple | Broker must submit complete valid payload; later changes need revision/resubmission rules |

### Recommendation
**PROPOSED — OWNER APPROVAL REQUIRED:** Option B (immediate submission) for MVP, because it matches Phase 27 §8 exactly and requires no schema change. If draft UX is required, approve Option A as a follow-up with explicit state mapping (or schema change) before implementation.

### Recommended contract (Option B)
- **Endpoint:** `POST /wp-json/nivas/v1/broker/listings`
- **Actor/Auth:** authenticated broker; `nivas_manage_own_account` capability (or future listing-specific cap) + server-side broker eligibility guard + WP REST nonce.
- **Initial status:** `moderation_status='pending'`, `publication_status='unpublished'`, `published_at=NULL`, `expires_at=NULL`, `renewal_count=0`, `last_renewed_at=NULL`.
- **Required fields:** `title`, `description`, `property_type`, `transaction_type` (see vocab; if stored in `details_json` until schema decision, must be explicit), `city`, `area_locality`, `approx_map_cell` (or server-derived coarse cell; owner decision), `currency_code` (default INR), at least one contact-safe listing payload completeness rule as approved.
- **Optional fields:** `price_minor_units`, `details_json` (allowlisted keys only), `revision_notes` not applicable.
- **Validation:** allowlist-only fields; trim/normalize; reject control chars; max lengths per schema; `property_type` in approved vocabulary; `currency_code` = `INR` for MVP unless expanded; `price_minor_units` integer >=0; `approx_map_cell` format validated; no exact address/lat/lng fields accepted.
- **Draft visibility:** none (no draft in MVP recommendation).
- **Duplicate submission protection:** no DB unique natural key; **PROPOSED** application-level idempotency guard (same broker + normalized title + city + area + active pending window) returning 409; no unique constraint without migration approval.
- **Draft deletion:** N/A under Option B.
- **Resubmit after rejection:** **PROPOSED** allow broker to create a new submission or use a defined resubmit action that sets existing rejected/unpublished listing back to pending with validated fields; prefer new revision-like flow only if owner wants history, else direct controlled transition (owner decision; see §8/§13).

## 5. Approved listing editing policy

### Options evaluated

| Option | Summary | Security/moderation/integrity |
|---|---|---|
| A. Revision-only editing | Approved content never directly mutated; changes create pending revision; old content stays public until admin approves | Best integrity/auditability; matches Phase 27 §8; prevents unreviewed public changes; uses existing `nivas_listing_revision` + unique pending key |
| B. Direct editing | Broker PATCH updates live listing row | Fast but dangerous: unreviewed public content changes, weak audit trail, moderation bypass, racey public exposure; conflicts with Phase 27 revision rule |

### Recommendation
**PROPOSED — OWNER APPROVAL REQUIRED:** Option A (revision-only for any listing that has ever been publicly approved/published). This is consistent with Phase 27 §8.

### Recommended contract
- **Editable by broker (through revision payload for approved listings):** `title`, `description`, `property_type`, `city`, `area_locality`, `approx_map_cell`, `price_minor_units`, `currency_code`, `details_json` (allowlisted keys). 
- **Never editable by broker/client:** `id`, `broker_user_id`, moderation fields, publication fields, `published_at`, `expires_at`, `renewal_count`, `last_renewed_at`, timestamps except server-managed `updated_at`.
- **Revision shape:** complete snapshot of editable fields (recommended) to avoid partial-merge ambiguity; stored as JSON payload with server-side allowlist validation before insert.
- **Multiple pending revisions:** not allowed. Existing `uq_listing_one_pending` enforces one pending revision per listing.
- **When pending revision exists:** reject new revision submission with 409 (`nivas_listing_revision_pending`); optionally allow broker to cancel pending revision (owner decision; see §13).
- **After rejection:** broker may submit a new revision (new row, pending) after previous is rejected; listing remains unchanged.
- **Edits to pending (never-approved) listing:** **PROPOSED** allow broker PATCH to update the pending/unpublished listing directly before approval (no revision row needed) OR require withdraw+resubmit; owner decision. Recommended: allow direct PATCH only while `moderation_status='pending'` and `publication_status='unpublished'` and no prior approval.
- **Edits to rejected listing:** **PROPOSED** allow controlled resubmit/edit then move to pending review; owner decision.

## 6. Listing lifecycle matrix

### Existing schema-supported states (effective)

| Effective state | moderation_status | publication_status | Expired? | Schema-supported now |
|---|---|---|---:|---:|
| Pending review (initial) | pending | unpublished | n/a | Yes |
| Approved/published (active) | approved | published | no | Yes |
| Approved/published (expired) | approved | published | yes (derived) | Yes |
| Rejected (initial) | rejected | unpublished | n/a | Yes |
| Withdrawn | (as set) | withdrawn | any | Yes (field exists) |
| Draft | n/a | n/a | n/a | No dedicated status |
| Suspended | n/a | n/a | n/a | No |
| Archived | n/a | n/a | n/a | No |

### Transition matrix (proposed)

| Source | Target | Actor | Endpoint (proposed) | Permission/auth | DB changes | Public visible | Inquiry |
|---|---|---|---|---|---|---:|---:|
| none | Pending review | Broker | `POST /broker/listings` | broker + eligibility + nonce | insert `nivas_listing` pending/unpublished | No | No |
| Pending review | Approved/published | Admin | `POST /admin/listings/{id}/approve` | admin listing-review cap + nonce | tx+lock; set approved/published, published_at now UTC, expires_at=+720h, decided fields | Yes (if broker eligible) | Yes unless expired |
| Pending review | Rejected | Admin | `POST /admin/listings/{id}/reject` | admin listing-review cap + nonce | tx+lock; set rejected/unpublished, reason, decided fields | No | No |
| Pending review | Pending review (content update) | Broker | `PATCH /broker/listings/{id}` | owner broker + eligibility + nonce | update allowed fields only; keep pending/unpublished | No | No |
| Pending review | Withdrawn | Broker | `POST /broker/listings/{id}/withdraw` | owner broker + eligibility + nonce | set publication_status='withdrawn' (or dedicated rule) | No | No |
| Rejected | Pending review | Broker | `POST /broker/listings/{id}/submit` or `PATCH`+submit | owner broker + eligibility + nonce | update content; set pending/unpublished; clear rejection decision fields as policy defines | No | No |
| Approved/published active | Approved/published active (content pending) | Broker | `PATCH /broker/listings/{id}` | owner broker + eligibility + nonce | insert `nivas_listing_revision` pending snapshot; **no listing content mutation** | Yes (old content) | Yes unless expired |
| Revision pending | Revision approved/applied | Admin | `POST /admin/listings/{id}/approve` | admin cap + nonce | tx+lock listing+revision; apply payload to listing content fields only; mark revision approved | Yes (new content) | Yes unless expired |
| Revision pending | Revision rejected | Admin | `POST /admin/listings/{id}/reject` | admin cap + nonce | tx+lock revision; mark revision rejected; listing unchanged | Yes (old content) | Yes unless expired |
| Approved/published (active/expired) | Renewed approved/published | Broker | `POST /broker/listings/{id}/renew` | owner broker + eligibility + nonce | tx+lock; set expires_at per policy; renewal_count+1; last_renewed_at now | Yes | Active after renewal |
| Approved/published | Withdrawn | Broker/Admin | `POST /broker/listings/{id}/withdraw` | owner/admin + auth | set publication_status='withdrawn' | No | No |
| Withdrawn | Pending review | Broker/Admin | submit endpoint (proposed) | owner/admin | set pending/unpublished, clear publish/expiry as policy | No | No |

**Transitions requiring extra schema support (not approved):** Draft state, Suspended, Archived, renewal history/audit table, revision cancel flag, separate "resubmitted_at" counters.

## 7. Expiration policy

**Approved baseline (Phase 27):** 30 days (720 hours). Expired listings remain visible with Expired label. Inquiries disabled after expiry.

### Finalized proposal
- **Expiry calculation:** on initial admin approval, `published_at = UTC now`, `expires_at = published_at + INTERVAL 720 HOUR`. Store UTC DATETIME(6).
- **Boundary:** expired when `expires_at <= current UTC time` (query-time comparison). Use the same UTC source as existing services (`UtcTimestamp`/DB UTC).
- **Public search:** **PROPOSED — OWNER APPROVAL REQUIRED:** include expired listings by default with `expired=true` derived field and Expired label, because Phase 27 says "remains publicly visible"; optionally allow filter `status=active|expired|all` (default `all` or `active` per owner choice).
- **Public detail:** **PROPOSED — OWNER APPROVAL REQUIRED:** return expired approved/published listing with `expired=true`; disable inquiry CTA/action.
- **Broker dashboard:** show all own listings including expired, with status/expiry indicators.
- **Editing expired listing:** **PROPOSED — OWNER APPROVAL REQUIRED:** allow broker to submit revision/edit request for expired listing only if renewal/edit policy permits; do not auto-publish. Recommended: allow revision submission, but listing remains expired until renewed/reviewed per policy.
- **Renewal of expired listing:** allowed in principle (Phase 27 states renewal follows Phase 27 rules); exact base time is unresolved (§8).
- **Inquiry after expiry:** always disabled (approved). Public and mutation APIs must enforce server-side.
- **No automatic hide/delete:** do not mutate listing rows on expiry.

## 8. Renewal policy

### Options evaluated

| Option | Meaning | Risk |
|---|---|---|
| A. Extend from current `expires_at` | `new_expires_at = expires_at + 720h` | Preserves remaining/continuous period; can stack if renewed early |
| B. Extend from current time for expired listings | if expired: `now + 720h`; if active maybe `expires_at + 720h` | Simple for expired listings; needs two-branch rule |
| C. Separate policy for active vs expired | e.g. active extends from expires_at; expired extends from approval/renewal time | Flexible but more complex; needs explicit owner rule |

### Recommendation
**PROPOSED — OWNER APPROVAL REQUIRED:** Option C with explicit rules:
- Active, not expired: `expires_at = expires_at + 720 HOUR` (no gap, no lost remaining time).
- Expired: `expires_at = UTC now + 720 HOUR` (fresh 30-day window), and renewal is treated as a new active period.
- `published_at` never changes.
- `renewal_count = renewal_count + 1`, `last_renewed_at = UTC now` on successful renewal.

### Controls (proposed)
- **Actor:** owner broker only (admin override not proposed for MVP).
- **Eligibility:** same broker eligibility gate; listing must belong to broker; listing must be approved/published (not pending/rejected/withdrawn unless owner approves).
- **Admin review:** **PROPOSED** no admin review for pure time-extension renewal (content unchanged). Owner approval required.
- **Max renewals / cooldown / stacking:** no limit in schema; **PROPOSED** no hard max in MVP, but enforce idempotency/cooldown (e.g. reject renewal if more than 30 days remaining) to prevent accidental stacking. Owner decision.
- **Repeated request idempotency:** use tx + `SELECT ... FOR UPDATE`; if already renewed within cooldown window, return 409 or idempotent success (owner decision; recommend 409).
- **Subscription/payment dependency:** unresolved. Phase 27 defers inactive-subscription renewal fee. Do not implement payment/subscription checks; document dependency.

## 9. Broker eligibility and listing visibility

### Binding eligibility (existing)
Protected broker actions require: authenticated WP user, broker profile exists, `email_verified_at IS NOT NULL`, `verification_status='verified'`, `account_status='active'`.

### Policy matrix (proposed)

| Broker state | Save draft | Submit listing | Edit pending listing | Submit revision for approved listing | Renew | View own listings | Public visibility of their approved listings |
|---|---:|---:|---:|---:|---:|---:|---:|
| Email unverified | No | No | No | No | No | No (protected API) | No if not approved/active path; existing approved listings should not be publicly visible unless broker is eligible for public listing visibility rule |
| Verification pending | No | No | No | No | No | No | No |
| Verification verified + active + email verified | Yes (if draft approved) / N/A | Yes | Yes | Yes | Yes | Yes | Yes, subject to listing moderation/publication/expiry rules |
| Verification rejected | No | No | No | No | No | No (protected API) | No |
| Verification suspended | No | No | No | No | No | No | No |
| Account deactivated | No | No | No | No | No | No (protected API; login denied) | No (hidden by query predicate, no row mutation) |
| Reactivated (meets all eligibility) | Yes/N/A | Yes | Yes | Yes | Yes | Yes | Restored automatically for eligible previously approved listings |

**Recommendations (PROPOSED — OWNER APPROVAL REQUIRED):**
- Unverified/pending/rejected/suspended/deactivated brokers cannot create/submit/edit/renew listings.
- Broker dashboard listing APIs require same eligibility guard as other protected broker APIs (consistent with Phase 37). If owner wants read-only access for ineligible brokers, this is a separate decision (not recommended for MVP).
- Public listing queries must join/verify broker profile state: require broker `account_status='active'` and `verification_status='verified'` (and email verified if treated as account validity). This aligns with Phase 27/37 and prevents deactivated/ineligible broker exposure.
- Deactivation/reactivation never mutates listing rows.

## 10. Admin listing review permissions

### Options evaluated

| Option | Summary | Pros | Cons |
|---|---|---|---|
| A. Reuse `nivas_manage_platform` | Existing platform-management cap | No role/cap migration; simple | Coarse privilege; brokers' review and platform ops coupled |
| B. Dedicated `nivas_review_listings` | New capability for listing moderation | Least privilege; clearer auditability; scalable | Requires code/cap registration update and role assignment decision (implementation phase) |

### Recommendation
**PROPOSED — OWNER APPROVAL REQUIRED:** Option B (`nivas_review_listings`) for least privilege, assigned to `administrator` (and optionally `nivas_ops` only if owner approves). Until implemented, do not create/assign cap in this phase.

### Admin review contract (proposed)
- **List/detail access:** admin-authenticated + `nivas_review_listings` (or approved alternative) + read permission callback.
- **Approve/reject:** same capability + WP REST nonce + POST.
- **Rejection reason:** required for reject (bounded length 500, sanitized).
- **Duplicate decision protection:** tx + `SELECT ... FOR UPDATE`; only pending target state may be decided; second decision returns 409.
- **Concurrency handling:** lock listing row; when approving/rejecting revision also lock revision row; verify status unchanged before write.
- **Audit metadata:** `moderation_decided_at`, `moderation_decided_by_user_id`, `moderation_rejection_reason` on listing; revision `decided_at/decided_by_user_id/rejection_reason/status`. No PII in logs.
- **Email/notifications:** none in MVP (no production email). 

## 11. Public DTO and field exposure

### Field classification (proposed)

| Field | Public | Broker (owner) | Admin | Never expose publicly |
|---|---:|---:|---:|---|
| listing id | Yes | Yes | Yes | No |
| title | Yes | Yes | Yes | No |
| description | Yes (sanitized) | Yes | Yes | No |
| property_type | Yes | Yes | Yes | No |
| transaction_type (if present) | Yes | Yes | Yes | No |
| city | Yes | Yes | Yes | No |
| area_locality | Yes | Yes | Yes | No |
| approx_map_cell / coarse map token | Yes (coarse only) | Yes | Yes | Exact coords never |
| exact address / lat / lng / exact pin | No | No by default (not stored; do not add) | No | Yes, never expose/store as public exact |
| price_minor_units | Yes (if approved) | Yes | Yes | No |
| currency_code | Yes | Yes | Yes | No |
| bedrooms/carpet/details_json selected keys | Yes (allowlisted keys only) | Yes | Yes | Raw/private keys never by default |
| published_at | Yes | Yes | Yes | No |
| expires_at | Yes or derived only | Yes | Yes | Optional; prefer derived `expired` + optional expiry date per owner |
| derived `expired` boolean | Yes | Yes | Yes | No |
| moderation_status | No (internal) / derived safe label only | Yes | Yes | Raw internal reason details not public |
| publication_status | No raw internal / derived | Yes | Yes | No |
| moderation_rejection_reason | No | Yes (owner) | Yes | Yes |
| broker_user_id | No | Yes (self context) | Yes | Yes |
| broker display/agency name | PROPOSED optional | Yes | Yes | Phone/email/address never |
| broker phone/email/office address | No | Owner only via profile API | Admin only as authorized | Yes |
| revision payload/history | No | Owner summary only (proposed) | Yes | Yes |
| internal timestamps/audit IDs | Minimal | Yes | Yes | No raw sensitive audit leakage |

**DTO rule:** public responses must be built from explicit allowlist mapper. Never return raw DB rows.

## 12. Search/filter/sort contract

### Proposed public query params (allowlisted)
- `page` (int, default 1, min 1)
- `per_page` (int, default 20, max 50)
- `q` (string, optional, max 80 chars; searches title/city/area_locality only via parameterized LIKE)
- `city` (exact normalized match)
- `area_locality` (exact normalized match)
- `property_type` (allowlisted value)
- `transaction_type` (allowlisted value; only if approved/implemented)
- `min_price`, `max_price` (integer minor units)
- `bedrooms` (small int; only if promoted to indexed column or approved JSON extraction rule)
- `min_carpet_area`, `max_carpet_area` (only if structured/indexed)
- `include_expired` (`true|false`, default per owner decision; Phase 27 default visibility suggests expired remain visible)
- `sort` allowlist: `published_at_desc` (default), `published_at_asc`, `price_asc`, `price_desc`, `expires_at_asc` (admin/broker only if needed)

### Rules
- **Default sort:** `published_at DESC, id DESC`.
- **Invalid filter behavior:** 400 with safe validation error; unknown params ignored or rejected per existing API style (recommend reject unknown for public endpoints).
- **Max lengths/bounds:** enforce server-side; cap page/per_page; reject negative prices.
- **Performance:** use existing indexes (`idx_listing_public`, `idx_listing_city_area`, `idx_listing_property_type`, `idx_listing_published_at`). Avoid JSON filtering in SQL for MVP.
- **details_json:** no SQL JSON filtering/sorting in MVP. If bedrooms/carpet/transaction type must be searchable, promote to scalar columns in a future approved migration.

## 13. Withdraw, reject and resubmit

| Scenario | Current schema support | Recommended behavior (PROPOSED — OWNER APPROVAL REQUIRED) |
|---|---|---|
| Broker withdraw before review | Yes (`publication_status='withdrawn'`) | Allow owner broker withdraw pending listing; set `publication_status='withdrawn'`; keep moderation status as-is or set policy-defined value; no public visibility. |
| Broker withdraw after approval | Yes (`publication_status='withdrawn'`) | Allow withdraw; listing disappears from public results; no row deletion; preserve history. |
| Admin rejection (initial) | Yes | Set `moderation_status='rejected'`, `publication_status='unpublished'`, reason required, decided metadata. |
| Broker correction after rejection | Partial | Allow owner to edit allowed fields and resubmit to pending review; clear rejection reason/decision fields or retain history per policy (needs explicit rule). |
| Resubmission | Yes as state transition | Move rejected/unpublished (or withdrawn if approved) to pending/unpublished after validation. |
| Existing approved content while revision pending | Yes | Keep `nivas_listing` unchanged and public. |
| Pending revision cancellation | Schema has no cancel status | **PROPOSED:** either admin/broker reject/cancel via setting revision status='rejected' with actor metadata (needs actor rule) or add `cancelled` status in future migration. MVP: do not add status; allow broker to request cancel only if modeled as rejection-withdrawal by owner-approved rule. |

## 14. Property vocabularies

No Phase 27 canonical enum list was found beyond column types/defaults. All vocabularies below are **PROPOSED — OWNER APPROVAL REQUIRED**.

| Field | Proposed canonical values (MVP) | Normalization/validation | Notes |
|---|---|---|---|
| `property_type` | `apartment`, `house`, `villa`, `plot`, `land`, `commercial`, `office`, `shop`, `warehouse`, `other` | lowercase snake_case; allowlist; max 60 | Align with frontend values before implementation |
| `transaction_type` | `sale`, `rent`, `lease` | lowercase; allowlist | **Schema gap:** no dedicated column; currently would need `details_json` or migration. Owner decision required. |
| `currency_code` | `INR` only (MVP) | uppercase ISO-4217; allowlist | Phase 27 default `INR` |
| `bedrooms` | integer 0-20 or null | integer range | If needed for search, promote to scalar column; currently only details_json candidate |
| `city` | controlled list or normalized free text (owner decision) | trim, collapse whitespace, max 100; optional canonical allowlist | Free text risks duplicates; allowlist better for search |
| `area_locality` | normalized free text initially | trim/collapse whitespace; max 150 | depends on city |
| `approx_map_cell` | coarse grid/geohash prefix token (non-reversible exact location) | regex/length/charset; max 32; never lat/lng pair | Server may generate from coarse input; do not accept exact coordinates |
| structured details_json keys | allowlist e.g. `bedrooms`, `bathrooms`, `carpet_area_sqft`, `furnishing`, `parking`, `floor`, `total_floors` | per-key type/range; reject unknown keys | Keys unresolved in Phase 27; keep minimal |

## 15. Final API contract matrix

*All endpoints are proposed for implementation phases; none registered in this phase.*

| Method | Route | Actor | Auth | Permission | Nonce | Request DTO (key fields) | Validation | DB tables | Success | Errors | Security |
|---|---|---|---:|---|---:|---|---|---|---|---|---|
| POST | `/nivas/v1/broker/listings` | Broker | Yes | `nivas_manage_own_account` + eligible broker | Yes | title, description, property_type, city, area_locality, approx_map_cell, price_minor_units?, currency_code?, details_json? | allowlist/type/length/enum/range; no owner id | `nivas_listing` | 201 `{code,message,data:{listing}}` | 400,401,403,409,429,500 | owner from auth; eligibility guard; rate limit |
| GET | `/nivas/v1/broker/listings` | Broker | Yes | `nivas_manage_own_account` + eligible broker | No | page,per_page,status? | bounds/allowlist | `nivas_listing` | 200 list | 400,401,403 | own rows only |
| GET | `/nivas/v1/broker/listings/{id}` | Broker | Yes | `nivas_manage_own_account` + eligible broker | No | id path | int>0 | `nivas_listing`, `nivas_listing_revision` | 200 detail | 401,403,404 | ownership check; 404 on non-owner |
| PATCH | `/nivas/v1/broker/listings/{id}` | Broker | Yes | `nivas_manage_own_account` + eligible broker | Yes | editable fields only | allowlist; state rules | `nivas_listing` or `nivas_listing_revision` | 200 updated/revision-created | 400,401,403,404,409 | revision-only for approved; tx |
| POST | `/nivas/v1/broker/listings/{id}/submit` | Broker | Yes | `nivas_manage_own_account` + eligible broker | Yes | optional note | state allows submit | `nivas_listing` | 200 submitted | 400,401,403,404,409 | only if draft/resubmit workflow approved |
| POST | `/nivas/v1/broker/listings/{id}/withdraw` | Broker | Yes | `nivas_manage_own_account` + eligible broker | Yes | none | owner/state | `nivas_listing` | 200 withdrawn | 400,401,403,404,409 | no delete; state transition only |
| POST | `/nivas/v1/broker/listings/{id}/renew` | Broker | Yes | `nivas_manage_own_account` + eligible broker | Yes | none | owner/eligible/approved policy | `nivas_listing` | 200 renewed | 400,401,403,404,409 | tx+FOR UPDATE; no published_at change |
| GET | `/nivas/v1/admin/listings` | Admin | Yes | `nivas_review_listings` (proposed) | No | status,page,per_page | allowlist/bounds | `nivas_listing` | 200 list | 401,403 | admin only |
| GET | `/nivas/v1/admin/listings/{id}` | Admin | Yes | `nivas_review_listings` (proposed) | No | id | int>0 | `nivas_listing`,`nivas_listing_revision` | 200 detail | 401,403,404 | admin only |
| POST | `/nivas/v1/admin/listings/{id}/approve` | Admin | Yes | `nivas_review_listings` (proposed) | Yes | optional note | pending target exists | `nivas_listing`,`nivas_listing_revision` | 200 approved | 400,401,403,404,409,500 | tx+FOR UPDATE; idempotent conflict |
| POST | `/nivas/v1/admin/listings/{id}/reject` | Admin | Yes | `nivas_review_listings` (proposed) | Yes | reason (required) | reason required; pending target | `nivas_listing`,`nivas_listing_revision` | 200 rejected | 400,401,403,404,409,500 | tx+FOR UPDATE |
| GET | `/nivas/v1/listings` | Public | No | public | No | filters/page/sort | strict whitelist/bounds | `nivas_listing`,`nivas_broker_profile` (visibility join) | 200 public list DTO | 400,429 | allowlist DTO; no private fields; exclude ineligible brokers |
| GET | `/nivas/v1/listings/{id}` | Public | No | public | No | id | int>0 | `nivas_listing`,`nivas_broker_profile` | 200 public detail DTO | 404 | return 404 for non-public/ineligible |

**Conditional endpoints:** `/submit` only if draft/resubmit workflow approved; withdraw/renew only with approved lifecycle rules. Public detail may omit expired listings only if owner overrides Phase 27 (not recommended).

## 16. Database compatibility

| Proposed behavior | Current schema support | Classification |
|---|---|---|
| Broker create pending listing | Yes | Existing schema sufficient |
| Broker list/get own listings | Yes | Existing schema sufficient |
| Admin approve/reject initial listing | Yes | Existing schema sufficient |
| Revision-only post-approval edit | Yes | Existing schema sufficient |
| One pending revision constraint | Yes | Existing schema sufficient |
| Public listing search by city/area/type/price/published_at | Mostly yes | Existing schema sufficient for indexed scalar fields |
| Public visibility excludes deactivated/ineligible broker | Yes via join to broker_profile | Code-only logic |
| Expiry derived at query time | Yes (`expires_at`) | Code-only logic |
| Renewal counter/timestamp update | Yes | Existing schema sufficient |
| Draft status | No dedicated enum | Requires schema modification OR explicit mapping rule |
| Suspended/archived listing | No | Requires schema modification |
| Revision cancel status | No dedicated enum | Requires schema modification or policy mapping |
| Transaction type as first-class searchable field | No dedicated column | Requires schema modification or details_json convention (not index-friendly) |
| Bedrooms/carpet searchable/filterable with index | No scalar columns | Requires schema modification or limited JSON strategy |
| Renewal history/audit table | No | Requires new table (deferred) |
| Admin listing-review dedicated capability | No capability in code | Code/config change only (no DB migration) |

## 17. Owner decision checklist

1. **Draft vs immediate submission** — **PROPOSED — OWNER APPROVAL REQUIRED**
   - Recommended: Immediate submission (Option B).
   - Alternative: Draft then submit (Option A).
   - Business impact: faster MVP vs better broker UX.
   - Schema impact: none for B; mapping/schema decision for A.
   - Dependency: create/submit endpoint shape.

2. **Revision-only vs direct editing for approved listings** — **PROPOSED — OWNER APPROVAL REQUIRED**
   - Recommended: Revision-only (Option A).
   - Alternative: Direct edit (Option B).
   - Business impact: moderation/integrity/trust vs speed.
   - Schema impact: none for A (existing revision table).
   - Dependency: PATCH behavior, admin review queue.

3. **Lifecycle and withdraw/resubmit behavior** — **PROPOSED — OWNER APPROVAL REQUIRED**
   - Recommended: allow withdraw (set withdrawn), allow resubmit from rejected by controlled transition to pending; no delete.
   - Alternative: no withdraw or no resubmit.
   - Business impact: broker control and recovery.
   - Schema impact: none for basic withdraw/resubmit mapping; extra states need migration.
   - Dependency: state matrix and endpoint set.

4. **Expired listing public behavior** — **PROPOSED — OWNER APPROVAL REQUIRED**
   - Recommended: keep visible in public list/detail with `expired=true` label; disable inquiry (matches Phase 27).
   - Alternative: hide expired from search but keep direct detail.
   - Business impact: discoverability vs freshness.
   - Schema impact: none.
   - Dependency: public DTO/filter defaults.

5. **Renewal rules** — **PROPOSED — OWNER APPROVAL REQUIRED**
   - Recommended: active extends from `expires_at`; expired extends from now; no admin review; no schema-stored subscription checks in MVP.
   - Alternative: always extend from now; require admin review; max/cooldown.
   - Business impact: fairness/monetization/control.
   - Schema impact: none for basic renewal; history/subscription needs schema/business rules.
   - Dependency: Phase 27 deferred subscription/payment decision.

6. **Broker eligibility and listing visibility** — **PROPOSED — OWNER APPROVAL REQUIRED**
   - Recommended: same strict eligibility for all broker listing mutations; public queries require broker active+verified (and email verified) eligibility.
   - Alternative: allow ineligible brokers to view own listings read-only.
   - Business impact: security consistency vs support UX.
   - Schema impact: none.
   - Dependency: auth/profile guard reuse.

7. **Admin capability** — **PROPOSED — OWNER APPROVAL REQUIRED**
   - Recommended: dedicated `nivas_review_listings` (least privilege).
   - Alternative: reuse `nivas_manage_platform`.
   - Business impact: role separation.
   - Schema impact: none; code/config change only.
   - Dependency: admin controller permission callbacks.

8. **Public DTO fields** — **PROPOSED — OWNER APPROVAL REQUIRED**
   - Recommended: expose only allowlisted listing fields + derived expired + coarse location; no broker contact/IDs; optional broker display name only if approved.
   - Alternative: expose broker display name/agency.
   - Business impact: privacy/trust vs marketplace transparency.
   - Schema impact: none.
   - Dependency: frontend listing card/detail needs.

9. **Search/filter/sort** — **PROPOSED — OWNER APPROVAL REQUIRED**
   - Recommended: scalar indexed filters only (city/area/property_type/price/published_at) + bounded pagination; no JSON SQL filters in MVP.
   - Alternative: add transaction_type/bedrooms/carpet as searchable columns (requires migration).
   - Business impact: MVP speed vs richer search.
   - Schema impact: possible migration for new scalar columns/indexes.
   - Dependency: frontend search UI and data model.

10. **Property vocabularies** — **PROPOSED — OWNER APPROVAL REQUIRED**
   - Recommended: small controlled allowlists for property_type/transaction_type/currency (`INR`), normalized city/area text, strict approx_map_cell format, allowlisted details_json keys.
   - Alternative: free-text fields.
   - Business impact: data quality/searchability.
   - Schema impact: none for validation-only; enums/columns may need migration later.
   - Dependency: frontend forms and migration 38.2+ if schema changes chosen.

## 18. Implementation dependencies

- Owner approval of checklist items above (especially 1,2,4,5,7,8,9).
- Confirmation that `transaction_type`/bedrooms/carpet are required for MVP search (drives schema decision).
- Reuse existing broker eligibility guard and nonce/capability patterns.
- If new admin capability chosen: update capability registration code (implementation phase) and decide role grants.
- No migration unless owner approves a schema delta; if approved, follow 0.3.0-style idempotent/recoverable migration pattern and MySQL 5.7.24 rules.

## 19. Files inspected

- `backend/docs/phase-27-database-schema-design.md` (lifecycle, deactivation, inquiry, privacy, unresolved decisions)
- `backend/docs/phase-36-broker-management-api-design.md` (broker contracts/capabilities)
- `backend/docs/phase-37-4-broker-management-final-integration-acceptance-report.md` (acceptance/binding rules)
- `backend/docs/phase-38-1-listing-management-api-architecture-design.md`
- `backend/wordpress/wp-content/plugins/nivas-marketplace/includes/Database/Migration_0_1_0.php`
- `backend/wordpress/wp-content/plugins/nivas-marketplace/includes/Database/Migration_0_2_0.php`
- `backend/wordpress/wp-content/plugins/nivas-marketplace/includes/Database/Migration_0_3_0.php`
- `backend/wordpress/wp-content/plugins/nivas-marketplace/includes/Database/Migrations.php`
- `backend/wordpress/wp-content/plugins/nivas-marketplace/includes/Database/Connection.php`
- `backend/wordpress/wp-content/plugins/nivas-marketplace/includes/Database/DedicatedWpdb.php`
- `backend/wordpress/wp-content/plugins/nivas-marketplace/includes/Database/Repository.php`
- `backend/wordpress/wp-content/plugins/nivas-marketplace/includes/Database/SchemaInspector.php`
- `backend/wordpress/wp-content/plugins/nivas-marketplace/includes/REST/RestRegistrar.php`
- `backend/wordpress/wp-content/plugins/nivas-marketplace/includes/REST/AbstractController.php`
- `backend/wordpress/wp-content/plugins/nivas-marketplace/includes/REST/AdminBrokerReviewController.php`
- `backend/wordpress/wp-content/plugins/nivas-marketplace/includes/Services/BrokerAccountService.php` (eligibility/guard patterns)
- `backend/wordpress/wp-content/plugins/nivas-marketplace/includes/Config/Capabilities.php`
- `backend/wordpress/wp-content/plugins/nivas-marketplace/includes/Repositories/BrokerProfileRepository.php`
- `backend/wordpress/wp-content/plugins/nivas-marketplace/tests/fixtures/expected-schema-0.3.0.php` (partial)

## 20. Explicit limitations

- Documentation-only. No endpoint implementation, no PHP/React/wp-config/core changes.
- No DB DDL, no migration creation/execution, no schema changes, no data modification.
- No production email/SMS/OTP/WhatsApp/voice OTP.
- No Hostinger access/deployment.
- Proposed rules/contracts are **not approved** unless owner explicitly approves them.
- Phase 38.3 implementation not started.
- Dirty Git worktree preserved; no git commit/push/reset/clean/stash/checkout.
