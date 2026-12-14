# SPEC-002: Restaurant onboarding, profile, hours, images, menus, and public discovery

> **Implements:** FR-003, FR-004, FR-005, FR-006, FR-007, FR-008 (opening hours only), FR-018, FR-020, FR-021, FR-022, NFR-008, NFR-010; Phase 3 part of NFR-001 and NFR-005
> **Decisions:** D-003, D-007, D-008 (dev/test storage), D-010, D-011, D-013, D-014 (`docs/PHASE-0-AUDIT.md` §4)
> **Author / role:** Claude (Opus 5.5) / architect
> **Status:** Approved (written under the owner's instruction of 2026-12-14 to specify Phase 3) and §9.1 choices approved by the owner on 2026-12-14
> **Last Updated:** 2026-12-14 (implemented in CHORE-007; §4 updated to the applied V3 schema)

---

## 1. Summary

A restaurant owner creates restaurants and edits their profile, location, cuisines, weekly opening hours, date exceptions, photos and menu. A new restaurant stays private until the owner submits it and an administrator approves it. Administrators can reject a restaurant with a reason, suspend it, reinstate it, and manage cuisine categories. Anyone can list, search, filter and open approved restaurants. Every owner request is checked against the owner's restaurant membership on the server. Sensitive changes are written to an append-only audit log.

Phase 3 is API-only. The owner, admin and customer screens are Phases 5–7 (CHORE-009). Booking rules (D-002), tables and availability are Phase 4 (FR-008 remainder, FR-009 onward).

## 2. Design

### 2.1 Backend modules (`com.restaurantbooking.api`)

| Package | Contents |
|---|---|
| `restaurant.domain` | `Restaurant`, `RestaurantStatus`, `RestaurantMembership`, `MembershipRole`, `Province`, `Cuisine`, `WeeklyHours`, `OpeningInterval`, `OpeningException`, `Slugs`, `TimeZones` |
| `restaurant.infrastructure` | repositories for the entities above |
| `restaurant.application` | `OwnerRestaurantService`, `RestaurantAccess` (membership check), `ModerationService`, `CuisineService`, `OpeningHoursService`, `PublicRestaurantQuery` |
| `restaurant.api` | `OwnerRestaurantController`, `OwnerHoursController`, `AdminRestaurantController`, `AdminCuisineController`, `PublicRestaurantController`, `PublicCuisineController`, DTO records |
| `menu.*` | `MenuSection`, `MenuItem`, `Money`; `OwnerMenuController`; public menu read |
| `media.*` | `RestaurantImage`, `ImageTypeDetector`, `ImageStorage` (interface), `LocalDiskImageStorage`, `OwnerImageController`, `MediaController` |
| `audit.*` | `AuditEvent`, `AuditAction`, `AuditLog` (writes in the caller's transaction), `AdminAuditController` |

Entities stay inside `application`; controllers exchange records only (same rule as SPEC-001).

### 2.2 Tenant isolation (FR-006, NFR-001)

- Every `/api/v1/owner/restaurants/{restaurantId}/**` request goes through `RestaurantAccess.requireOwned(restaurantId, principal)`. It loads the restaurant only with a join on `restaurant_memberships` for the token's `sub`.
- If there is no membership, the response is `404 NOT_FOUND`, exactly as for a restaurant that does not exist. This avoids revealing which restaurant ids exist. Nothing changes and no audit event is written.
- Child resources (menu sections, items, images, exceptions) are loaded by `(restaurant_id, child_id)`. A child id from another restaurant returns `404` even under the caller's own restaurant path.
- The browser never sends an owner id or a status. Request records do not contain those fields, so `fail-on-unknown-properties` rejects them with `400 MALFORMED_REQUEST`.
- Role rules from SPEC-001 §2.9 still apply first: `/owner/**` requires `RESTAURANT_OWNER`, `/admin/**` requires `ADMIN`. An administrator has no owner access.

### 2.3 Listing lifecycle (FR-020, D-003)

```
DRAFT ──submit(owner)──▶ PENDING_REVIEW ──approve(admin)──▶ APPROVED ──suspend(admin, reason)──▶ SUSPENDED
                              │                                ▲                                    │
                              └──reject(admin, reason)──▶ REJECTED        └──────reinstate(admin)────┘
                                                             │
                                                             └──submit(owner)──▶ PENDING_REVIEW
```

| From | Action | Actor | To | Extra |
|---|---|---|---|---|
| `DRAFT`, `REJECTED` | submit | owner (member) | `PENDING_REVIEW` | profile must be complete (§2.4); clears `rejection_reason` |
| `PENDING_REVIEW` | approve | admin | `APPROVED` | sets `approved_at` the first time |
| `PENDING_REVIEW` | reject | admin | `REJECTED` | `reason` 1–500 chars, shown to the owner |
| `APPROVED` | suspend | admin | `SUSPENDED` | `reason` 1–500 chars, shown to the owner |
| `SUSPENDED` | reinstate | admin | `APPROVED` | — |

- Any other combination returns `409 INVALID_STATUS_TRANSITION`.
- Public endpoints show `APPROVED` restaurants only.
- The owner may edit the profile, hours, images and menu in every status. Edits to an `APPROVED` restaurant are public at once, with no new review (§9.1 choice 1).
- `restaurants.version` provides optimistic locking. When two transitions race, one succeeds and the other gets `409 CONCURRENT_MODIFICATION`.

### 2.4 Profile, location, cuisines (FR-007, FR-022, D-014)

| Field | Rule |
|---|---|
| `name` | 2–120 characters after trimming |
| `slug` | optional on create (generated from `name`); `^[a-z0-9]+(-[a-z0-9]+)*$`, 3–80; unique, case-insensitive → `409 SLUG_TAKEN` |
| `description` | 0–2000 characters |
| `phone` | the profile phone rule from SPEC-001 (`/me`) |
| `website` | optional; absolute `http`/`https` URL, ≤ 200 chars |
| `priceLevel` | integer 1–4 |
| `timeZone` | IANA region id from `ZoneId.getAvailableZoneIds()` containing `/` (rejects `UTC+7`, `GMT`); default `Asia/Phnom_Penh` |
| `address.line` | 1–200 characters |
| `address.locality` | optional district/khan/town, ≤ 100 |
| `address.province` | one of the 25 ISO 3166-2:KH codes (`KH-1` … `KH-25`; `KH-12` Phnom Penh), held in the `Province` enum with English names. Khmer names come from the Phase 5 catalogs |
| `address.latitude`, `address.longitude` | optional, set together; −90…90 and −180…180, at most 6 decimals |
| `cuisineIds` | 0–5 distinct ids of existing cuisines; an unknown id gives `400` |

- **Slug generation:** lowercase the name; turn ASCII letters and digits into slug characters; collapse everything else into `-`. If the result is shorter than 3 characters (for example a name written only in Khmer), use `restaurant`. On collision, append `-2`, `-3`, and so on.
- **Submission completeness:** `name`, `phone`, `address.line`, `address.province`, at least one cuisine, and at least one weekly opening interval are required. Otherwise the response is `422 PROFILE_INCOMPLETE` with `errors[]` naming each missing field.
- **Cuisines (admin):** `nameEn` 1–60 and `nameKm` 1–60, each unique case-insensitively (`409 CUISINE_NAME_TAKEN`). The slug is generated from `nameEn` and does not change on rename. Deleting a cuisine that any restaurant uses returns `409 CUISINE_IN_USE`. There is no seed data; administrators create the list. Khmer names are entered by an administrator.

### 2.5 Opening hours (FR-008 part, D-011)

- **Weekly hours:** up to 3 intervals per ISO weekday (1 = Monday … 7 = Sunday), as local `HH:mm` times in the restaurant's `timeZone`.
  - If `closes` is earlier than `opens`, the interval ends the next day (overnight).
  - `opens == closes` is invalid.
  - Intervals must not overlap on the weekly circle. That includes an overnight interval running into the next day's first interval, and Sunday running into Monday.
  - The owner replaces the whole week in one request.
- **Exceptions:** one per local date. Each is either `closed: true` or a list of 1–3 intervals with the same rules.
  - The date must be today or later in the restaurant's time zone, and at most 365 days ahead.
  - An exception replaces the weekly hours for that date.
  - An overnight interval belongs to the date it starts on. Its continuation past midnight is added to the next day's hours as a union; overlap is not checked across days.
- Converting local times to instants (DST gaps and overlaps) is part of the Phase 4 availability SPEC (NFR-003). This SPEC stores local times plus the zone and does not convert them.
- Public detail returns the weekly hours and the exceptions from today through the next 60 days (D-002 horizon).

### 2.6 Images (FR-021, D-008)

- **Upload:** `multipart/form-data` with `file` and `altText` (1–200 characters, required for accessibility).
- **Type:** decided only from the file's leading bytes (`ImageTypeDetector`): JPEG `FF D8 FF`, PNG `89 50 4E 47 0D 0A 1A 0A`, WebP `RIFF????WEBP`. The client's content type and file name are ignored. Anything else returns `415 UNSUPPORTED_MEDIA_TYPE`, and no row or file is stored.
- **Limits:** at most 5 MB per file (`413 PAYLOAD_TOO_LARGE` via `spring.servlet.multipart.max-file-size=5MB`) and at most 20 images per restaurant (`409 IMAGE_LIMIT_REACHED`). The count is checked while holding `SELECT … FOR UPDATE` on the restaurant row, so concurrent uploads cannot exceed it.
- **Storage:** `ImageStorage` stores bytes under the key `<uuid>.<jpg|png|webp>`. `LocalDiskImageStorage` writes to `APP_MEDIA_DIR` (default `./var/media`; Compose mounts a volume there).
  - The file is written before the database insert and deleted if the transaction rolls back.
  - On image removal, the file is deleted after commit.
  - Leftover orphan files are acceptable. The production provider follows in Phase 9 (D-008).
- **Serving:** `GET /api/v1/media/{key}` is public. The response uses the stored content type and sets `X-Content-Type-Options: nosniff`, `Cache-Control: public, max-age=31536000, immutable` and `Content-Disposition: inline`.
  - An unknown key, or a key not matching `^[0-9a-f-]{36}\.(jpg|png|webp)$`, returns `404`. No path is ever built from user input other than a matching key.
  - Images of restaurants that are not public can be reached by anyone who knows the random key (§9.1 choice 3).
- **Ordering and cover:** images have a `position`. The first upload becomes the cover. Exactly one cover per restaurant is enforced by a partial unique index. When the cover is removed, the image with the lowest position becomes the cover.
- **Metadata:** EXIF metadata is not stripped in Phase 3; this is listed for Phase 8 hardening (§7).

### 2.7 Menus and money (FR-018, NFR-010)

- **Structure:** one menu per restaurant, made of sections (name 1–80, description ≤ 300, visible flag) that hold items (name 1–120, description ≤ 500, price, visible flag). Each has a `position`.
- **Limits:** 30 sections and 300 items per restaurant (`409 MENU_LIMIT_REACHED`), checked under the restaurant row lock.
- **Money on the API:** `{"amount": "12.50", "currency": "USD"}`.
  - `amount` is a JSON **string** matching `^\d{1,8}(\.\d{1,2})?$`, so values never pass through binary floating point. A JSON number, a negative value, an exponent, or more than 2 decimals returns `400`.
  - `currency` must be `USD`; it is ISO 4217 and the only currency allowed for now.
  - Responses always give 2 decimals (`"12.5"` comes back as `"12.50"`).
- **Money in the database:** `numeric(10,2)` plus `currency varchar(3)` with a `CHECK` that it equals `USD`.
- **Reorder:** an endpoint receives the complete ordered id list. It must be an exact permutation of the current ids, or the response is `400`.
- **Moving and deleting:** an item can move to another section of the same restaurant (`sectionId` in PATCH); it goes to the end of that section. Deleting a section deletes its items.
- **Public menu:** only visible sections and, inside them, only visible items. The menu is for display only; there is no ordering or payment.

### 2.8 Public discovery (FR-003, FR-004, FR-005, D-013)

- **List and search:** `GET /api/v1/restaurants` takes these query parameters:
  - `q`: 1–100 characters. A case-insensitive substring match on `name` or `description`, using `ILIKE` with `%`, `_` and `\` escaped, backed by `pg_trgm` GIN indexes.
  - `cuisine`: a cuisine slug. A well-formed slug that does not exist gives an empty result.
  - `province`: a province code (`KH-n`).
  - `priceLevel`: one or more values from 1 to 4, comma-separated, matched with OR.
  - `sort`: `name` (the default; case-insensitive, then id) or `newest` (`approved_at` descending, then id).
  - `page`: 0 or more (default 0). `size`: 1–100 (default 20).
  - Different filters combine with AND.
  - An unknown parameter, invalid value or repeated scalar parameter returns `400 VALIDATION_FAILED`.
  - `partySize` (D-013) is added by the Phase 4 SPEC, because it depends on tables and booking rules.
- **Detail:** `GET /api/v1/restaurants/{slug}` returns `APPROVED` restaurants only. A restaurant in any other status, or an unknown slug, gets an identical `404 NOT_FOUND` body.
- **Public menu:** `GET /api/v1/restaurants/{slug}/menu`, with the same visibility rule.
- **Response contents:** public responses never include status, rejection or suspension reasons, memberships, owner ids or emails, version or audit data. Allowed fields are listed explicitly in §3.4.

### 2.9 Audit log (NFR-008)

- **Table:** `audit_events(id, occurred_at, actor_user_id, actor_role, action, target_type, target_id, restaurant_id, details jsonb)`.
- **Write path:** events are inserted by `AuditLog.record(...)` in the same transaction as the change, so if the change rolls back, its audit event is gone too.
- **Actions:**
  - `RESTAURANT_CREATED`, `RESTAURANT_UPDATED`, `RESTAURANT_SUBMITTED`, `RESTAURANT_APPROVED`, `RESTAURANT_REJECTED`, `RESTAURANT_SUSPENDED`, `RESTAURANT_REINSTATED`
  - `HOURS_UPDATED`, `HOURS_EXCEPTION_SET`, `HOURS_EXCEPTION_DELETED`
  - `IMAGE_ADDED`, `IMAGE_UPDATED`, `IMAGE_REMOVED`, `IMAGES_REORDERED`, `IMAGE_COVER_SET`
  - `MENU_SECTION_CREATED`/`UPDATED`/`DELETED`, `MENU_ITEM_CREATED`/`UPDATED`/`DELETED`, `MENU_REORDERED`
  - `CUISINE_CREATED`, `CUISINE_UPDATED`, `CUISINE_DELETED`
- **`details`:** holds changed field **names** and reasons only. Field values that may be personal data (phone, website, descriptions), emails, tokens and file bytes are never recorded.
- **Append-only:** a database trigger raises an error on `UPDATE` or `DELETE` of `audit_events`.
- **Review:** administrators read events with `GET /api/v1/admin/audit-events?restaurantId=&action=&page=&size=` (newest first).

## 3. Interfaces

All under `/api/v1`. JSON unless stated. Errors use Problem Details (SPEC-001 §2.10). Paginated responses: `{"items": [...], "page": 0, "size": 20, "totalElements": 42, "totalPages": 3}`.

### 3.1 Owner (`RESTAURANT_OWNER`, member of the restaurant)

| Method | Path | Body → response |
|---|---|---|
| GET | `/owner/restaurants` | → `OwnerRestaurantSummary[]` (own only, newest first) |
| POST | `/owner/restaurants` | `RestaurantProfileInput` → `201 OwnerRestaurant` (`DRAFT`), `Location` header |
| GET | `/owner/restaurants/{id}` | → `OwnerRestaurant` |
| PATCH | `/owner/restaurants/{id}` | partial `RestaurantProfileInput` (absent = unchanged; `null` clears an optional field) → `OwnerRestaurant` |
| POST | `/owner/restaurants/{id}/submit` | — → `OwnerRestaurant` (`PENDING_REVIEW`) |
| GET / PUT | `/owner/restaurants/{id}/hours` | `{"weekly": [{"day": 1, "opens": "11:00", "closes": "14:30"}, ...]}` |
| GET | `/owner/restaurants/{id}/hours/exceptions` | → exceptions from today on |
| PUT / DELETE | `/owner/restaurants/{id}/hours/exceptions/{date}` | `{"closed": false, "intervals": [...], "note": "Khmer New Year"}` → exception / `204` |
| GET | `/owner/restaurants/{id}/images` | → `Image[]` |
| POST | `/owner/restaurants/{id}/images` | multipart `file`, `altText` → `201 Image` |
| PATCH / DELETE | `/owner/restaurants/{id}/images/{imageId}` | `{"altText": "..."}` → `Image` / `204` |
| PUT | `/owner/restaurants/{id}/images/order` | `{"ids": [...]}` → `Image[]` |
| POST | `/owner/restaurants/{id}/images/{imageId}/cover` | → `Image[]` |
| GET | `/owner/restaurants/{id}/menu` | → `OwnerMenu` (hidden included) |
| POST | `/owner/restaurants/{id}/menu/sections` | `{"name", "description", "visible"}` → `201 Section` |
| PATCH / DELETE | `/owner/restaurants/{id}/menu/sections/{sectionId}` | → `Section` / `204` |
| PUT | `/owner/restaurants/{id}/menu/sections/order` | `{"ids": [...]}` |
| POST | `/owner/restaurants/{id}/menu/sections/{sectionId}/items` | `{"name", "description", "price": {"amount", "currency"}, "visible"}` → `201 Item` |
| PATCH / DELETE | `/owner/restaurants/{id}/menu/items/{itemId}` | adds optional `sectionId` → `Item` / `204` |
| PUT | `/owner/restaurants/{id}/menu/sections/{sectionId}/items/order` | `{"ids": [...]}` |

`OwnerRestaurant` = all profile fields + `id`, `status`, `statusReason` (rejection/suspension reason or `null`), `cuisines`, `coverImage`, `createdAt`, `updatedAt`.

### 3.2 Admin (`ADMIN`)

| Method | Path | Body → response |
|---|---|---|
| GET | `/admin/restaurants?status=&q=&page=&size=` | → page of `AdminRestaurantSummary` (includes owner display names and emails) |
| GET | `/admin/restaurants/{id}` | → `AdminRestaurant` (full profile, status, reason, owners) |
| POST | `/admin/restaurants/{id}/approve` · `/reinstate` | — → `AdminRestaurant` |
| POST | `/admin/restaurants/{id}/reject` · `/suspend` | `{"reason": "..."}` → `AdminRestaurant` |
| GET / POST | `/admin/cuisines` | `{"nameEn", "nameKm"}` → `201 Cuisine` |
| PATCH / DELETE | `/admin/cuisines/{id}` | → `Cuisine` / `204` |
| GET | `/admin/audit-events?restaurantId=&action=&page=&size=` | → page of `AuditEvent` |

### 3.3 Public (no authentication)

| Method | Path | Response |
|---|---|---|
| GET | `/restaurants?q=&cuisine=&province=&priceLevel=&sort=&page=&size=` | page of `RestaurantSummary` |
| GET | `/restaurants/{slug}` | `RestaurantDetail` |
| GET | `/restaurants/{slug}/menu` | `PublicMenu` |
| GET | `/cuisines` | `Cuisine[]` sorted by `nameEn` |
| GET | `/media/{key}` | image bytes |

Security config adds `permitAll` for `GET /api/v1/restaurants/**`, `GET /api/v1/cuisines`, `GET /api/v1/media/**`.

### 3.4 Public shapes (exact key sets; tests assert them)

```json
// RestaurantSummary
{ "id": "uuid", "slug": "sovann-kitchen", "name": "Sovann Kitchen", "priceLevel": 3,
  "province": { "code": "KH-12", "name": "Phnom Penh" }, "locality": "Daun Penh",
  "cuisines": [{ "id": "uuid", "slug": "khmer", "nameEn": "Khmer", "nameKm": "ខ្មែរ" }],
  "coverImage": { "url": "/api/v1/media/<key>", "altText": "Dining room" } }

// RestaurantDetail = RestaurantSummary keys +
{ "description": "...", "phone": "+85512345678", "website": "https://...", "timeZone": "Asia/Phnom_Penh",
  "address": { "line": "12 Street 240", "locality": "Daun Penh",
               "province": { "code": "KH-12", "name": "Phnom Penh" }, "latitude": 11.5564, "longitude": 104.9282 },
  "images": [{ "url": "...", "altText": "...", "cover": true }],
  "openingHours": { "weekly": [{ "day": 1, "opens": "11:00", "closes": "14:30" }],
                    "exceptions": [{ "date": "2027-04-14", "closed": true, "intervals": [], "note": "Khmer New Year" }] } }

// PublicMenu
{ "sections": [{ "id": "uuid", "name": "Starters", "description": "...",
                 "items": [{ "id": "uuid", "name": "Fish amok", "description": "...", "price": { "amount": "8.50", "currency": "USD" } }] }] }
```

New error codes: `INVALID_STATUS_TRANSITION` (409), `CONCURRENT_MODIFICATION` (409), `SLUG_TAKEN` (409), `CUISINE_NAME_TAKEN` (409), `CUISINE_IN_USE` (409), `IMAGE_LIMIT_REACHED` (409), `MENU_LIMIT_REACHED` (409), `PROFILE_INCOMPLETE` (422), `PAYLOAD_TOO_LARGE` (413). `UNSUPPORTED_MEDIA_TYPE` (415) exists already.

## 4. Data Changes

Flyway `V3__restaurants.sql` (new; V1 and V2 unchanged):

| Table | Key columns and constraints |
|---|---|
| `restaurants` | `id uuid pk`, `slug varchar(80)` unique on `lower(slug)`, `name varchar(120)`, `description varchar(2000)`, `phone varchar(20)`, `website varchar(200)`, `price_level smallint check 1–4`, `time_zone varchar(64) not null`, `address_line varchar(200)`, `locality varchar(100)`, `province varchar(5) check ~ '^KH-([1-9]|1[0-9]|2[0-5])$'`, `latitude numeric(8,6)`, `longitude numeric(9,6)` (both null or both set, ranges checked), `status varchar(20) check in (…)`, `status_reason varchar(500)`, `approved_at timestamptz`, `version bigint`, `created_at`, `updated_at` (`timestamptz`, UTC). GIN `gin_trgm_ops` indexes on `lower(name)` and `lower(description)`; index on `(status, approved_at)` |
| `restaurant_memberships` | `id`, `user_id → users`, `restaurant_id → restaurants`, `role varchar(20) check = 'OWNER'`, `created_at`; unique `(user_id, restaurant_id)`; index on `restaurant_id` |
| `cuisines` | `id`, `slug varchar(60)` unique, `name_en varchar(60)`, `name_km varchar(60)`; unique on `lower(name_en)` and `lower(name_km)` |
| `restaurant_cuisines` | `(restaurant_id → restaurants on delete cascade, cuisine_id → cuisines on delete restrict)` pk |
| `opening_hours` | `restaurant_id`, `day_of_week smallint check 1–7`, `opens_at time`, `closes_at time`, check `opens_at <> closes_at` (no id: the week is replaced as a whole) |
| `opening_exceptions` | `id`, `restaurant_id`, `local_date date`, `closed boolean`, `note varchar(100)`; unique `(restaurant_id, local_date)` |
| `opening_exception_intervals` | `exception_id → opening_exceptions on delete cascade`, `opens_at`, `closes_at` (no id: replaced with the exception) |
| `restaurant_images` | `id`, `restaurant_id`, `storage_key varchar(64)` unique, `content_type varchar(20)`, `byte_size integer check 1–5242880`, `alt_text varchar(200)`, `position integer`, `is_cover boolean`, `created_at`; partial unique index `(restaurant_id) where is_cover` |
| `menu_sections` | `id`, `restaurant_id`, `name varchar(80)`, `description varchar(300)`, `position`, `visible` |
| `menu_items` | `id`, `restaurant_id`, `section_id → menu_sections on delete cascade`, `name varchar(120)`, `description varchar(500)`, `price_amount numeric(10,2) check >= 0`, `price_currency varchar(3) check = 'USD'`, `position`, `visible` |
| `audit_events` | `id`, `occurred_at timestamptz`, `actor_user_id → users`, `actor_role varchar(20)`, `action varchar(40)`, `target_type varchar(30)`, `target_id uuid`, `restaurant_id uuid` (no FK, so restaurants stay deletable in future), `details jsonb`; index on `(restaurant_id, occurred_at desc)`; `BEFORE UPDATE OR DELETE` trigger raising an exception |

`restaurant_id` columns carry an FK to `restaurants` and an index. `pg_trgm` is already enabled by V1. Docker Compose gets a named volume for `APP_MEDIA_DIR`.

## 5. Edge Cases & Error Handling

| Case | Expected behaviour |
|---|---|
| Owner B calls any endpoint for owner A's restaurant | `404 NOT_FOUND`; no change, no audit event |
| Owner uses a menu item or image id from another restaurant under their own restaurant path | `404` |
| Body contains `status`, `ownerId`, `id` or `version` | `400 MALFORMED_REQUEST`; nothing changes |
| Submit with no cuisine and no hours | `422 PROFILE_INCOMPLETE`, `errors` lists `cuisineIds` and `hours` |
| Approve a `DRAFT`, suspend a `PENDING_REVIEW` restaurant, submit an `APPROVED` one | `409 INVALID_STATUS_TRANSITION` |
| Reject or suspend with no or blank reason | `400 VALIDATION_FAILED` |
| Admin approves and rejects the same restaurant at the same moment | one `200`, one `409 CONCURRENT_MODIFICATION` |
| Slug equal to an existing one in different case | `409 SLUG_TAKEN` |
| Name `ម្ហូបខ្មែរ` with no slug given | slug `restaurant` (or `restaurant-2`, …) |
| `timeZone` `UTC+7`, `Asia/Nowhere` | `400` on `timeZone` |
| `province` `KH-26`, `kh-12` | `400` on `address.province` |
| Only `latitude` given | `400` |
| Weekly `22:00–02:00` Saturday and `01:00–10:00` Sunday | `400`: overlap across midnight |
| Weekly `22:00–02:00` Sunday and `01:00–…` Monday | `400`: overlap across the week boundary |
| Exception date yesterday (restaurant local) | `400` |
| File named `photo.jpg` sent as `image/jpeg` whose bytes are HTML, SVG or PDF | `415`; no row, no file on disk |
| 5 MB + 1 byte | `413 PAYLOAD_TOO_LARGE` |
| 21st image, or 3 parallel uploads at 19 images | `409 IMAGE_LIMIT_REACHED`; never more than 20 stored |
| Remove the cover image | the image with the lowest position becomes the cover |
| `GET /media/../../etc/passwd` or a key with a different pattern | `404` |
| Reorder list missing an id, with a duplicate, or with a foreign id | `400` |
| Price `12.5` as a JSON number, `"-1"`, `"1.005"`, `"1e3"`, currency `"usd"` or `"KHR"` | `400` on the field |
| Price `"0"` | allowed; returned as `"0.00"` |
| Hidden section containing visible items | none of its items appear publicly |
| Search `q=50%` | `%` matched literally |
| `size=101`, `page=-1`, `sort=rating`, `priceLevel=5`, `foo=1`, `q` with 101 characters | `400 VALIDATION_FAILED` |
| Detail of a `SUSPENDED` restaurant vs an unknown slug | identical `404` bodies |
| Deleting a cuisine used by a `DRAFT` restaurant | `409 CUISINE_IN_USE` |
| Writing to `audit_events` with `UPDATE` or `DELETE` (SQL) | database raises an error |

## 6. Acceptance Criteria → Test Cases

| Criterion (Given / When / Then) | TC ID | Type |
|---|---|---|
| FR-020: owner creates a restaurant; it is `DRAFT`, owned by them, and audited | TC-037 | integration |
| FR-020: incomplete restaurant cannot be submitted | TC-038 | integration |
| FR-020: Given a restaurant in `PENDING_REVIEW`, when customers browse, then it is not returned; once approved it is returned; suspension hides it again | TC-039 | integration |
| FR-020: invalid transitions rejected; rejection reason visible to owner; resubmission allowed | TC-040 | integration |
| FR-020, NFR-001: only admins moderate; admins have no owner access | TC-041 | integration |
| FR-020: concurrent moderation has one winner | TC-042 | integration |
| FR-007: Given an authorized owner, when valid profile changes are saved, then the public profile shows them | TC-043 | integration |
| FR-007, NFR-005: invalid profile input rejected with field errors; slug conflict; mass-assignment refused | TC-044 | integration |
| FR-006, NFR-001: Given owner A is not assigned to restaurant B, when A reads or changes B's data on any owner endpoint, then the request is denied and nothing changes | TC-045 | integration |
| FR-006, NFR-001: owner list shows only assigned restaurants | TC-046 | integration |
| FR-022: admin manages cuisines; duplicates and in-use deletion refused; non-admins denied | TC-047 | integration |
| FR-022: owner may assign only existing cuisines, at most 5 | TC-048 | integration |
| FR-022, FR-004: Given restaurants tagged "Khmer" and "Italian", when filtering by "Khmer", then only public "Khmer" restaurants return | TC-049 | integration |
| FR-003: Given a suspended restaurant, when customers browse, then it is not returned; pagination and sorting work | TC-050 | integration |
| FR-003, FR-004, NFR-005: invalid pagination, sort, filter or unknown parameter rejected | TC-051 | integration |
| FR-004: text search and province/price filters return only matching public restaurants | TC-052 | integration |
| FR-005: public detail returns profile, location, hours, images, cuisines and no private data | TC-053 | integration |
| FR-005: Given a non-public restaurant, when its details are requested, then the response is a non-disclosing 404 | TC-054 | integration |
| FR-008 (hours), D-011: weekly hours saved and validated, including overnight and overlap | TC-055 | integration |
| FR-008 (hours), D-011: date exceptions (closed and special hours) | TC-056 | integration |
| FR-008 (hours): interval overlap rules on the weekly circle | TC-057 | unit |
| FR-007: slug generation and time-zone validation | TC-058 | unit |
| FR-018: menu sections and items created, updated, reordered, moved and deleted | TC-059 | integration |
| FR-018: Given an owner hides a menu item, when a customer views the menu, then the item is not returned | TC-060 | integration |
| NFR-010, FR-018: prices stored exactly as decimals with USD; invalid amounts rejected | TC-061 | integration |
| NFR-010: money parsing and formatting | TC-062 | unit |
| FR-021: owner uploads JPEG/PNG/WebP; the image is served with safe headers | TC-063 | integration |
| FR-021: Given a file whose content is not a supported image type, when uploaded, then it is rejected and nothing is stored | TC-064 | integration |
| FR-021: size and count limits; alt text required | TC-065 | integration |
| FR-021: reorder, cover and removal | TC-066 | integration |
| FR-021: image type detected from content | TC-067 | unit |
| NFR-008: sensitive actions record actor, action, target and time without personal data; audit log is append-only and admin-only | TC-068 | integration |
| FR-021: concurrent uploads cannot exceed the image limit | TC-069 | integration |

## 7. Security / Performance Notes

- Tenant checks happen in the service layer through one access component; controllers never call repositories directly. TC-045 runs every owner endpoint as a non-member.
- Uploaded bytes are never parsed or rendered by the server beyond the magic-byte check. The `nosniff` header plus a fixed content type prevent HTML or SVG from executing in the browser.
- **Phase 8 hardening, not in this phase:**
  - strip EXIF and other metadata, and re-encode images;
  - per-owner upload rate limit;
  - virus scanning, if the production provider offers it.
- List queries are paginated (≤ 100). Cuisines and cover images for a page are loaded in batches (no N+1 queries); TC-050 asserts the page contents, not the query count.
- Logs record restaurant ids and actions, never uploaded file names or bytes.

## 8. Files Expected to Change

- `apps/api/src/main/resources/db/migration/V3__restaurants.sql`
- `apps/api/src/main/resources/application.yaml` (multipart limits, `app.media.dir`)
- `apps/api/src/main/java/com/restaurantbooking/api/common/**` (new error codes, security matchers)
- `apps/api/src/main/java/com/restaurantbooking/api/restaurant/**`, `menu/**`, `media/**`, `audit/**`
- `apps/api/src/test/java/com/restaurantbooking/api/**` (incl. `support/TestApi` helpers for owners and admins)
- `compose.yaml` (media volume, `APP_MEDIA_DIR`), `.env.example`, `README.md`, `.gitignore` (`var/`)
- `docs/database/ERD.md`, `docs/api/API-PLAN.md` (point to this SPEC)

## 9. Open Questions

### 9.1 Choices made in this SPEC (approved by owner 2026-12-14)

1. **No re-review of edits.** Changes to an `APPROVED` restaurant go public at once. The alternative, sending each edit back to `PENDING_REVIEW`, would hide a live restaurant during review.
2. **Resubmission after rejection** is allowed (`REJECTED → PENDING_REVIEW`). D-003 does not say how a rejected owner continues.
3. **Images by unguessable URL.** Image files of restaurants that are not public are reachable by anyone holding the random URL. Restricting them would need authenticated image requests, which plain `<img>` tags cannot send with a bearer token.
4. **Limits.** The proposed FR-021 limits (5 MB, 20 images) are adopted, plus 30 menu sections, 300 items, 3 intervals per day and 5 cuisines per restaurant.
5. **Non-member owner access** returns `404`, not `403`, so restaurant ids are not revealed.
6. **Province list** is the 25 ISO 3166-2:KH codes; cities and districts are free text in `locality`.

### 9.2 Deferred

- FR-008 booking rules (D-002) and evaluating hours for availability (NFR-003), plus the `partySize` filter (D-013): Phase 4 SPEC.
- Production image storage provider (D-008): Phase 9.
- Khmer province names and UI strings: Phase 5 (D-012).
