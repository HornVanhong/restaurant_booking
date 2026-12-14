# SPEC-003: Tables, booking rules, availability, and reservations

> **Implements:** FR-008 (booking rules and evaluating hours), FR-009, FR-010, FR-011, FR-012, FR-013, FR-014, NFR-002, NFR-003; the `partySize` filter of FR-004 (D-013); the Phase 4 part of FR-006, NFR-001, NFR-005 and NFR-008
> **Decisions:** D-001, D-002, D-005, D-006, D-007, D-010, D-011, D-013 (`docs/PHASE-0-AUDIT.md` §4)
> **Author / role:** Claude (Opus 5.5) / architect
> **Status:** Approved (written under the owner's instruction of 2026-12-14 to specify Phase 4); §9.1 choices approved by the owner on 2026-12-14
> **Last Updated:** 2026-12-14

---

## 1. Summary

Owners set their restaurant's booking rules and manage its dining tables. Customers ask for the free start times on a local date for a party size, then book one. The server confirms the booking at once and assigns the smallest table that fits (D-001, D-005).

A PostgreSQL exclusion constraint makes double-allocating a table impossible, even under concurrent requests (NFR-002). Times are stored as UTC instants. Hours, dates and slots are evaluated in the restaurant's IANA time zone, including daylight-saving transitions (NFR-003).

Customers see and cancel their own reservations within the cancellation window (D-006). Owners list their restaurant's reservations by local date and cancel them, complete them or mark no-shows (D-005). All of this is API-only; the screens come in Phases 5–7.

## 2. Design

### 2.1 Backend modules (`com.restaurantbooking.api`)

| Package | Contents |
|---|---|
| `restaurant.domain` | `BookingSettings` (embeddable on `Restaurant`) |
| `booking.domain` | `ReservationStatus`, `CancelledBy`, `SlotCalculator` (pure), `TableAllocator` (pure), `ReservationReference` |
| `booking.infrastructure` | `DiningTableRepository` and `ReservationRepository`: `NamedParameterJdbcTemplate` repositories that return records (`TableRow`, `ReservationRow`) |
| `booking.application` | `BookingSettingsService`, `TableService`, `AvailabilityService`, `ReservationService` (create with the retry loop, customer reads, customer cancel), `OwnerReservationService`, `BookingViews` (response records) |
| `booking.api` | `OwnerBookingController` (settings and tables), `OwnerReservationController`, `PublicAvailabilityController`, `CustomerReservationController`, `Dates` (strict date parsing) |

As built: tables and reservations have no JPA entities. Locking (`FOR UPDATE`), the exclusion-constraint insert and the SQLState checks need exact SQL, so the booking module uses JDBC repositories that return records. `Restaurant` stays a JPA entity, and `BookingSettings` is embedded in it.

The rules from SPEC-001 and SPEC-002 still hold:
- Entities stay in `application`; controllers exchange records only. (The booking module has no entities; see above.)
- Owner paths go through `RestaurantAccess`.
- Services read the time from the injected `Clock`.
- PATCH bodies use setter classes (absent = unchanged, `null` = clear), per BUG-002 and `LESSONS_LEARNED.md`.

### 2.2 Booking rules (FR-008, D-002)

Booking settings are columns on `restaurants`, with the D-002 defaults. The owner replaces them all at once with `PUT`.

| Field | Default | Allowed |
|---|---|---|
| `slotIntervalMinutes` | 15 | 15, 30 or 60 |
| `durationMinutes` | 90 | 30–360, a multiple of 15 |
| `bufferMinutes` | 0 | 0–120, a multiple of 5 |
| `horizonDays` | 60 | 1–365 |
| `minLeadMinutes` | 60 | 0–10080 (7 days) |
| `partySizeMin` | 1 | 1–50 |
| `partySizeMax` | 20 | `partySizeMin`–50 |
| `customerCancelCutoffMinutes` | 120 | 0–10080 |

- **New bookings only:** a change applies to new bookings. An existing reservation keeps its `ends_at` and `blocked_until`. The same holds for later changes to hours, exceptions and tables (§9.1 #3).
- **Audit:** each `PUT` is audited as `BOOKING_SETTINGS_UPDATED`, with the names of the changed fields.

### 2.3 Tables (FR-009, D-001)

- **Fields:** a table has `label` (1–20 characters, unique per restaurant ignoring case), `minCapacity` (1–50, default 1), `capacity` (1–50, at least `minCapacity`), `area` (optional, up to 50 characters) and `active`.
- **Limit:** 200 tables per restaurant. The count is checked under the restaurant row lock; the 201st table gets `409 TABLE_LIMIT_REACHED`.
- **Deactivating:** set `active: false`. An inactive table is never offered or allocated. Its reservations stay as they are (FR-009 acceptance criterion).
- **Hard delete:** `DELETE` works only for a table that no reservation has ever referenced. Otherwise the response is `409 TABLE_IN_USE`; the `ON DELETE RESTRICT` foreign key backs this up.
- **Audit:** `TABLE_CREATED`, `TABLE_UPDATED`, `TABLE_DELETED`.

### 2.4 Slots: hours to instants (FR-008, FR-010, D-011, NFR-003)

`SlotCalculator.candidates(date D, zone, weeklyHours, exceptions, settings, now)` returns the candidate slots for local date `D`, ordered by instant. Each slot is a local time plus its start instant. The calculator is pure; unit tests give it fixed inputs.

1. **Service intervals.** The hours of a local date are its exception if one exists. An exception marked closed gives no intervals. Otherwise the date uses the weekly intervals for its ISO weekday. The calculator takes the intervals of `D − 1` and of `D`. An interval whose close is earlier than its open ends the next day.
2. **Wall-clock grid.** Within each interval, starts are generated at `opens + k × slotIntervalMinutes` in local wall time, for `k ≥ 0`, while the start is before the interval's close.
3. **Calendar date.** Only starts whose local date is `D` are kept. So the after-midnight tail of an overnight interval that opened on Saturday is listed under Sunday's date (§9.1 #1).
4. **Converting to instants.** A local start resolves as follows:
   - **DST gap** (the local time does not exist): the slot is skipped, not shifted.
   - **DST overlap** (the local time occurs twice): only the earlier offset, the first occurrence, is offered.
   - **Interval close:** resolved with the gap shifted forward and, in an overlap, the later offset.
5. **Duration in real time.** A slot is kept only if `start + durationMinutes ≤ closeInstant`, where the duration is elapsed time. This is D-011's "last bookable start = close − duration", measured in real minutes. A reservation's `ends_at` is always `starts_at + durationMinutes`.
6. **Lead time and horizon.**
   - A slot needs `start ≥ now + minLeadMinutes`.
   - `D` must lie between today and `today + horizonDays` (inclusive), with "today" taken in the restaurant's zone.
   - For a date outside that window, availability returns `400` and booking returns `422` (§2.6).

Examples (the unit tests TC-073 and TC-074 use these):

| Zone, local date | Hours | Settings | Slots |
|---|---|---|---|
| `Asia/Phnom_Penh`, any date | 11:00–14:00 | 15 / 90 | 11:00 … 12:30 (7 slots); instant = local − 7 h |
| `Asia/Phnom_Penh`, Sat and Sun | Sat 22:00–02:00 | 15 / 90 | Sat: 22:00 … 23:45; Sun: 00:00, 00:15, 00:30 |
| `America/New_York`, 2027-03-14 (spring forward) | 01:00–05:00 | 15 / 90 | 01:00, 01:15, 01:30, 01:45, 03:00, 03:15, 03:30 (02:00–02:45 do not exist) |
| `America/New_York`, 2027-11-07 (fall back) | 00:00–04:00 | 15 / 90 | 00:00 … 02:30 on the wall grid; 01:00–01:45 once, at the EDT offset; last start 02:30 EST = 07:30Z |

### 2.5 Availability and allocation (FR-010, D-001)

- **Blocked range.** A reservation blocks its table over `[starts_at, blocked_until)`, where `blocked_until = ends_at + bufferMinutes` at booking time. Every status except `CANCELLED` blocks (§9.1 #5).
- **Fitting tables.** Table `T` fits party `p` when `T.active` and `T.minCapacity ≤ p ≤ T.capacity`.
- **Free slot.** Slot `S` is available for party `p` when some fitting table has no blocking reservation that overlaps `[S, S + duration + buffer)`.
- **Allocation order (`TableAllocator`, D-001).** Fitting tables are tried in this order: `capacity` ascending, then `minCapacity` descending, then `lower(label)`, then `id`. The first free one is chosen. Tables are never combined.
- **Queries.** `AvailabilityService` loads the fitting tables and the blocking reservations in the window `[first candidate, last candidate + duration + buffer)` with two queries, then evaluates in memory.
- **Response.** Only available slots are returned (§9.1 #11). A closed date, or a party with no fitting table, gives `200` with `"slots": []`.
- **Who can book.** Only `APPROVED` restaurants. Any other status, or an unknown slug, returns the same `404` as public detail (SPEC-002 §2.8).

### 2.6 Creating a reservation (FR-011, NFR-002)

`POST /api/v1/restaurants/{slug}/reservations` requires the `CUSTOMER` role (D-004: no guest booking). The body is `{ "startsAt", "partySize", "notes"? }`.

1. **Validate the body.**
   - `startsAt`: an ISO-8601 instant with an offset, seconds equal to 0.
   - `partySize`: an integer 1–50, then checked against the restaurant's `partySizeMin`–`partySizeMax`. A failure returns `400 VALIDATION_FAILED` on `partySize`, and the message names the limits.
   - `notes`: 0–500 characters.
   - Unknown properties (`tableId`, `status`, `endsAt`, `customerId`, …) are rejected with `400 MALFORMED_REQUEST`.
2. **Check the slot.** `startsAt` must equal a slot from `SlotCalculator.candidates` for its local date. Otherwise the response is `422 SLOT_NOT_OFFERED`. This covers a closed date, a time off the grid, the past, inside the lead time, and beyond the horizon.
3. **Idempotency (D-010).**
   - **Header:** `Idempotency-Key` is optional: 1–100 characters from `[A-Za-z0-9_-]`.
   - **Stored values:** the key is stored on the reservation together with `request_hash`, the SHA-256 of the restaurant id, the `startsAt` instant, `partySize` and `notes`.
   - **Same key, same body:** the original reservation comes back with `200`.
   - **Same key, different body:** `422 IDEMPOTENCY_KEY_REUSED`.
   - **Concurrent requests with one key:** the unique index `(customer_user_id, idempotency_key)` admits exactly one. The loser rereads the stored reservation and answers as for a replay.
4. **One attempt (one transaction).**
   1. Lock the customer's `users` row (`SELECT … FOR UPDATE`). This serializes one customer's own bookings for the per-customer rules.
   2. If the customer already has a `CONFIRMED` reservation at this restaurant whose `[starts_at, ends_at)` overlaps the new one, return `409 OVERLAPPING_RESERVATION`.
   3. If the customer already has 5 `CONFIRMED` reservations with `starts_at ≥ now`, across all restaurants, return `409 RESERVATION_LIMIT_REACHED` (§9.1 #6).
   4. Choose the first free fitting table (§2.5), reading committed data. If there is none, return `409 SLOT_UNAVAILABLE`.
   5. Insert the reservation with these values:
      - `status = CONFIRMED`;
      - `ends_at = startsAt + duration` and `blocked_until = ends_at + buffer`;
      - `time_zone` = the restaurant's current zone;
      - `guest_name` = the customer's `displayName` and `guest_phone` = their profile phone, both snapshots (§9.1 #7). The profile phone is optional (SPEC-001), so `guest_phone` is nullable and a customer without a phone can book; owners then see `"phone": null`;
      - `reference`: 8 random characters from the Crockford base-32 alphabet. A collision on the unique index generates a new reference and retries the insert.
5. **Retry on conflict.**
   - **Conflicting commit:** a concurrent transaction may commit an overlapping row on the same table first. The insert then fails with SQLState `23P01` from the exclusion constraint.
   - **Deadlock:** two inserts that conflict under the exclusion constraint can wait on each other. PostgreSQL then aborts one of them with SQLState `40P01` (deadlock) instead of `23P01`. This is retried the same way, after a random 5–50 ms pause.
   - **Retry:** the attempt rolls back and runs again from step 4.1, in a new transaction, at most 5 attempts in total.
   - **Out of attempts:** the response is `409 SLOT_UNAVAILABLE`.
   - **Guarantee:** the constraint, not the application check, is what makes overbooking impossible. The retry only finds the next free table.
6. **Response.** `201`, with `Location: /api/v1/me/reservations/{id}` and a `CustomerReservation` body. No audit event is written: this is a customer action, recorded on the reservation row itself (NFR-008 covers operator and admin changes).

Table and settings changes do not take locks shared with booking. A booking that read a table's old capacity at the same moment as an edit may still commit; this is accepted under §9.1 #3.

### 2.7 Lifecycle and cancellation (FR-013, FR-014, D-005, D-006)

| From | Action | Actor | Condition | To |
|---|---|---|---|---|
| `CONFIRMED` | cancel | customer (owner of the reservation) | `now ≤ starts_at − customerCancelCutoffMinutes`, using the restaurant's current setting | `CANCELLED`, `cancelled_by = CUSTOMER` |
| `CONFIRMED` | cancel | owner (member of the restaurant) | `now < starts_at`; `reason` 1–500 characters required | `CANCELLED`, `cancelled_by = RESTAURANT` |
| `CONFIRMED` | complete | owner | `now ≥ starts_at` | `COMPLETED` |
| `CONFIRMED` | no-show | owner | `now ≥ starts_at` | `NO_SHOW` |

- **Repeats.** Repeating the action that produced the current state returns `200` with no change (D-006 for cancel, extended to complete and no-show, §9.1 #9).
- **Other actions on a final state** return `409 INVALID_STATUS_TRANSITION`.
- **Too-late cancellation:**
  - A customer cancelling after the cutoff gets `409 CANCELLATION_WINDOW_PASSED`.
  - An owner cancelling at or after `starts_at` gets the same code.
- **Too-early completion:** complete or no-show before `starts_at` returns `409 INVALID_STATUS_TRANSITION`.
- **Locking.** A transition locks the reservation row (`FOR UPDATE`), so two concurrent transitions have one winner: the second sees the new state and is answered by the rules above. Each transition sets `status_changed_at` and `status_changed_by_user_id`.
- **Suspended restaurants.** If a restaurant is no longer `APPROVED`, it takes no new bookings. Its existing reservations stay visible, and both sides can still cancel, complete them or mark no-shows.
- **Audit.** Owner actions are audited as `RESERVATION_CANCELLED`, `RESERVATION_COMPLETED` and `RESERVATION_NO_SHOW`.
  - `targetType` is `RESERVATION` and `restaurantId` is set.
  - `details` holds `from`, `to` and the reason. It never holds the guest's name, phone or notes.
- **Admin cancellation.** Admin actions on reservations come with FR-015 (Phase 7). The schema already allows `cancelled_by = ADMIN`.

### 2.8 Reads and isolation (FR-006, FR-012, FR-014, NFR-001)

- **Customer reservations.** A customer reads only reservations where `customer_user_id = sub`. Another customer's id returns `404`, the same as an unknown id. Lists:
  - `scope=upcoming` (the default): `CONFIRMED` with `starts_at ≥ now`, sorted by `starts_at` ascending.
  - `scope=past`: every other reservation, sorted by `starts_at` descending.
- **Owner reservations.** The owner endpoints load reservations by `(restaurant_id, reservation_id)` after `RestaurantAccess.requireOwned`.
  - A non-member restaurant, or a reservation of another restaurant, returns `404` with no change and no audit event.
  - The list takes local dates `from` and `to` (inclusive, `from ≤ to`, at most 31 days apart). It converts them to the instant range `[start of from, start of to + 1 day)` in the restaurant's zone.
  - An optional `status` filter takes a comma-separated list.
  - Results are sorted by `starts_at`, then `id`.
- **Role rules.**
  - `/api/v1/me/reservations/**` and `POST /api/v1/restaurants/*/reservations` require `CUSTOMER`; other roles get `403`.
  - `/owner/**` requires `RESTAURANT_OWNER`, as in SPEC-001.
  - An administrator has no customer or owner access.
- **Display fields.** Each reservation view has `localDate` and `localTime`, computed from `starts_at` in the reservation's stored `time_zone`.

### 2.9 Time-zone changes (FR-007, NFR-003)

If the restaurant has a `CONFIRMED` reservation with `starts_at ≥ now`, `PATCH /owner/restaurants/{id}` with a different `timeZone` returns `409 TIME_ZONE_LOCKED` and changes nothing (§9.1 #4). This extends SPEC-002 §2.4. Once those reservations are cancelled or past, the change is allowed.

### 2.10 Party-size filter and public booking info (FR-004, FR-005, D-013)

- **Filter.** `GET /api/v1/restaurants` accepts `partySize` (an integer 1–50; anything else returns `400`). A restaurant matches when `partySizeMin ≤ n ≤ partySizeMax` and it has at least one active table with `minCapacity ≤ n ≤ capacity`. The filter combines with the other filters by AND. It does not check free slots on any date.
- **Detail.** `RestaurantDetail` (SPEC-002 §3.4) gains a `booking` object (§3.4 below). Because this changes the exact key set, TC-053's assertion is updated with it.

## 3. Interfaces

All paths are under `/api/v1`, with JSON bodies. Errors use Problem Details (SPEC-001 §2.10). Paginated responses have the SPEC-002 shape, with `page` 0 or more and `size` 1–100 (default 20). Query parameters are parsed strictly (`QueryParams`): an unknown or repeated parameter returns `400`.

### 3.1 Owner (`RESTAURANT_OWNER`, member of the restaurant)

| Method | Path | Body | Success |
|---|---|---|---|
| GET | `/owner/restaurants/{id}/booking-settings` | – | `200 BookingSettings` |
| PUT | `/owner/restaurants/{id}/booking-settings` | `BookingSettings` (all fields required) | `200 BookingSettings` |
| GET | `/owner/restaurants/{id}/tables` | – | `200 Table[]` sorted by `lower(label)`, including inactive tables |
| POST | `/owner/restaurants/{id}/tables` | `{label, minCapacity?, capacity, area?}` | `201 Table` |
| PATCH | `/owner/restaurants/{id}/tables/{tableId}` | any of `label`, `minCapacity`, `capacity`, `area`, `active` | `200 Table` |
| DELETE | `/owner/restaurants/{id}/tables/{tableId}` | – | `204`; `409 TABLE_IN_USE` if the table was ever referenced |
| GET | `/owner/restaurants/{id}/reservations?from=&to=&status=&page=&size=` | – | `200` page of `OwnerReservation` |
| GET | `/owner/restaurants/{id}/reservations/{reservationId}` | – | `200 OwnerReservation` |
| POST | `/owner/restaurants/{id}/reservations/{reservationId}/cancel` | `{reason}` | `200 OwnerReservation` |
| POST | `/owner/restaurants/{id}/reservations/{reservationId}/complete` | – | `200 OwnerReservation` |
| POST | `/owner/restaurants/{id}/reservations/{reservationId}/no-show` | – | `200 OwnerReservation` |

### 3.2 Customer (`CUSTOMER`)

| Method | Path | Body | Success |
|---|---|---|---|
| POST | `/restaurants/{slug}/reservations` (optional `Idempotency-Key` header) | `{startsAt, partySize, notes?}` | `201 CustomerReservation`; a replay returns `200` |
| GET | `/me/reservations?scope=upcoming\|past&page=&size=` | – | `200` page of `CustomerReservation` |
| GET | `/me/reservations/{id}` | – | `200 CustomerReservation` |
| POST | `/me/reservations/{id}/cancel` | `{reason?}` (0–500 characters) | `200 CustomerReservation` |

### 3.3 Public (no authentication)

| Method | Path | Success |
|---|---|---|
| GET | `/restaurants/{slug}/availability?date=YYYY-MM-DD&partySize=n` | `200 Availability` |
| GET | `/restaurants?…&partySize=n` | the SPEC-002 list, filtered |

**Security config.**
- The existing `GET /api/v1/restaurants/**` `permitAll` already covers availability.
- Add `POST /api/v1/restaurants/*/reservations` and `/api/v1/me/reservations/**` with `hasRole("CUSTOMER")`.

### 3.4 Shapes (exact key sets; tests assert them)

```json
// BookingSettings
{ "slotIntervalMinutes": 15, "durationMinutes": 90, "bufferMinutes": 0, "horizonDays": 60, "minLeadMinutes": 60,
  "partySizeMin": 1, "partySizeMax": 20, "customerCancelCutoffMinutes": 120 }

// Table
{ "id": "uuid", "label": "T4", "minCapacity": 1, "capacity": 4, "area": "Terrace", "active": true,
  "createdAt": "…Z", "updatedAt": "…Z" }

// Availability
{ "date": "2027-01-15", "timeZone": "Asia/Phnom_Penh", "partySize": 4, "durationMinutes": 90,
  "slots": [{ "time": "18:00", "startsAt": "2027-01-15T11:00:00Z" }] }

// CustomerReservation
{ "id": "uuid", "reference": "7KQ2M9XA", "status": "CONFIRMED",
  "restaurant": { "slug": "…", "name": "…", "timeZone": "Asia/Phnom_Penh" },
  "startsAt": "…Z", "endsAt": "…Z", "localDate": "2027-01-15", "localTime": "18:00", "partySize": 4,
  "notes": "Window seat", "cancellable": true, "cancellationDeadline": "…Z",
  "cancelledBy": null, "cancellationReason": null, "createdAt": "…Z" }

// OwnerReservation
{ "id": "uuid", "reference": "7KQ2M9XA", "status": "CONFIRMED", "startsAt": "…Z", "endsAt": "…Z",
  "localDate": "2027-01-15", "localTime": "18:00", "partySize": 4, "table": { "id": "uuid", "label": "T4" },
  "guest": { "name": "Sokha", "phone": "+85512345678" }, "notes": "…",
  "cancelledBy": null, "cancellationReason": null, "statusChangedAt": null, "createdAt": "…Z" }

// RestaurantDetail gains (SPEC-002 §3.4):
"booking": { "partySizeMin": 1, "partySizeMax": 20, "horizonDays": 60, "slotIntervalMinutes": 15,
             "durationMinutes": 90, "customerCancelCutoffMinutes": 120, "bookable": true }
```

- **`cancellable`:** true when `status = CONFIRMED` and `now ≤ cancellationDeadline`, where `cancellationDeadline = starts_at − customerCancelCutoffMinutes` under the current setting.
- **`bookable`:** true when the restaurant has at least one active table.
- **What customers and the public never see:** table ids and labels, other guests, `blocked_until`, the idempotency key and request hash, and the owner's email.

**New error codes:**
- 409: `SLOT_UNAVAILABLE`, `OVERLAPPING_RESERVATION`, `RESERVATION_LIMIT_REACHED`, `CANCELLATION_WINDOW_PASSED`, `TABLE_LABEL_TAKEN`, `TABLE_IN_USE`, `TABLE_LIMIT_REACHED`, `TIME_ZONE_LOCKED`.
- 422: `SLOT_NOT_OFFERED`, `IDEMPOTENCY_KEY_REUSED`.
- Reused: `INVALID_STATUS_TRANSITION` (409).

## 4. Data Changes

Flyway `V4__reservations.sql`. `btree_gist` is already installed by V1.

**`restaurants`:** add the §2.2 columns as `smallint` (or `integer` for minute values above 32767), `NOT NULL` with the defaults and `CHECK` constraints listed there. Existing rows get the defaults.

**`dining_tables`:**
- **Columns:** `id uuid PK`, `restaurant_id → restaurants ON DELETE CASCADE`, `label varchar(20)`, `min_capacity smallint`, `capacity smallint`, `area varchar(50)`, `active boolean`, `version bigint`, `created_at`, `updated_at`.
- **Checks:** `1 ≤ min_capacity ≤ capacity ≤ 50`.
- **Constraints:** a unique index on `(restaurant_id, lower(label))`, and `UNIQUE (id, restaurant_id)` as the target of the composite foreign key below.

**`reservations`:**
- **Columns:**
  - `id uuid PK`, `reference char(8) UNIQUE`;
  - `restaurant_id → restaurants`;
  - `(table_id, restaurant_id) → dining_tables (id, restaurant_id) ON DELETE RESTRICT`;
  - `customer_user_id → users`;
  - `party_size smallint CHECK 1–50`;
  - `starts_at`, `ends_at`, `blocked_until` (all `timestamptz`);
  - `time_zone varchar(64)`;
  - `status varchar(12) CHECK IN ('CONFIRMED','CANCELLED','COMPLETED','NO_SHOW')`;
  - `guest_name varchar(100) NOT NULL`, `guest_phone varchar(20)` (nullable: the profile phone is optional), `notes varchar(500)`;
  - `idempotency_key varchar(100)`, `request_hash char(64)`;
  - `cancelled_by varchar(12) CHECK IN ('CUSTOMER','RESTAURANT','ADMIN')`, `cancellation_reason varchar(500)`;
  - `status_changed_at`, `status_changed_by_user_id → users`;
  - `version`, `created_at`, `updated_at`.
- **Checks:** `ends_at > starts_at`, `blocked_until ≥ ends_at`, `(status = 'CANCELLED') = (cancelled_by IS NOT NULL)`.
- **No double allocation (NFR-002):** `EXCLUDE USING gist (table_id WITH =, tstzrange(starts_at, blocked_until, '[)') WITH &&) WHERE (status <> 'CANCELLED')`.
- **Indexes:**
  - unique `(customer_user_id, idempotency_key) WHERE idempotency_key IS NOT NULL`;
  - `(restaurant_id, starts_at)`;
  - `(customer_user_id, starts_at)`.

**Other changes:**
- `audit_events` needs no schema change. `AuditAction` gains `BOOKING_SETTINGS_UPDATED`, `TABLE_CREATED`, `TABLE_UPDATED`, `TABLE_DELETED`, `RESERVATION_CANCELLED`, `RESERVATION_COMPLETED` and `RESERVATION_NO_SHOW`.
- `docs/database/ERD.md` is updated to match.

## 5. Edge Cases & Error Handling

| Case | Expected behaviour |
|---|---|
| Two customers book the last fitting table for the same slot at once | one `201`, one `409 SLOT_UNAVAILABLE`; one non-cancelled row |
| 18:00 and 18:30 (90-minute duration) booked at once on a restaurant with one table | one succeeds |
| Two fitting tables, three simultaneous requests | two succeed (the smaller table first); the third gets `409` |
| Overlapping row inserted directly with SQL on the same table | the database rejects it (`23P01`) |
| Adjacent reservations: `[18:00, 19:30)` and `[19:30, 21:00)` | both allowed (half-open ranges) |
| Buffer 15 min: one booking 18:00–19:30, another requested at 19:30 | not offered; 19:45 is offered |
| A cancelled reservation | does not block its table |
| `startsAt` 18:07 with 15-minute slots, on a closed date, in the past, inside the lead time, or past the horizon | `422 SLOT_NOT_OFFERED` |
| `startsAt` without an offset, or with seconds | `400` |
| Party of 21 when `partySizeMax` is 20; party of 0, 51 or `"4"` | `400` on `partySize` |
| Party of 8 when the biggest active table seats 6 | availability returns `slots: []`; booking returns `409 SLOT_UNAVAILABLE` |
| Body with `tableId`, `status`, `endsAt`, `customerId` or `price` | `400 MALFORMED_REQUEST` |
| An owner or admin calls the booking or `/me/reservations` endpoints | `403` |
| Booking at a `PENDING_REVIEW` or `SUSPENDED` restaurant | `404` |
| Restaurant suspended after a booking | the customer still sees the reservation and can cancel it |
| Same `Idempotency-Key`, same body, sent twice (or at once) | one reservation; the second response is `200` with the same id |
| Same `Idempotency-Key`, different `partySize` | `422 IDEMPOTENCY_KEY_REUSED` |
| Customer books 19:00 at a restaurant where they hold 18:30–20:00 | `409 OVERLAPPING_RESERVATION` |
| Sixth upcoming confirmed reservation | `409 RESERVATION_LIMIT_REACHED` |
| Customer cancels 1 h before start with a 2 h cutoff | `409 CANCELLATION_WINDOW_PASSED`; unchanged |
| Cancel an already cancelled reservation | `200`, no change, `cancelledBy` unchanged |
| Cancel a `COMPLETED` reservation, or complete a `NO_SHOW` one | `409 INVALID_STATUS_TRANSITION` |
| Owner completes or marks no-show before the start | `409 INVALID_STATUS_TRANSITION` |
| Owner cancels with no or blank reason | `400` on `reason` |
| Owner B lists or acts on owner A's reservations; owner A uses B's reservation id under A's path | `404`; no change, no audit event |
| Customer B reads or cancels customer A's reservation | `404`; no change |
| Owner list `from` after `to`, a 32-day range, `status=OPEN`, or `foo=1` | `400 VALIDATION_FAILED` |
| Phnom Penh slot at 06:00 local on 15 Jan = 14 Jan 23:00Z | `localDate` 2027-01-15; owner list for 15 Jan includes it, for 14 Jan does not |
| Local time inside a DST gap | never offered; booking it returns `422` |
| Repeated hour on a fall-back night | offered once (the earlier offset) |
| Time-zone change with upcoming confirmed reservations | `409 TIME_ZONE_LOCKED` |
| Deactivating a table that holds future reservations | allowed; the reservations stay; no new bookings on it |
| Deleting a table with any reservation (even cancelled) | `409 TABLE_IN_USE` |
| Table label `t4` when `T4` exists | `409 TABLE_LABEL_TAKEN` |
| `minCapacity` 6 with `capacity` 4 | `400` |
| 201st table | `409 TABLE_LIMIT_REACHED` |
| `partySize=0` or `partySize=abc` on the restaurant list | `400` |

## 6. Acceptance Criteria → Test Cases

| Criterion (Given / When / Then) | TC ID | Type |
|---|---|---|
| FR-008: owner reads the default booking settings and replaces them; invalid values are rejected; the change is audited | TC-070 | integration |
| FR-009: owner creates, lists, updates and deactivates tables; label conflicts and invalid capacities are rejected | TC-071 | integration |
| FR-009: Given a table with historical reservations, when staff deactivate it, then the historical reservation records remain intact; hard delete is refused | TC-072 | integration |
| FR-008, FR-010: slot grid, last start = close − duration, overnight by calendar date, exceptions, lead time, horizon | TC-073 | unit |
| NFR-003: UTC conversion, DST gap skipped, repeated hour once, durations in real time | TC-074 | unit |
| FR-010 (D-001): smallest fitting table, `minCapacity`, tie-breaks, buffer and half-open blocking | TC-075 | unit |
| FR-010: Given a slot whose eligible capacity is fully reserved, when availability is queried, then that slot is not returned as available; cancelled bookings free it | TC-076 | integration |
| FR-010, NFR-005: invalid date, horizon, party size and parameters rejected; non-public restaurant gives 404 | TC-077 | integration |
| FR-011: customer books an offered slot; confirmed at once with the smallest fitting table and server-computed times | TC-078 | integration |
| FR-011, NFR-005: slots that are not offered, invalid input, mass-assignment and wrong roles are rejected | TC-079 | integration |
| FR-011, NFR-002: Given two (or more) simultaneous requests for the last available capacity, when they attempt confirmation, then at most one succeeds | TC-080 | integration |
| NFR-002: concurrent requests across several tables and overlapping start times never overbook | TC-081 | integration |
| NFR-002: the database exclusion constraint rejects overlapping allocation independently of the application | TC-082 | integration |
| FR-011: `Idempotency-Key` replay, reuse with a different body, and concurrent replay | TC-083 | integration |
| FR-011: overlapping own reservation and the upcoming-reservation limit | TC-084 | integration |
| FR-012: customer lists upcoming and past reservations and reads one; exact shape | TC-085 | integration |
| FR-012, NFR-001: Given customers A and B have separate reservations, when A requests or cancels B's reservation, then access is denied and nothing changes | TC-086 | integration |
| FR-013: customer cancels before the cutoff; repeat is a no-op; the slot is offered again; works for a suspended restaurant | TC-087 | integration |
| FR-013: Given a reservation inside the cancellation cutoff, when the customer cancels, then `409 CANCELLATION_WINDOW_PASSED` and nothing changes; final states refuse cancellation | TC-088 | integration |
| FR-014: owner lists reservations by local date range and status, with guest contact | TC-089 | integration |
| FR-014, FR-006, NFR-001: Given an owner assigned to restaurant A, when they list reservations, then restaurant B's are not included; acting on B's reservations returns 404 with no change | TC-090 | integration |
| FR-014: owner cancels with a reason before start, completes and marks no-show after start; invalid transitions are refused | TC-091 | integration |
| FR-014, NFR-005: invalid owner list parameters rejected | TC-092 | integration |
| NFR-003: reservation instants stored in UTC; local date and time in the restaurant's zone across the UTC date boundary | TC-093 | integration |
| NFR-003: availability on a DST transition date has no nonexistent or duplicate local times, and `endsAt − startsAt` equals the duration | TC-094 | integration |
| FR-007, NFR-003: time-zone change refused while upcoming reservations exist | TC-095 | integration |
| FR-004: Given restaurants with different table capacities, when filtering by party size, then only restaurants that can seat the party return | TC-096 | integration |
| FR-005: public detail shows the booking block with the exact key set | TC-097 | integration |
| NFR-008: table, settings and owner reservation actions record actor, action, target and time, without guest name, phone or notes | TC-098 | integration |
| FR-014, NFR-002: concurrent conflicting transitions on one reservation have one winner | TC-099 | integration |

## 7. Security / Performance Notes

- **Overbooking.** The guarantee is the exclusion constraint. Application checks give friendly errors and pick a table; they are not trusted for correctness. TC-082 tests the constraint alone.
- **Trusted fields.** The browser never sends a table, an end time, a status, a customer or a restaurant id in a body. The restaurant comes from the path slug, the customer from the token `sub`, and the times and table from the server.
- **What owners see.** Owners get the guest's display name and phone only for their own restaurants' reservations, never the email (§9.1 #7). Logs record ids, never guest names, phones or notes.
- **Query cost.** Availability for one date costs two indexed queries. The owner list is paginated and bounded to 31 days. `reservations (restaurant_id, starts_at)` serves both.
- **Lock order.** Per attempt: the customer's `users` row, then the insert. Transitions lock only the reservation row. No path locks a reservation and then a user, so these locks cannot deadlock each other.
- **Phase 8 hardening, not in this phase:**
  - a per-customer rate limit on booking and availability requests;
  - load tests against the NFR-007 targets once FR-Q-008 is answered.

## 8. Files Expected to Change

- `apps/api/src/main/resources/db/migration/V4__reservations.sql`
- `apps/api/src/main/java/com/restaurantbooking/api/booking/**` (new)
- `apps/api/src/main/java/com/restaurantbooking/api/restaurant/**` (`BookingSettings`, the time-zone lock, the `booking` block in detail, the `partySize` filter)
- `apps/api/src/main/java/com/restaurantbooking/api/common/**` (error codes, security matchers)
- `apps/api/src/main/java/com/restaurantbooking/api/audit/AuditAction.java`
- `apps/api/src/test/java/com/restaurantbooking/api/**` (new tests, `support` fixtures for tables and seeded reservations, TC-053 key set)
- `README.md` (endpoints), `docs/database/ERD.md`, `docs/api/API-PLAN.md` (point to this SPEC)

**Test approach for time-dependent rules:**
- Complete and no-show after start, and cancelling inside the cutoff, need reservations whose start is near or before "now". The tests seed these rows with JDBC through a `support` helper. Slots are not bookable inside the lead time, so the API cannot create them.
- The shared test context keeps the real `Clock`.
- The DST integration test (TC-094) finds the restaurant zone's next transition with `ZoneRules.nextTransition(now)` and sets `horizonDays` to 365, so it does not depend on the date the tests run.

## 9. Open Questions

### 9.1 Choices made in this SPEC (approved by owner 2026-12-14)

1. **Calendar date.** Slots belong to the local calendar date they start on. The after-midnight part of a Saturday overnight interval is listed under Sunday.
2. **DST rules.** Local times inside a DST gap are not offered. The repeated hour on a fall-back night is offered once (the first occurrence). Durations are real elapsed minutes.
3. **New bookings only.** Changes to booking settings, hours, exceptions and tables affect new bookings only. Existing reservations stay; the owner may cancel them.
4. **Time-zone lock.** A restaurant's time zone cannot change while it has upcoming confirmed reservations (`409 TIME_ZONE_LOCKED`). Each reservation also stores the zone it was booked in.
5. **What blocks a table.** Every status except `CANCELLED` blocks the table for the booked period. A reservation completed early does not free the table for new bookings.
6. **Per-customer limits.** No overlapping confirmed reservations at the same restaurant, and at most 5 upcoming confirmed reservations per customer.
7. **Guest contact for owners.** Owners see the guest's display name and phone, copied when the booking is made; never the email. There is no separate contact field in the booking form.
8. **Idempotency keys** are scoped to the customer and kept with the reservation, with no expiry.
9. **Idempotent repeats.** Repeating complete or no-show returns `200` unchanged, as D-006 does for cancel.
10. **Not-found for others' reservations.** Another customer's reservation, or a non-member owner's request, returns `404` rather than `403` (same as SPEC-002 §9.1 #5).
11. **Availability lists only free slots.** There is no "next available date" search in the MVP.
12. **Owner list range:** at most 31 days per request.
13. **Booking-setting bounds** as in §2.2. Party size is capped at 50 platform-wide.
14. **Table limits:** at most 200 tables per restaurant. Hard delete only for tables never used by a reservation.
15. **Public `booking` block.** Public restaurant detail gains the `booking` block, so the client can show party limits and the cancellation policy before asking for availability.

### 9.2 Deferred

- Admin reservation monitoring and admin cancellation: FR-015, Phase 7.
- Owner-entered reservations (walk-ins, phone bookings), a staff role and table combining: not in the MVP (D-001, D-007).
- Notifications on booking or cancellation: FR-016 (post-MVP; D-009).
- Owner analytics: FR-023, Phase 6.
- A booking rate limit and load targets: Phase 8 (NFR-007, FR-Q-008).

## 10. As-built notes (CHORE-008, 2026-12-14)

These implementation details differ from or add to the text above. None changes an interface, a rule or a §9.1 choice.

1. **JDBC repositories.** Tables and reservations are read and written through JDBC repositories that return records, not JPA entities (§2.1).
2. **Deadlock retry.** Under load, two conflicting inserts can deadlock (SQLState `40P01`) instead of raising `23P01`. TC-081 showed this: in 2 of 3 repeated runs a losing request returned `500`, although no overbooking occurred. Creation now retries `40P01` within the same 5-attempt limit (§2.6).
3. **Constraint name.** The cancellation consistency check is named `reservations_cancellation_consistency`. The first name, `reservations_cancelled_by_check`, collided with the name PostgreSQL generates for the column check on `cancelled_by`, and V4 failed to apply. V4 had not been applied anywhere when it was renamed.
4. **`guest_phone`.** Nullable, per the owner's note of 2026-12-14 (§2.6, §4).
