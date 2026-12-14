# SPEC-004: Customer frontend, English and Khmer, accessibility

> **Implements:** the customer interface of PRD-001 to PRD-005 and PRD-015, on top of the verified APIs of FR-001 to FR-005, FR-010 to FR-013, FR-018 and FR-025; NFR-006 (accessibility); NFR-009 (localization)
> **Decisions:** D-004, D-012, D-013, D-016; SPEC-001 §2.11 (browser session), SPEC-003 §3 (booking API)
> **Author / role:** Claude (Opus 5.5) / architect
> **Status:** Approved (written under the owner's instruction of 2026-12-14 to specify Phase 5); §9.1 choices approved by the owner on 2026-12-14
> **Last Updated:** 2026-12-14

---

## 1. Summary

Phase 5 builds the customer side of `apps/web`:
- home page, restaurant search with filters, and restaurant detail with the menu;
- the booking flow: date, party size, time, sign-in, confirmation;
- the customer's reservations, with cancellation, and the profile.

Every page exists in English and Khmer under `/en` and `/km` (D-012). Text comes from typed message catalogs, and dates and times are shown in the restaurant's time zone. The journeys meet the accessibility target in §9.1 #10, which is checked by automated tests, by keyboard-only end-to-end tests, and by a manual screen-reader review.

No API changes are needed: Phase 5 only uses the endpoints that SPEC-001 to SPEC-003 already verified.

## 2. Design

### 2.1 Routes (`apps/web/src/app/[locale]/…`)

`[locale]` is `en` or `km`; any other value returns the localized 404. `app/[locale]/layout.tsx` is the root layout, and it sets `<html lang>`.

| Route | Rendering | Content |
|---|---|---|
| `/{l}` | server | Home: search form (name, province, party size), cuisine links, the 6 newest restaurants |
| `/{l}/restaurants` | server | Search results with filters `q, cuisine, province, priceLevel, partySize, sort, page` |
| `/{l}/restaurants/{slug}` | server + client island | Detail: profile, images, address, opening hours and exceptions, menu, booking panel (client) |
| `/{l}/restaurants/{slug}/book?date=&partySize=&startsAt=` | client, `CUSTOMER` | Review and confirm a reservation |
| `/{l}/account` | client, any role | Account overview. For customers: the next 3 upcoming reservations and links |
| `/{l}/account/reservations?scope=upcoming\|past&page=` | client, `CUSTOMER` | Reservation list with Upcoming and Past tabs |
| `/{l}/account/reservations/{id}` | client, `CUSTOMER` | Reservation detail and cancellation; `?created=1` shows the confirmation banner |
| `/{l}/account/profile` | client, any role | Name, phone and preferred language (the existing `ProfileForm`, localized) |
| `/{l}/login`, `/{l}/register` | client | Existing forms, localized. Both honour a safe `next` (register gains this) |
| `/{l}/owner`, `/{l}/admin` | client | Existing placeholders, moved and localized. Built in Phases 6–7 |

Shared pieces:
- `not-found.tsx` and `error.tsx` under `[locale]`: localized, with no technical detail.
- `loading.tsx` / Suspense fallbacks with `aria-busy`.

### 2.2 Locale routing (`src/proxy.ts`, the Next.js 16 replacement for middleware)

- **Excluded paths** are not touched: `/api/**`, `/_next/**`, `/healthz/**`, `/favicon.ico` and files with an extension.
- **A path that starts with `/en` or `/km`** passes through. The response sets the cookie `rb_locale=<locale>` (`Path=/`, `SameSite=Lax`, 1 year, not HttpOnly, no secret).
- **Any other path** redirects with `307` to `/{locale}{path}{search}`. The locale is chosen in this order:
  1. the `rb_locale` cookie;
  2. the first `km` or `en` entry in `Accept-Language`;
  3. `en`.

  This also covers the pre-Phase-5 URLs (`/login`, `/account`, `/register?type=owner`).
- **`?lang=en|km` on a prefixed path** (amended 2026-12-14, BUG-004) redirects with `307` to the same path in that language, keeping the other parameters, and sets the cookie. The language links use it until the page is interactive, because the server-rendered fallback does not know the path. Without JavaScript the current page's own query parameters are not kept.
- **`next` parameters** are kept only if they pass `safeNext`. A `next` without a locale prefix gets the current locale added.
- **Language switcher (header):** a link to the same path and query in the other locale, with `hreflang` and `lang` on the label ("ខ្មែរ" carries `lang="km"`). If the user is signed in, it also saves `preferredLocale` with `PATCH /me` (best effort: a failure does not block the switch).
- **On sign-in:** if there is no `rb_locale` cookie and the user's `preferredLocale` differs from the URL locale, the redirect target uses `preferredLocale`.

### 2.3 Message catalogs and formatting (`src/lib/i18n/`)

- **Catalogs.** `messages/en.ts` (`as const`) defines the keys. `messages/km.ts` has type `Messages`, which is derived from `en`, so a missing or extra key fails `tsc`. Values use `{name}` placeholders. Khmer has no plural forms; English plurals use `Intl.PluralRules` through `{count}` variants (`one` / `other`).
- **Access.**
  - `getMessages(locale)` returns the catalog for server components.
  - `<I18nProvider locale messages>` and `useT()` serve client components.
  - `t(key, values)` throws on a missing placeholder in development and tests, so these errors surface in tests rather than in production.
- **What the catalogs cover:** all UI text, including:
  - error messages mapped from API `code`s (§3.3);
  - province names by code (`KH-1` … `KH-25`);
  - status names;
  - page titles and descriptions (`generateMetadata`, with `alternates.languages` for `en`/`km`).
- **What stays as entered (PRD-015):** restaurant names, descriptions, menu text, notes and image alt text. They get no `lang` attribute, because their language is unknown.
- **Cuisine names:** `nameKm` under `km` and `nameEn` under `en`.
- **`format.ts`** (all functions are pure and take the locale and the zone explicitly):
  - `formatDate(localDate, locale)`: full weekday, day, month and year. `localDate` is a `YYYY-MM-DD` string formatted with `timeZone: "UTC"`, so the date never shifts.
  - `formatTime(instant, zone, locale)` and `formatDateTime(instant, zone, locale)`: always the restaurant's zone (§9.1 #9). `zoneLabel(zone, locale)` uses `timeZoneName: "short"`, e.g. "GMT+7".
  - `formatMoney({amount, currency}, locale)`: `Intl.NumberFormat(…, {style: "currency"})` applied to the decimal **string** (no `parseFloat`), so `"8.50"` shows as `$8.50` exactly (NFR-010).
  - `weekdayName(isoDay, locale)` for 1 = Monday … 7 = Sunday (SPEC-002 §2.2).
  - `todayIn(zone)` returns the restaurant's calendar date.
  - Digits are Latin in both locales (`numberingSystem: "latn"`, §9.1 #3).
- **Fonts.** `next/font/google` loads Noto Sans Khmer (subsets `khmer`, `latin`), self-hosted at build time. Under `km`, `--font-sans` and `--font-serif` start with Noto Sans Khmer, and body text gets `line-height: 1.75`.

### 2.4 Data access

**Public data is fetched on the server** by `src/lib/api/server.ts`.
- `fetch(`${resolveApiOrigin()}/api/v1/…`, {cache: "no-store"})`, inside Suspense boundaries, as `cacheComponents` requires.
- API `404` → `notFound()`. Other non-2xx → throw (localized `error.tsx`).
- The search page builds its API query with `toApiSearch(searchParams)`:
  - It forwards only known parameters whose values are valid: `q` is 1–100 characters; `cuisine` is a slug; `province` matches `KH-[1-25]`; `priceLevel` is 1–4; `partySize` is 1–50; `sort` is `name` or `newest`; `page` is 0 or more.
  - Invalid values are dropped, and the page shows a notice that those filters were ignored.
- No user token is ever used on the server.

**Customer data is fetched in the browser** with the existing `apiFetch` (in-memory access token, refresh on `401`, SPEC-001 §2.11).
- `src/lib/api/booking.ts`: typed calls `getAvailability`, `createReservation(slug, body, idempotencyKey)`, `listMyReservations`, `getMyReservation`, `cancelMyReservation`.
- `src/lib/api/types.ts` mirrors the exact shapes of SPEC-002 §3.4 and SPEC-003 §3.4.

### 2.5 Discovery and detail (FR-003, FR-004, FR-005, FR-018)

**Search form** (a GET `<form>`, so it works without JavaScript):
- name;
- cuisine (from `GET /cuisines`, sorted by the localized name);
- province (25 provinces, localized);
- price level;
- party size (1–20);
- sort.

**Results:**
- The heading shows the localized count ("12 restaurants").
- Each card shows the cover image or a placeholder, the name, the localized cuisines, the province and locality, and the price level (`$$` with the screen-reader text "Price level 2 of 4").
- Pagination uses links that keep the filters, with `aria-current="page"`.
- When there are no results, a message offers a link that clears the filters.

**Detail page:**
- The gallery has alt text from `altText`, or `""` with a visible caption when it is missing.
- Phone and website: a `tel:` link, and an external website link (`rel="noopener noreferrer"`). A missing phone, website or description shows "Not provided" (PRD-003).
- Opening hours are shown as a table with a row per weekday, either the intervals or "Closed". Overnight intervals are shown as "22:00 – 02:00 (next day)". Upcoming exceptions come with their note.
- The menu section lists sections and items with exact prices, or shows "No menu published". Menu items are display only: no ordering (PRD-003).
- An in-page link "Book a table" moves focus to the booking panel.

### 2.6 Booking flow (FR-010, FR-011, PRD-004, PRD-005)

1. **Booking panel** on the detail page (client):
   - If `booking.bookable` is false, it shows "Online booking is not available for this restaurant yet" and no controls.
   - **Date:** a native date input, with `min = todayIn(zone)` and `max = min + horizonDays`, matching the API's inclusive rule. The selected date is repeated in words in the page locale.
   - **Party size:** a select from `partySizeMin` to `partySizeMax`. The default is 2, clamped to the allowed range.
   - The initial values come from `?date=&partySize=` on the detail URL, so the back links from the confirmation page restore them.
   - **Find times** calls availability. The times are a radio group (`<fieldset>` with legend "Available times on {date}") labelled with `formatTime(startsAt, zone)`. A note says "Times are in the restaurant's local time ({zoneLabel})", and the result count is announced in a polite live region.
   - **No times:** "No tables are available for {n} people on {date}. Try another date or party size."
2. **Continue**, with a time selected:
   - signed-in customer: go to `/{l}/restaurants/{slug}/book?date&partySize&startsAt`;
   - signed out: go to `/{l}/login?next=<that URL>`. The login page links to register with the same `next`;
   - signed in as an owner or admin: the panel shows "Booking needs a customer account" and has no Continue button.
3. **Review page** (`RequireRole CUSTOMER`):
   - It fetches the restaurant detail and checks the chosen slot against fresh availability. If the slot is gone, it shows the unavailable message and a link back.
   - It shows the restaurant, the date and time with the zone, the party size, the duration, and the cancellation policy ("You can cancel until {deadline}", computed as `startsAt − customerCancelCutoffMinutes`).
   - A notes textarea (0–500 characters) has a live counter.
   - **Confirm reservation** sends `POST /restaurants/{slug}/reservations` with the `Idempotency-Key` described in §2.7.
   - A `201` or `200` goes to `/{l}/account/reservations/{id}?created=1`.
4. **Confirmation:** a status banner "Reservation confirmed", the reference, and the details. Focus moves to the banner heading.

### 2.7 Idempotency in the browser

- The review page holds `{key, fingerprint}` in component state, where `fingerprint = slug|startsAt|partySize|notes`.
- A submission reuses the key when the fingerprint is unchanged, which covers a retry after a network error or a `5xx`. Otherwise it creates a new `crypto.randomUUID()`, which matches `^[A-Za-z0-9_-]{1,100}$`.
- The submit button is disabled while a request is in flight.
- A page reload loses the key. The server still refuses a second booking at the same time and restaurant (`OVERLAPPING_RESERVATION`), and the UI then links to the existing reservation list.

### 2.8 Reservations and profile (FR-012, FR-013, FR-002)

**List:**
- Tabs are links (`aria-current`) to `scope=upcoming` and `scope=past`, 10 per page.
- Each item shows the restaurant (a link to its detail page), the date and time in the restaurant's zone, the party size, the reference, and the status. The status is shown as text with an icon and is never conveyed by colour alone.
- Empty states link to search.

**Detail:**
- It shows the same fields plus notes, the cancellation deadline, and, when cancelled, who cancelled and the reason. A restaurant's reason is shown as entered.
- **Cancel reservation** appears only when `cancellable`. It opens a modal `<dialog>` with an optional reason (0–500), **Cancel reservation** and **Keep reservation** buttons, `Esc` to close, a focus trap, and focus returned to the opener.
- On success, the page shows the updated status, and a polite live region announces "Reservation cancelled".
- When `cancellable` is false and the status is `CONFIRMED`, the page shows "The cancellation deadline has passed. Please contact the restaurant." and the phone link.

**Profile:** the existing `ProfileForm`, localized. Clearing the phone sends `null`. Changing the preferred language also switches the URL locale.

### 2.9 Accessibility (NFR-006)

**Page structure:**
- A skip link "Skip to main content" is the first focusable element.
- Landmarks: `header`, `nav[aria-label]`, `main#main`, `footer`.
- One `h1` per page, and headings in order.
- After a client-side step change (search results, booking steps, cancellation), focus moves to the new heading or the status message.

**Forms:**
- Every control has a visible `<label>`.
- Errors are linked with `aria-describedby` and set `aria-invalid`.
- When a submit fails, a `role="alert"` summary appears, and focus moves to the first invalid field.
- Client validation mirrors the API rules. Server field errors are mapped to localized messages (§3.3).

**Visual and interaction:**
- Visible focus: `outline: 2px solid` with an offset on every interactive element, never removed.
- Contrast is at least 4.5:1 for text and 3:1 for UI parts.
- Targets are at least 24×24 CSS px.
- `prefers-reduced-motion` turns off transitions.
- Status is never shown by colour alone. Images without alt text are decorative.
- Pages reflow at 320 px width.

**Native controls first:** radio groups for times, `<select>` for party size, `<dialog>` for the confirmation. There are no custom ARIA widgets.

### 2.10 Header and layout

- **Header:** brand link, "Restaurants", "My reservations" (customers), the language switcher, and Sign in / Create account or Account / Sign out.
- **Footer:** a short notice that payment is not collected online (initial release).
- **Root redirect:** `/` redirects in the proxy (§2.2); `app/page.tsx` is removed.

## 3. Interfaces

### 3.1 API calls (all exist; no backend changes)

| Page | Calls |
|---|---|
| Home | `GET /restaurants?sort=newest&size=6`, `GET /cuisines` |
| Search | `GET /restaurants?…`, `GET /cuisines` |
| Detail | `GET /restaurants/{slug}`, `GET /restaurants/{slug}/menu`; client: `GET /restaurants/{slug}/availability` |
| Review | `GET /restaurants/{slug}`, `GET …/availability`, `POST /restaurants/{slug}/reservations` |
| Reservations | `GET /me/reservations`, `GET /me/reservations/{id}`, `POST /me/reservations/{id}/cancel` |
| Profile, auth | `GET`/`PATCH /me`, `/auth/*` (unchanged) |

### 3.2 Module interfaces (`apps/web/src/lib`)

```ts
// i18n
export const LOCALES = ["en", "km"] as const; export type Locale = (typeof LOCALES)[number];
export function isLocale(v: string): v is Locale;
export function resolveLocale(input: { pathLocale?: string; cookie?: string; acceptLanguage?: string }): Locale;
export function localizePath(path: string, locale: Locale): string;        // "/account" -> "/km/account"; keeps query
export type Messages = DeepStringRecord<typeof en>;                          // km must satisfy it
export function translate(messages: Messages, key: MessageKey, values?: Record<string, string | number>): string;
// format
export function formatDate(localDate: string, locale: Locale): string;
export function formatTime(instant: string, zone: string, locale: Locale): string;
export function formatDateTime(instant: string, zone: string, locale: Locale): string;
export function zoneLabel(zone: string, locale: Locale, at?: Date): string;
export function formatMoney(money: { amount: string; currency: "USD" }, locale: Locale): string;
export function weekdayName(isoDay: 1 | 2 | 3 | 4 | 5 | 6 | 7, locale: Locale): string;
export function todayIn(zone: string, now?: Date): string;                  // YYYY-MM-DD
export function addDays(localDate: string, days: number): string;
// search
export function toApiSearch(params: Record<string, string | string[] | undefined>): { query: URLSearchParams; ignored: string[] };
// errors
export function errorMessageKey(err: ApiError): MessageKey;                  // by code, then by status
```

### 3.3 Error mapping (API `code` → catalog key under `errors.`)

| Code | Shown as (en) | UI action |
|---|---|---|
| `SLOT_UNAVAILABLE`, `SLOT_NOT_OFFERED` | "This time is no longer available. Please choose another time." | Link back to the detail page with date and party size |
| `OVERLAPPING_RESERVATION` | "You already have a reservation here at an overlapping time." | Link to My reservations |
| `RESERVATION_LIMIT_REACHED` | "You can have at most 5 upcoming reservations." | Link to My reservations |
| `CANCELLATION_WINDOW_PASSED` | "The cancellation deadline has passed. Please contact the restaurant." | Reload the reservation |
| `INVALID_STATUS_TRANSITION` | "This reservation can no longer be changed." | Reload the reservation |
| `IDEMPOTENCY_KEY_REUSED` | "Please submit the form again." | New key |
| `VALIDATION_FAILED` | Per-field messages (`errors.field.<field>`), else "Please check the highlighted fields." | Focus the first invalid field |
| `NOT_FOUND` / 404 | "We couldn't find this page." | Localized 404 |
| 401 after refresh fails | — | Redirect to login with `next` |
| 403 | "This action needs a customer account." | — |
| 429 | "Too many attempts. Please wait a minute and try again." | — |
| Network error / 5xx | "Something went wrong. Please try again." | Retry with the same idempotency key |

The API's English `detail` text is never shown under `km`. Under `en`, the catalog text is shown too, so both locales behave the same.

## 4. Data Changes

None. There is no migration and no API change.

The web app gains:
- the `rb_locale` cookie (a non-sensitive preference);
- the dev dependency `@axe-core/playwright`;
- the Noto Sans Khmer font files, bundled at build time.

## 5. Edge Cases & Error Handling

| Case | Expected behaviour |
|---|---|
| `/fr/restaurants` or `/xx` | Not a locale: redirected to `/{l}/fr/restaurants`, which shows the localized 404 |
| `/restaurants?q=x` with cookie `km` | `307` to `/km/restaurants?q=x` |
| No cookie, `Accept-Language: km-KH,km;q=0.9,en;q=0.8` | Redirect to `/km/...` |
| `/en/login?next=//evil.example` | `next` ignored; after login the role home is used |
| Search with `priceLevel=9&partySize=abc` | Those filters ignored with a notice; the other filters apply; no error page |
| Unknown, suspended or pending restaurant slug | Localized 404 (API `404`) |
| Restaurant with no images, website, phone, description or menu | Placeholders and "Not provided" / "No menu published"; no broken images |
| `bookable` false | Panel explains that booking is unavailable; no date controls |
| Browser time zone differs from the restaurant's (e.g. `America/Los_Angeles` vs `Asia/Phnom_Penh`) | "Today", the date limits and every time use the restaurant's zone, with the zone label |
| Date typed outside min/max (e.g. by keyboard) | Inline error "Choose a date between {min} and {max}"; no API call |
| Availability returns no slots | Empty message with the date and party size |
| Slot taken between selection and confirmation | Review page or `409 SLOT_UNAVAILABLE` message with a link back; the slot is not listed after the refresh |
| Signed out at Continue | Login with `next`; after login or registration the review page opens with the same selection |
| Owner or admin opens the review URL | `RequireRole` access message (the API would return `403` anyway) |
| Network error on Confirm | Error message; retry reuses the same `Idempotency-Key`; at most one reservation |
| Notes edited after a failed submit | New key; no `422` |
| Double-click on Confirm | Button disabled while in flight; one request |
| Access token expires on the review page | `apiFetch` refreshes once; if refresh fails, redirect to login with `next` |
| Reservation id of another customer or unknown | Localized "not found" (API `404`) |
| Cancel after the deadline passed while the page was open | `409 CANCELLATION_WINDOW_PASSED` message; status reloaded |
| Khmer text in headings and buttons | Noto Sans Khmer; no clipped glyphs (line height); buttons grow with text |
| API unreachable during server render | Localized `error.tsx` with a retry button; no stack trace or URL |
| JavaScript disabled | Home, search and detail (profile, hours, menu) render; the booking panel shows "Enable JavaScript to book" |

## 6. Acceptance Criteria → Test Cases

| Criterion (Given / When / Then) | TC ID | Type |
|---|---|---|
| NFR-009: every `en` key exists in `km` with the same placeholders, no empty values; `km` has no extra keys | TC-100 | unit |
| NFR-009, FR-012: dates, times, zone labels, weekday names and USD amounts are formatted per locale in the restaurant's zone, with Latin digits and exact decimals | TC-101 | unit |
| NFR-009: locale resolution order (path, cookie, Accept-Language, default); `localizePath`; `next` keeps the locale and stays same-site | TC-102 | unit |
| FR-004: `toApiSearch` forwards only valid known filters and reports ignored ones | TC-103 | unit |
| FR-010: booking panel limits dates to the restaurant-zone horizon and party size to the restaurant's range; renders times as a radio group; empty, error and not-bookable states | TC-104 | unit |
| FR-011: review form keeps the idempotency key on retry, renews it when inputs change, blocks double submit, and maps each error code to its message and action | TC-105 | unit |
| FR-013: cancel dialog appears only when cancellable, traps and returns focus, closes on Esc, and handles `CANCELLATION_WINDOW_PASSED` | TC-106 | unit |
| NFR-009: language switcher keeps path and query, marks the current locale, and saves `preferredLocale` when signed in | TC-107 | unit |
| FR-003, FR-004: Given approved restaurants, when a visitor searches by name and filters by cuisine, province, price level and party size, then only matching restaurants are listed, with pagination and an empty state; the list works without JavaScript | TC-108 | e2e |
| FR-005, FR-018: detail shows profile, localized cuisines and province, images with alt text, weekly hours and exceptions, the menu with exact USD prices, and "Not provided" for missing data; an unknown slug shows the localized 404 | TC-109 | e2e |
| FR-010, FR-011, FR-001: Given a signed-out visitor, when they choose date, party and time, sign in, and confirm, then a reservation is created and the confirmation shows the reference and the chosen local time; it appears under Upcoming | TC-110 | e2e |
| FR-011, NFR-002: Given two customers on the same last time, when both confirm, then one is confirmed and the other sees the localized unavailable message with a link back, and that time is no longer offered | TC-111 | e2e |
| FR-011: owners and admins see "Booking needs a customer account"; a restaurant without active tables shows booking unavailable | TC-112 | e2e |
| FR-012, FR-013: customer sees upcoming and past reservations, opens one, cancels it through the dialog, and sees it under Past; a reservation past the cutoff shows no cancel button and the deadline message | TC-113 | e2e |
| FR-002: customer updates name, clears phone and changes the preferred language; the values persist after reload | TC-114 | e2e |
| NFR-009: switching to Khmer sets `/km/...`, `lang="km"`, Khmer UI text, Noto Sans Khmer, and Khmer dates, while restaurant content stays as entered; the choice persists via the cookie; `/` and `Accept-Language: km` redirect to `/km` | TC-115 | e2e |
| NFR-006: no axe violations (WCAG 2.0/2.1/2.2 A and AA rules) on home, search, detail, review, confirmation, reservation list, reservation detail with the dialog open, profile, login and register, in both locales, on desktop and mobile | TC-116 | e2e |
| NFR-006: the whole journey (search → detail → time → confirm → cancel) works with the keyboard only; every focused control has a visible focus indicator; the skip link moves focus to main | TC-117 | e2e |
| NFR-006: invalid form input is announced (`role="alert"` summary), fields carry `aria-invalid` and `aria-describedby`, and focus moves to the first invalid field; booking errors are announced | TC-118 | e2e |
| FR-001, FR-025: unprefixed legacy URLs redirect to the locale-prefixed page; login and register keep `next` | TC-119 | e2e |
| NFR-006: a person completes the booking journey and the cancellation with VoiceOver (macOS Safari) in English and Khmer; controls, times, errors and status changes are announced understandably | TC-120 | manual |
| NFR-009, FR-010: a browser in `America/Los_Angeles` sees Phnom Penh "today", date limits and times for a Phnom Penh restaurant | TC-121 | e2e |
| FR-004, FR-005: invalid search parameters show the ignored-filters notice; the API unreachable during render shows the localized error page without technical detail | TC-122 | unit (error page), e2e (notice) |

Existing tests updated by this SPEC:
- TC-033, TC-034 and TC-035 (`e2e/auth.spec.ts`) move to `/en/...` paths. Their English labels stay the same.
- The Phase 1 foundation checks `src/app/page.test.tsx` and `e2e/smoke.spec.ts` (home heading) follow the new home page and the `/` → `/en` redirect. They have no TC ID (CHORE-004).

## 7. Security / Performance Notes

- **Unchanged from SPEC-001:**
  - The access token stays in memory. The server never receives or stores customer tokens; public server rendering uses no credentials.
  - `next` targets go through `safeNext`.
  - The browser never sends role, price, table or status values for authorization; the API decides.
- **External links:** owner-entered website links use `rel="noopener noreferrer"`. Owner-entered text is rendered as text (React escaping), never as HTML.
- **`rb_locale`** holds only `en` or `km`. Any other value is ignored.
- **Personal data:** no logging of names, phone numbers or notes in the browser console or in server logs.
- **Performance:**
  - Public pages are rendered per request without caching (§9.1 #5); caching is a Phase 8 topic (NFR-007).
  - Images use `loading="lazy"` (except the first gallery image) and fixed aspect-ratio boxes to avoid layout shift.
  - The Khmer font is subset and self-hosted.

## 8. Files Expected to Change

- `apps/web/src/proxy.ts` (new)
- `apps/web/src/app/[locale]/**` (new route tree, incl. `layout.tsx`, `page.tsx`, `not-found.tsx`, `error.tsx`, `restaurants/**`, `account/**`, `login`, `register`, `owner`, `admin`); `apps/web/src/app/layout.tsx`, `page.tsx`, `account/`, `login/`, `register/`, `owner/`, `admin/` (moved or removed); `apps/web/src/app/globals.css`
- `apps/web/src/lib/i18n/**` (new: `config.ts`, `messages/en.ts`, `messages/km.ts`, `translate.ts`, `format.ts`, `I18nProvider.tsx`)
- `apps/web/src/lib/api/**` (`server.ts`, `booking.ts`, `types.ts`, `search.ts`, `errorMessages.ts`; `client.ts` unchanged)
- `apps/web/src/lib/auth/**` (`redirect.ts`: locale-aware `next`; `types.ts`: `ROLE_HOME` per locale)
- `apps/web/src/components/**` (header, language switcher, skip link, footer, discovery, restaurant detail, booking panel, review form, reservations, cancel dialog; localized auth forms and `RequireRole`)
- `apps/web/e2e/**` (new specs, `support/seed.ts`, updated `auth.spec.ts`), `apps/web/playwright.config.ts`
- `apps/web/package.json`, `package-lock.json` (`@axe-core/playwright` dev dependency)
- `README.md` (routes, locale), `docs/tests/TEST-PLAN.md`, `docs/traceability.md`

## 9. Open Questions

### 9.1 Choices made in this SPEC (approved by owner 2026-12-14)

1. **Locale in the URL for every page.** All pages live under `/en` or `/km`, including auth, owner and admin. Bare URLs redirect using the cookie, then `Accept-Language`, then English. Old links keep working through the redirect.
2. **No i18n library.** Typed catalogs plus `Intl` cover the needs (no plurals in Khmer, few in English), with no runtime dependency, and TypeScript enforces key parity.
3. **Latin digits in Khmer.** Times, prices, references and phone numbers use 0–9 in both languages, so they match what restaurants and SMS show. Month and weekday names are Khmer.
4. **Font:** Noto Sans Khmer, self-hosted through `next/font`.
5. **Rendering:** home, search and detail are rendered on the server per request with no cache (fresh after owner edits; searchable; work without JavaScript). Booking and account pages are rendered in the browser, because the access token lives only there.
6. **Date selection:** the native date input, bounded by the booking horizon, with the chosen date repeated in words in the page language. No custom calendar widget.
7. **Signing in during booking:** the selection travels in the `next` URL. Nothing is stored on the server before confirmation, and the slot is not held.
8. **Idempotency key per submission,** held in memory and renewed when the inputs change (§2.7).
9. **Times always in the restaurant's time zone,** with the zone label; never converted to the browser's zone.
10. **Accessibility target: WCAG 2.2 level AA** for the customer journeys. NFR-006 says "target conformance level is to be confirmed": approving this choice confirms it, and the FRD records it in its Change Log.
11. **Screen-reader review (TC-120) is done by a person** (the owner or a tester they name) with VoiceOver on macOS Safari. Claude provides the steps and records the result. NFR-006 stays Approved until TC-120 is recorded as passed; NFR-009 can be Verified on its automated TCs.
12. **Khmer text:** Claude drafts the `km` catalog in Phase 5; a native speaker reviews it before launch (D-012). The review is a launch gate tracked as its own TODO row, not a Phase 5 gate.
13. **Preferred language:** switching language while signed in saves `preferredLocale`. At sign-in, `preferredLocale` is used only when the browser has no `rb_locale` cookie.
14. **Owner and admin pages** move under the locale prefix with their current placeholder text localized; their real screens come in Phases 6–7.
15. **Menu on the detail page** as a section with an in-page link, not a separate page.
16. **End-to-end test data** is created through the public API: an owner, a restaurant approved by the bootstrap admin, tables and settings. The admin credentials come from the repo-root `.env` (loaded with `process.loadEnvFile` when present) or `E2E_ADMIN_EMAIL` / `E2E_ADMIN_PASSWORD`; nothing is committed.

### 9.2 Deferred

- Owner dashboard (Phase 6, PRD-006, PRD-007, PRD-011, PRD-013) and admin dashboard (Phase 7, PRD-008, PRD-014).
- Native-speaker review of the Khmer catalog: before launch (D-012).
- Caching, performance budgets and Lighthouse targets: Phase 8 (NFR-007, FR-Q-008).
- Maps and directions: not in the MVP (D-014).
- Notifications (FR-016) and reviews (FR-017): post-MVP.

## 10. As-built notes (CHORE-009, 2026-12-14)

None of these changes an approved §9.1 choice. Each departs from, or adds to, the design text above.

| § | As built | Why |
|---|---|---|
| 2.1, 2.4, 2.9 | Home, search and detail set `export const instant = false` and have no Suspense boundary or `loading.tsx`. Pages that render in the browser have a Suspense fallback with `aria-busy` | A streamed fallback would leave those pages empty without JavaScript |
| 2.2 | The proxy sets `rb_locale` only on document requests, and not on `/{l}/login` or `/{l}/register` | Link prefetches must not change the language, and §9.1 #13 needs a browser that can still have no cookie at sign-in |
| 2.2, 2.8 | Every change of language is a full page load (plain link or `location` call) | With `cacheComponents`, a client-side change kept the other-language layout mounted but hidden: two `<main>`, duplicate ids |
| 2.2 | Registration saves the page's language to the new account and never switches language | A new account defaults to `en`, which sent a visitor on `/km/register` to English. `POST /auth/register` has no language field |
| 2.3 | Khmer month and weekday names and the Khmer USD pattern are built into `format.ts`. `formatTime` and `zoneLabel` take no locale; the zone shows as "GMT+7" in both languages | Chrome has no Khmer date or number data and silently falls back to English |
| 2.3, 3.2 | `translate()` also takes the locale (plural rules). Client components use `useI18n()` (`locale`, `t`, `href`), not `useT()` | |
| 2.3 | Khmer font and line height are applied with `:lang(km)` rules, not by changing `--font-sans` | The Tailwind theme uses `@theme inline` |
| 2.5 | A gallery image without alt text gets the caption "Photo {n} of {name}"; an image with alt text has no caption | A caption repeating the alt text is read twice |
| 2.5, 5 | An unknown restaurant returns HTTP `200` with `noindex` and the localized 404, drawn by JavaScript. Unknown paths return `404`, also drawn by JavaScript. Both are blank without JavaScript | Next.js 16 with `cacheComponents` sends the status before a request-time `notFound()` |
| 2.6 | When the chosen time is already inside the cancellation window, the review page says the booking cannot be cancelled online | "You can cancel until {a past time}" is misleading |
| 2.7 | The idempotency key is 32 hex characters from `crypto.getRandomValues`; it is also cleared after a success | `crypto.randomUUID` does not exist on a plain-http LAN address |
| 2.9 | Ids of server-rendered sections carry the locale and slug; client ids use `useId`. Signed-in content is keyed by account | Earlier pages stay mounted for back navigation |
| 2.10 | The signed-out header links keep their space while the session is checked | The language links moved under the pointer when those links appeared |
| 5 | Without JavaScript the booking panel shows only the "Enable JavaScript" message | A loading message would never go away |
| 7 | `safeNext` also rejects backslashes and control characters | `/\t/evil.example` passed the previous check |
| 8 | Also added: `src/lib/navigation.ts`, and `compose.e2e.yaml` (raises the auth rate limits for e2e runs only) | All test browsers share one IP address |
