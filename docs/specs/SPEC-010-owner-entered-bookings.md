# SPEC-010: Phone and walk-in bookings entered by the owner

> **Implements:** FR-034 (PRD-016, PRD-007; CR-004; D-001 as amended 2026-12-16), with NFR-001, NFR-002, NFR-003, NFR-005, NFR-008
> **Author / role:** Claude (Opus 5.5) / architect
> **Status:** Approved (2026-12-16, with the §9.1 choices as written)
> **Last Updated:** 2026-12-16

---

## 1. Summary

A restaurant owner records a booking that a guest made by phone or in person. The booking is an ordinary `CONFIRMED` reservation on one table, written through the same exclusion constraint as online bookings, so the table is immediately unavailable online and no table is ever double-booked. It has no customer account; it carries its source (`PHONE` or `WALK_IN`) and the owner who entered it. It then follows the existing lifecycle, lists, analytics, administrator monitoring, statistics, retention and audit.

## 2. Design

### 2.1 Data

A new migration `V7__owner_bookings.sql` (V4 is never edited) changes `reservations`:
- `customer_user_id` becomes nullable.
- New `source varchar(8) NOT NULL` with `CHECK (source IN ('ONLINE', 'PHONE', 'WALK_IN'))`; existing rows are set to `ONLINE`.
- New `created_by_user_id uuid REFERENCES users (id)`: the owner who entered the booking; null for online bookings.
- `CHECK ((source = 'ONLINE') = (customer_user_id IS NOT NULL))` and `CHECK ((source = 'ONLINE') = (created_by_user_id IS NULL))`.
- New partial unique index `reservations_owner_idempotency_key ON reservations (created_by_user_id, idempotency_key) WHERE created_by_user_id IS NOT NULL AND idempotency_key IS NOT NULL`. The existing customer index is unchanged (a null customer never collides).
- `reservations_no_overlap` is unchanged: it already covers every non-cancelled row, whatever its source.

### 2.2 Creating (API)

`POST /api/v1/owner/restaurants/{id}/reservations` (§3). Steps, in `OwnerBookingService`:
1. Tenant check, before the body is read (so another owner always gets `404`, whatever the body): `RestaurantAccess.requireOwned` (a restaurant the caller does not own is `404`, as everywhere in SPEC-003). The restaurant must be published (§9.1 #1).
2. Validate the body (§3); collect all field errors.
3. Timing rules (FR-034, FR-Q-011), in the restaurant's IANA zone (NFR-003):
   - party size within the restaurant's `partySizeMin..partySizeMax`;
   - start not earlier than `now − 30 min`, and its local date not after `today + horizonDays`;
   - the start lies inside an opening interval of that local date (weekly hours, or the date's exception; overnight intervals as in D-011); the visit may run past closing (§9.1 #2);
   - no minimum lead time and no slot grid: any whole minute.
   A broken rule is a `400 VALIDATION_FAILED` with a field error on `startsAt` or `partySize`, so the form can show it next to the field.
4. Allocation, in one transaction with the same retry loop as the customer path (SPEC-003 §2.6; retries on `23P01` and on deadlock `40P01`, at most 5 attempts, LESSONS_LEARNED 2026-12-14):
   - no `tableId`: `TableAllocator.choose` (smallest active table that fits and is free, D-001);
   - with `tableId` (D-001 as amended): the table must belong to the restaurant, be active and fit the party (else `400`, field `tableId`), and be free (else `409 SLOT_UNAVAILABLE`, no retry on another table).
5. Insert with `source`, `created_by_user_id = caller`, `customer_user_id = null`, guest name, phone and notes from the body, end and blocked-until from the restaurant's duration and buffer, and the restaurant's time zone.
6. Audit `RESERVATION_CREATED` (actor, restaurant, reservation id; no guest data in the details, NFR-008).
7. Optional `Idempotency-Key` header: as for customers (SPEC-003 §2.6), scoped to the caller; same key and same body returns the first result (`200`), a different body is `422 IDEMPOTENCY_KEY_REUSED`, as in SPEC-003.

The customer-only rules (at most 5 upcoming, no overlapping booking of the same customer) do not apply: there is no customer.

The shared steps (retry loop, insert, SQLState handling) move out of `ReservationService` into one package-private helper used by both paths, so the concurrency handling exists once.

### 2.3 Everything that reads reservations

| Reader | Change |
|---|---|
| Owner list and detail (FR-014) | `OwnerReservationView` gains `source`; owner-entered rows appear like the rest |
| Owner status actions | Unchanged: cancel before start with a reason; complete or no-show after start |
| Owner analytics (FR-023) | Unchanged: counts every reservation by status; owner-entered ones are included |
| Customer pages (FR-012) | Unchanged: they read by `customer_user_id`, so owner-entered rows never appear there |
| Admin monitoring (FR-026) | `AdminReservationView` gains `source`; guest name shown as today, no phone or notes |
| Platform statistics (FR-024) | Unchanged: reservations by status include them; user counts are unaffected |
| Account deletion (FR-030) | Unchanged: it touches reservations by `customer_user_id` only |
| Retention (FR-031) | Unchanged: the daily job anonymises by end time, whatever the source |
| Notifications (FR-016, later) | Owner-entered bookings send no alert (FR-Q-015) |

### 2.4 Web (owner dashboard)

On `/{locale}/owner/restaurants/{id}/reservations`, above the list, a "New phone or walk-in booking" panel (closed by default, a disclosure like the other owner forms; §9.1 #3) with:
- **Booking type:** Phone / Walk-in (radio). Choosing Walk-in fills the date and time with the restaurant's current local time.
- **Guest name** (required), **Phone** (optional), **Date**, **Time** (`<input type="time">`, any minute), **Party size**, **Table** (select: "Assign automatically", then the active tables that fit the party, as "T4 · 2–4 seats"), **Notes** (optional).
- Errors are shown per field (from the API's field errors) and as a notice for `SLOT_UNAVAILABLE` ("That table, or every table that fits, is taken at this time").
- On success: a notice with the booking reference, the form resets and the list reloads. The list and its rows show a "Phone" or "Walk-in" label next to the guest name (online rows show none).
- The admin reservations table shows the same label.
- New `en` and `km` messages; the Khmer joins CHORE-013.
- Plain and solid like the other owner forms (no motion, no glass).

## 3. Interfaces

```http
POST /api/v1/owner/restaurants/{id}/reservations
Authorization: Bearer <owner access token>
Idempotency-Key: 6f1c0b9e-...            (optional)
Content-Type: application/json

{
  "source": "PHONE",                     // "PHONE" | "WALK_IN"
  "guestName": "Sokha",                  // 1–100 characters after trimming
  "guestPhone": "+85512345678",          // optional; 8–20 digits, optional leading +
  "startsAt": "2026-12-20T19:00:00+07:00", // ISO-8601 with offset, whole minutes
  "partySize": 4,                        // integer (a string is rejected)
  "notes": "Window seat if possible",    // optional, at most 500 characters
  "tableId": null                        // optional table id of this restaurant
}
```

`201 Created` with `OwnerReservationView` (existing fields plus `"source": "PHONE"`). Errors (RFC 9457, D-010): `400 VALIDATION_FAILED` (fields `source`, `guestName`, `guestPhone`, `startsAt`, `partySize`, `notes`, `tableId`, `Idempotency-Key`), `401`, `403` (not an owner), `404` (not this owner's restaurant), `409 SLOT_UNAVAILABLE`, `422 IDEMPOTENCY_KEY_REUSED` (as SPEC-003), `409 RESTAURANT_NOT_PUBLISHED` (new code, §9.1 #1). Unknown body fields are rejected (`fail-on-unknown-properties`).

`OwnerReservationView` and `AdminReservationView` gain `source: "ONLINE" | "PHONE" | "WALK_IN"`. `docs/api/openapi.json` is regenerated; the endpoint gets `@ApiDoc` and a row in `AuthorizationMatrixIT`.

Web: `createOwnerReservation(id, body, idempotencyKey)` in `apps/web/src/lib/api/owner.ts`, checked by the CHORE-038 contract test.

## 4. Data Changes

`V7__owner_bookings.sql` as in §2.1. Backfill: every existing row gets `source = 'ONLINE'` (all have a customer). No data is removed. Rollback is not automatic (Flyway forward-only); the change is additive except the dropped `NOT NULL`, which the new check constraint replaces for online rows.

## 5. Edge Cases & Error Handling

| Case | Expected behaviour |
|------|--------------------|
| Walk-in starting now (lead time 60 min, slots every 15 min) | Accepted: lead time and slot grid do not apply |
| Start 29 min ago / 31 min ago | Accepted / `400` on `startsAt` |
| Start 10 min before closing, 90-min duration | Accepted; the visit runs past closing (§9.1 #2) |
| Start outside opening hours, or on a date closed by an exception | `400` on `startsAt` |
| Start in the after-midnight part of an overnight interval | Accepted (the interval of the previous day counts, D-011) |
| Date beyond the horizon | `400` on `startsAt` |
| Party size outside the restaurant's limits | `400` on `partySize` |
| No free table fits | `409 SLOT_UNAVAILABLE` |
| Chosen table busy | `409 SLOT_UNAVAILABLE`; no other table is chosen silently |
| Chosen table inactive, too small, too large or of another restaurant | `400` on `tableId` |
| Online booking and owner booking race for the last table | At most one succeeds (exclusion constraint, retries) |
| Two clicks on "Save" with the same Idempotency-Key | One reservation; the second call returns it |
| Restaurant not published (draft, pending, rejected, suspended) | `409 RESTAURANT_NOT_PUBLISHED` (§9.1 #1) |
| Daylight-saving gap or overlap (zones other than `Asia/Phnom_Penh`) | A start inside a gap is `400`; in an overlap the given offset decides the instant |
| Owner-entered booking after its start | Cannot be cancelled (D-006); can be completed or marked no-show |
| Guest phone with spaces or dashes | Rejected like the profile rule (digits only, optional +); the form says so |
| Customer tries to read it | Not found: customer reads are by account |

## 6. Acceptance Criteria → Test Cases

| Criterion (Given / When / Then) | TC ID | Type (unit / integration / e2e / manual) |
|---------------------------------|-------|------------------------------------------|
| Given a published restaurant, when its owner records a phone booking, then it is `CONFIRMED` on the smallest fitting free table, with source `PHONE`, no customer, and appears in the owner list, owner analytics, admin monitoring and statistics | TC-221 | integration |
| Given the only table for 4 is free at 19:00, when the owner records a booking for 4 at 19:00, then 19:00 is not offered online and an online booking for 4 at 19:00 is refused as unavailable (FR-034 AC 1) | TC-222 | integration |
| Given online and owner bookings submitted at the same moment for the last fitting table, when both are processed (repeated runs), then exactly one succeeds and no table is double-booked (FR-034 AC 2, NFR-002) | TC-223 | integration |
| Given owner A, when A submits a booking for restaurant B, then `404` and nothing is created; a customer gets `403`, no token `401` (FR-034 AC 3, NFR-001) | TC-224 | integration |
| Given a chosen table, when it is free and fits / busy / inactive, too small, too large or foreign, then it is used / `409` / `400 tableId` | TC-225 | integration |
| Given the timing rules, when the start is now, off the slot grid, 29 or 31 minutes ago, outside hours, on a closed exception date, after midnight in an overnight interval, beyond the horizon, or the party is outside the limits, then each is accepted or rejected as in §5 | TC-226 | unit + integration |
| Given invalid fields (missing or long name, bad phone, long notes, unknown source, seconds in the time, string party size, unknown property), when submitted, then `400` with every field error | TC-227 | integration |
| Given an Idempotency-Key, when the same body is sent twice, then one reservation exists; when a different body reuses the key, then `422 IDEMPOTENCY_KEY_REUSED` | TC-228 | integration |
| Given an unpublished restaurant, when its owner submits a booking, then `409 RESTAURANT_NOT_PUBLISHED` | TC-229 | integration |
| Given a created booking, when the audit log is read, then a `RESERVATION_CREATED` event names the owner and reservation and holds no guest name, phone or notes (NFR-008) | TC-230 | integration |
| Given an owner-entered booking, when the owner cancels it before start, completes it after start, and the retention job runs 12 months after it ended, then each works as for online bookings and guest details are removed | TC-231 | integration |
| Given a V6 database with reservations, when V7 runs, then every row is `ONLINE` with its customer unchanged, and an `ONLINE` row without a customer is rejected | TC-232 | integration |
| Given the booking form, when the party size changes or Walk-in is chosen, then the table list shows only fitting active tables and the time is filled with the restaurant's local now; the request body matches §3 | TC-233 | unit (web) |
| Given an owner in `en`, when they record a walk-in from the reservations page, then it is listed with a "Walk-in" label and the customer booking page no longer offers that time for that party size | TC-234 | e2e |
| Given the reservations page with the form open, in `en` and `km`, when checked with axe and at 320 px, then there are no violations and no sideways scrolling; field errors are announced and linked | TC-235 | e2e |

## 7. Security / Performance Notes

- Tenant isolation is checked before anything else, and the table is loaded by (restaurant, table), so a foreign table id is a field error, never a cross-tenant write.
- No value from the browser sets the customer, owner, status or source beyond `PHONE`/`WALK_IN`: `created_by_user_id` comes from the token, status is always `CONFIRMED`, `ONLINE` is not accepted.
- Guest phone and notes are personal data: they appear only in owner views (as for online bookings), never in admin views, audit details or logs.
- Performance: one more indexed insert path; availability queries are unchanged. The NFR-007 load test is not affected because it does not use this endpoint; it will be run once to confirm the shared helper did not slow the customer path.

## 8. Files Expected to Change

- API: `apps/api/src/main/resources/db/migration/V7__owner_bookings.sql` (new); `booking/application/OwnerBookingService.java` (new) and a shared booking-writer helper; `booking/application/ReservationService.java`; `booking/application/BookingViews.java`; `booking/infrastructure/ReservationRepository.java`; `booking/api/OwnerReservationController.java`; `admin/AdminReservationService.java`; `audit/AuditAction.java`; `common/error/ErrorCode.java`
- API tests: `booking/OwnerBookingIT.java` (new), `booking/ConcurrentBookingIT.java`, `security/AuthorizationMatrixIT.java`, `retention/MigrationIT.java`, `booking/domain/*Test.java` for the timing rules; `docs/api/openapi.json`
- Web: `src/lib/api/owner.ts`, `src/lib/api/types.ts`, `src/lib/api/errorMessages.ts`, `src/components/owner/Reservations.tsx`, `src/components/owner/ReservationRow.tsx`, `src/components/owner/OwnerBookingForm.tsx` (new) and its test, the admin reservations table, `src/lib/i18n/messages/en.ts`, `km.ts`
- Web tests: `e2e/owner-reservations.spec.ts`, `e2e/owner-accessibility.spec.ts`, `e2e/support/seed.ts`
- Docs: `docs/database/ERD.md`, `docs/tests/TEST-PLAN.md`, `docs/traceability.md`, `docs/verify/VERIFY-<date>-spec-010-owner-bookings.md`, `TODO.md`, `DONE.md`, `LESSONS_LEARNED.md`; SPEC-005 §9.2 gets a pointer to this SPEC

## 9. Open Questions

### 9.1 Choices made in this SPEC (approved by owner 2026-12-16)

1. **Unpublished restaurants.** Proposal: owner bookings only for published restaurants (new `409 RESTAURANT_NOT_PUBLISHED`), matching online booking. Alternative: also allow them while suspended, so a restaurant can keep its book during a suspension.
2. **Closing time.** Proposal: the start must fall inside opening hours, and the visit may run past closing (a walk-in 20 minutes before closing is accepted). Alternative: the online rule, last start = closing − duration (D-011), which would refuse that walk-in.
3. **Where the form lives.** Proposal: a closed-by-default panel at the top of the owner's reservations page. Alternative: a separate page `/owner/restaurants/{id}/reservations/new`.
4. **Analytics by source.** Proposal: not now; analytics counts stay as they are and include owner bookings. Alternative: add phone / walk-in / online counts to the analytics page (needs a small FR-023 change request).
5. **Admin view.** Proposal: administrators see the source label and the guest name, as for online bookings; no phone or notes (SPEC-006 §9.1 #3).

### 9.2 Not in scope

- Changing the time, party size or table of an existing booking; combining tables; accounts or messages for these guests; owner bookings in the customer's "My reservations".

## 10. As Built (2026-12-16, CHORE-040)

- **Order of checks.** The tenant check and the published check run before the body is validated, so an owner of another restaurant gets `404` whatever the body (found by `AuthorizationMatrixIT`). §2.2 is written in that order.
- **Shared writer.** The helper is `booking/application/BookingAttempts.java`: one transaction per attempt and up to 5 attempts, retrying an overlap (`23P01`), a deadlock (`40P01`, with back-off) or a reference collision. It runs a caller-supplied step on a unique violation: online bookings replay on `reservations_customer_idempotency_key` and owner bookings on `reservations_owner_idempotency_key`. `ReservationService` now uses it too, with no change in behaviour (SPEC-003 tests pass unchanged).
- **Opening hours.** `AvailabilityService` exposes the hours that apply on a date (an exception, else the weekly hours) to `OwnerBookingRules`, which checks the start against the date and the day before (for overnight hours).
- **Web time.** The form sends the restaurant's local date and time as an instant through `instantAt` in `lib/i18n/format.ts`. In a daylight-saving overlap the earlier offset wins, and a time inside a gap moves forward. Walk-in reads the restaurant's local now through `localTimeIn`.
- **Idempotency in the form.** Each draft has one key. Repeating Save after an error sends the same key; any change, or a success, makes a new one.
- **After saving.** The form closes, the notice shows the reference, and the list moves to the booking's date so the new row is visible.
- **Labels.** `components/reservations/SourceBadge.tsx` shows "Phone" or "Walk-in" in the owner rows and the admin table.
- **Files beyond §8:** `booking/domain/OwnerBookingRules.java`, `booking/domain/ReservationSource.java`, `booking/application/AvailabilityService.java`, `docs/OpenApiIT.java` (operation count 77), `booking/OwnerReservationIT.java` and `admin/AdminReservationsIT.java` (the `source` key); web `components/owner/pages.tsx`, `components/reservations/SourceBadge.tsx`, `lib/api/admin.ts`, `lib/i18n/format.ts` and its test, `components/owner/ReservationRow.test.tsx`. `e2e/support/seed.ts` did not need changing.
