# SPEC-005: Owner dashboard and booking analytics

> **Implements:** FR-023 (API and interface); the owner interface of FR-006, FR-007, FR-008, FR-009, FR-014, FR-018, FR-020 and FR-021; NFR-009 and NFR-010 on owner screens (PRD-006, PRD-007, PRD-011, PRD-013, PRD-015)
> **Decisions:** D-002, D-003, D-005, D-006, D-007, D-011, D-012; SPEC-002 and SPEC-003 (owner APIs); SPEC-004 §2 (locale, forms, accessibility)
> **Author / role:** Claude (Sonnet 5.5) / architect
> **Status:** Approved (written under the owner's instruction of 2026-12-14 to specify Phase 6); §9.1 choices approved by the owner on 2026-12-14
> **Last Updated:** 2026-12-14

---

## 1. Summary

A restaurant owner manages everything about their restaurants in the browser, in English or Khmer: listing and submission, profile, opening hours, photos, menu, tables, booking rules, reservations, and booking figures for a date range. The APIs for all of this exist and are verified, except booking analytics (FR-023), which this SPEC adds as one read-only endpoint.

## 2. Design

### 2.1 Routes

All under `/en` and `/km`, rendered in the browser and guarded by `RequireRole(["RESTAURANT_OWNER"])`, as in SPEC-004 §2.1. The API stays the only authorization check.

| Path | Page |
|---|---|
| `/owner` | The owner's restaurants with status; "Add restaurant" |
| `/owner/restaurants/new` | Create a restaurant |
| `/owner/restaurants/{id}` | Overview |
| `/owner/restaurants/{id}/reservations` | Reservations |
| `/owner/restaurants/{id}/analytics` | Booking figures |
| `/owner/restaurants/{id}/profile` | Profile, location, cuisines |
| `/owner/restaurants/{id}/hours` | Weekly hours and date exceptions |
| `/owner/restaurants/{id}/photos` | Photos |
| `/owner/restaurants/{id}/menu` | Menu |
| `/owner/restaurants/{id}/tables` | Tables |
| `/owner/restaurants/{id}/booking` | Booking rules |

Every `{id}` page shares a layout with the restaurant name, its status badge and a section navigation (`aria-current` on the open page; it wraps on narrow screens). An id the owner does not have gets the same "not found" panel as an unknown id.

### 2.2 Overview

- **Listing status.**
  - `DRAFT`, `REJECTED`: "Submit for review", and the rejection reason when there is one.
  - `PENDING_REVIEW`: waiting for an administrator.
  - `APPROVED`: link to the public page; edits are public at once.
  - `SUSPENDED`: the reason; the page is not public.
- **Setup checklist.** Phone, address, province, cuisine and weekly hours (required to submit), then an active table (required to take bookings). Each missing item links to the page that fixes it. A `422 PROFILE_INCOMPLETE` response marks the same items.
- **Today**, in the restaurant's time zone: reservations and covers from §3.1 with `from = to = today`, and the confirmed reservations of the day with a link to the full list.

### 2.3 Profile

- Fields and limits are those of SPEC-002: name, description, phone, website, price level 1–4, time zone, address line, locality, province, latitude and longitude (both or neither), cuisines.
- **Time zone** is a list of IANA zones that always contains `Asia/Phnom_Penh` (the default) and the saved value. `409 TIME_ZONE_LOCKED` keeps the old zone and explains why.
- The web address (`slug`) is shown, not edited (§9.1 #4).
- Saving sends a `PATCH` with only the changed fields; a cleared optional field is sent as `null`.

### 2.4 Opening hours

- **Weekly:** seven days, up to 3 intervals each. A closing time earlier than the opening time is shown as "next day". Saving replaces the week (`PUT /hours`).
- **Exceptions:** a list of upcoming dates; add or change one as closed or with its own intervals and an optional note; remove one.
- Equal times and overlapping intervals are rejected in the browser and by the API.

### 2.5 Photos

- Upload one file at a time with a required description (alt text, 1–200 characters). JPEG, PNG or WebP, at most 5 MB, at most 20 photos. The browser checks type and size before sending; the API checks the file content.
- Set the cover, move a photo up or down, edit the description, delete after confirmation.

### 2.6 Menu

- Sections (name, description, visible) and items (name, description, USD price, visible, section). Add, edit, hide, move up or down, delete after confirmation. Deleting a section states how many items go with it.
- The price field accepts up to 8 digits and 2 decimals and is sent as a string (NFR-010). It is never converted to a floating-point number.

### 2.7 Tables and booking rules

- **Tables:** label, smallest and largest party, area, active. `409 TABLE_IN_USE` on delete offers "Deactivate" instead. Deactivating keeps existing reservations, and the dialog says so.
- **Booking rules:** the eight SPEC-003 settings with their ranges and steps, saved together (`PUT /booking-settings`). The page says that the cancellation cutoff applies to existing reservations too, and the other rules to new bookings only.

### 2.8 Reservations

- `from` and `to` default to today in the restaurant's time zone (at most 31 days, as the API allows), with a status filter, 20 per page, ordered by start time.
- Each row shows time, party size, table, guest name and phone (or "No phone"), notes, reference and status.
- Actions, shown only when the API can accept them:

| Action | Shown when | Confirmation |
|---|---|---|
| Cancel | `CONFIRMED` and before the start | Dialog with a required reason (1–500 characters); it says the customer sees it |
| Complete | `CONFIRMED` and at or after the start | Dialog; final |
| No-show | `CONFIRMED` and at or after the start | Dialog; final |

- A "Refresh" button, and a reload when the browser tab becomes visible again (§9.1 #5).

### 2.9 Analytics

- Date range, default the last 30 days ending today, at most 366 days. Future dates are allowed, for planning.
- Totals (reservations and covers) and one tile per status.
- A bar chart of covers per day, or per month when the range is longer than 62 days, drawn with HTML and CSS, followed by a table with the same numbers. The table is the accessible version of the chart.

### 2.10 Loading, errors and kept pages

- Each page loads its own data on the client. Next.js keeps earlier pages mounted (SPEC-004 §10), so effects run again when a page is shown: lists reload, and a form is reset from the server only if it has no unsaved edits.
- Client validation mirrors the API limits and shows localized messages. A server field error (`errors[].field`, such as `address.province` or `weekly[1]`) is attached to its input with a localized message; an unknown field shows a general one. Focus moves to the first invalid field.
- `409 CONCURRENT_MODIFICATION`: show a message, reload the saved data, keep what was typed.

### 2.11 Localization and accessibility

- All interface text is in the `en` and `km` catalogs. Restaurant content is shown as entered.
- Dates and times are in the restaurant's time zone, formatted by `format.ts`; money by `formatMoney`.
- Same bar as SPEC-004: keyboard use, visible focus, labelled controls, announced errors and results, 320 px width without sideways scrolling, automated WCAG 2.2 A and AA rules.

## 3. Interfaces

### 3.1 New: booking analytics (FR-023)

`GET /api/v1/owner/restaurants/{id}/analytics?from=YYYY-MM-DD&to=YYYY-MM-DD`

- `RESTAURANT_OWNER` who is a member of the restaurant; otherwise `404` (another restaurant), `403` (other role), `401`.
- `from` and `to` are local dates in the restaurant's time zone, both inclusive. Defaults: `to` = today, `from` = `to` − 29 days. `from ≤ to`, at most 366 days. Unknown or invalid parameters → `400 VALIDATION_FAILED`.
- A reservation belongs to the local date on which it starts.
- `covers` in `totals` and in `days` counts guests of `CONFIRMED` and `COMPLETED` reservations (§9.1 #1). `byStatus` gives guests for every status.
- `days` has one entry per date in the range, including empty ones. The response holds no personal data.

```json
{
  "from": "2026-12-13", "to": "2026-12-14", "timeZone": "Asia/Phnom_Penh",
  "totals": { "reservations": 4, "covers": 9 },
  "byStatus": {
    "CONFIRMED": { "reservations": 3, "covers": 9 },
    "COMPLETED": { "reservations": 0, "covers": 0 },
    "CANCELLED": { "reservations": 1, "covers": 2 },
    "NO_SHOW":   { "reservations": 0, "covers": 0 }
  },
  "days": [
    { "date": "2026-12-13", "confirmed": 0, "completed": 0, "cancelled": 0, "noShow": 0, "covers": 0 },
    { "date": "2026-12-14", "confirmed": 3, "completed": 0, "cancelled": 1, "noShow": 0, "covers": 9 }
  ]
}
```

One grouped query over `reservations` (restaurant, start instant range, local date, status), served by the existing index `reservations_restaurant_starts_idx`.

### 3.2 Existing APIs used

SPEC-002 §3.1 (restaurants, submit, hours, exceptions, images, menu), `GET /cuisines`, and SPEC-003 §3.1 (booking settings, tables, owner reservations). No change to them.

### 3.3 Web client

- `lib/api/owner.ts`: typed calls for §3.1 and §3.2.
- `lib/api/client.ts`: accepts a `FormData` body for the photo upload (no JSON content type); the 401 refresh and retry stay as they are.

## 4. Data Changes

None. No migration.

## 5. Edge Cases & Error Handling

| Case | Expected behaviour |
|------|--------------------|
| Owner with no restaurant | Empty state with "Add your first restaurant" |
| Another owner's restaurant id in the URL | "Not found" panel; no data from that restaurant (FR-006) |
| Submit with missing fields | `422`; the checklist marks them with links |
| Photo over 5 MB, wrong type, or the 21st | Rejected with a localized message; nothing stored |
| Price `12.505`, `-1`, `abc` | Field error; nothing sent |
| Reorder after the list changed elsewhere | `400`; reload the list and say so |
| Delete a table that has reservations | Explain and offer "Deactivate" |
| Cancel, complete or no-show a reservation that changed meanwhile, or with a wrong browser clock | `409`; show the message and reload the row |
| Analytics range over 366 days or `to` before `from` | Field error; nothing requested |
| Session expires while editing | One refresh and retry; if that fails, sign-in with `next`; unsaved input is lost |

## 6. Acceptance Criteria → Test Cases

| Criterion (Given / When / Then) | TC ID | Type |
|---------------------------------|-------|------|
| FR-023: Given 3 confirmed and 1 cancelled reservation in the range, the response reports 3 confirmed and 1 cancelled, covers, and a daily series with empty days | TC-123 | integration |
| FR-023: days and range ends follow the restaurant's time zone, including a daylight-saving change | TC-124 | integration |
| FR-023, NFR-005: invalid ranges and parameters are rejected; defaults are the last 30 days | TC-125 | integration |
| FR-023, FR-006, NFR-001: only a member owner gets figures; no personal data | TC-126 | integration |
| FR-008: the hours editor builds the request, marks overnight intervals and rejects equal or overlapping times | TC-127 | unit |
| FR-009: the table form validates, shows a taken label, and offers deactivation for a used table | TC-128 | unit |
| FR-008: the booking-rules form sends all eight settings within their ranges | TC-129 | unit |
| FR-018, NFR-010: prices are sent as two-decimal USD strings; invalid input is refused | TC-130 | unit |
| FR-021: a wrong type or oversized photo is refused before sending; a description is required | TC-131 | unit |
| FR-014: each action is offered only in its allowed state and time, with its confirmation | TC-132 | unit |
| FR-023: the analytics page shows totals, per-status figures, chart and matching table, and an empty state | TC-133 | unit |
| FR-007, NFR-005: the profile form sends only changes and shows server field, time-zone and concurrency errors | TC-134 | unit |
| FR-007, FR-020: create, fail to submit while incomplete, complete, submit; after approval the public page shows it; a rejection shows its reason | TC-135 | e2e |
| FR-007: an edit to an approved restaurant is public at once; the time zone is locked while reservations are upcoming | TC-136 | e2e |
| FR-008: changed weekly hours and a closed date change the public page and the offered times | TC-137 | e2e |
| FR-021: upload, describe, set cover, reorder and delete photos; the public page follows | TC-138 | e2e |
| FR-018: add sections and items, reorder, hide an item (not shown to customers), delete | TC-139 | e2e |
| FR-009, FR-008: adding a table makes the restaurant bookable; a used table is deactivated, not deleted; booking rules change the offered times | TC-140 | e2e |
| FR-014: list and filter a day's reservations; cancel with a reason that the customer then sees | TC-141 | e2e |
| FR-023: the analytics page and overview match the reservations made | TC-142 | e2e |
| FR-006, NFR-001: another owner gets "not found" on every page; a customer gets "no access" | TC-143 | e2e |
| NFR-009: every owner page works in Khmer, with Khmer dates; restaurant content stays as entered | TC-144 | e2e |
| Every owner page passes the automated WCAG 2.2 A and AA rules in both languages and fits 320 px | TC-145 | e2e |
| Tables, menu items and cancellation work with the keyboard only; errors are announced and focused | TC-146 | e2e |

Complete and no-show need a reservation that has started, which the public API cannot create on demand. Their screen behaviour is covered by TC-132 with a mocked API, and the API transitions by the SPEC-003 integration tests. No end-to-end test clicks them.

TC-035 (`e2e/auth.spec.ts`) still expects the "My restaurants" heading.

## 7. Security / Performance Notes

- Tenant isolation stays in the backend: every call goes through `RestaurantAccess`; the new endpoint does too.
- Guest names and phone numbers appear only on the owner's reservation list and overview, and are never logged.
- Owner-entered text is rendered as text, never as HTML.
- Analytics reads at most one restaurant's reservations over 366 days. Load targets are Phase 8 (NFR-007).

## 8. Files Expected to Change

- `apps/api/src/main/java/com/restaurantbooking/api/booking/**` (`api/OwnerAnalyticsController.java`, `application/OwnerAnalyticsService.java`, `application/BookingViews.java`, `infrastructure/ReservationRepository.java`)
- `apps/api/src/test/java/com/restaurantbooking/api/booking/**` (`OwnerAnalyticsIT`)
- `apps/web/src/app/[locale]/owner/**`
- `apps/web/src/components/owner/**` (new); `components/account/AccountViews.tsx` (owner placeholder removed)
- `apps/web/src/lib/api/**` (`owner.ts` new, `client.ts`, `types.ts`, `errorMessages.ts`), `apps/web/src/lib/i18n/**`
- `apps/web/e2e/**` (`owner-*.spec.ts`, `support/**`)
- `README.md`, `docs/tests/TEST-PLAN.md`, `docs/traceability.md`

## 9. Open Questions

### 9.1 Choices made in this SPEC (approved by owner 2026-12-14)

1. **Covers** are guests of confirmed and completed reservations. Cancelled and no-show guests are excluded from the total and the daily figures, and shown per status.
2. **Analytics range:** at most 366 days, default the last 30. This confirms the limit FR-023 lists as "proposed"; approval is recorded in the FRD Change Log.
3. **One dashboard per restaurant.** `/owner` lists the restaurants; there is no combined view across them.
4. **The web address (`slug`) is not editable on screen.** Changing it breaks links customers have saved, and there are no redirects. The API still allows it.
5. **No live updates.** New bookings appear on "Refresh" or when the tab is shown again. No polling, sounds or notifications (notifications are post-MVP, FR-016).
6. **Reordering** photos, sections and items uses "Move up" and "Move down" buttons, not drag and drop.
7. **Confirmation dialogs** before complete, no-show and every delete.
8. **Owner screens meet the same bar as customer screens** (`en` and `km`, WCAG 2.2 AA rules), checked automatically. NFR-006 covers customer journeys only, so there is no second screen-reader review.
9. **Charts** are drawn with HTML and CSS plus a table; no chart library.

### 9.2 Deferred or not in scope

- **Phone and walk-in bookings entered by the owner.** No requirement or API exists, so tables taken this way are not blocked online. Adding it needs a change request. *Superseded 2026-12-16: CR-004 approved; FR-034 is specified in SPEC-010.*
- Changing the time or party size of a reservation; deleting a restaurant; staff accounts (D-007).
- Administrator dashboard: Phase 7 (PRD-008, PRD-014, FR-015, FR-024).
- Native-speaker review of the new Khmer text: before launch, with CHORE-013.

## 10. As Built (2026-12-14, CHORE-015)

- **Overview, today.** The reservation figure counts confirmed and completed bookings, the same basis as covers. The API's `totals.reservations` also counts cancelled and no-show ones.
- **Analytics, empty period.** Only the two totals and a message are shown; the status tiles, chart and table are left out.
- **Kept pages.** A form keeps the fields the user changed and takes the newly loaded value for the others.
- **Files beyond §8:** `components/ui/Button.tsx` (accepts `ref`), `components/ui/Field.tsx` (`TextAreaField`, `SelectField`), `lib/i18n/format.ts` (`formatMonth`).
- **Found, not fixed here:** BUG-004 (language links before the page is interactive; from SPEC-004).

