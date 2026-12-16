# SPEC-009: Directions link on the restaurant page

> **Implements:** FR-033 (PRD-003; CR-003 amends D-014)
> **Author / role:** Claude (Opus 5.5) / architect
> **Status:** Implemented (2026-12-16, CHORE-039; §9.1 choices approved by the owner the same day)
> **Last Updated:** 2026-12-16

---

## 1. Summary

When a published restaurant has a latitude and longitude, its public page (`/en/restaurants/{slug}`, `/km/restaurants/{slug}`) shows a link that opens Google Maps directions to those coordinates in a new tab. The link is a plain `<a href>`: no map is embedded, nothing is loaded from Google, no API key is needed and the security headers (NFR-011) do not change. This is a web-only change: the public API already returns `address.latitude` and `address.longitude` (SPEC-002).

## 2. Design

- **URL builder.** New `apps/web/src/lib/maps.ts` exports `directionsUrl(latitude: number, longitude: number): string`. It returns `https://www.google.com/maps/dir/?api=1&destination=<lat>%2C<lng>`, built with `URLSearchParams` (Google's documented "Maps URLs" form; `api=1` is required). Numbers are written with `String(n)`, so the API's value is kept as it is (at most 6 decimals, D-014 storage `numeric(8,6)` / `numeric(9,6)`).
- **Where it shows.** On the restaurant page, inside the existing "Address" item of the contact card (`apps/web/src/app/[locale]/restaurants/[slug]/page.tsx`), on its own line under the address text. Rendered only when both `address.latitude` and `address.longitude` are numbers; the database already makes them present together (`restaurants_coordinates_together`).
- **The link.** `target="_blank"` and `rel="noopener noreferrer"`, like the existing website link. The visible text says it opens Google Maps (§9.1 #1); a small arrow icon marks it as leaving the site (decorative, `aria-hidden`); a visually hidden suffix tells screen-reader users that it opens in a new tab (§9.1 #2). The same link style as the other contact links (`textLinkClass`, `inline-block py-1.5`) keeps the 24 px target size from CHORE-037.
- **Server rendered.** The page is already a server component; the link adds no client JavaScript.
- **Messages.** Two new keys in `en.ts` and `km.ts` (`restaurant.directions`, `common.opensInNewTab`); the Khmer text joins the native-speaker review (CHORE-013).

## 3. Interfaces

No API change. Web:

```ts
// apps/web/src/lib/maps.ts
export function directionsUrl(latitude: number, longitude: number): string;
// directionsUrl(11.5564, 104.9282)
//   === "https://www.google.com/maps/dir/?api=1&destination=11.5564%2C104.9282"
```

Rendered (en):

```html
<a href="https://www.google.com/maps/dir/?api=1&amp;destination=11.5564%2C104.9282"
   target="_blank" rel="noopener noreferrer">
  Directions in Google Maps<svg aria-hidden="true">…</svg><span class="sr-only"> (opens in a new tab)</span>
</a>
```

Proposed text (§9.1 #1): en "Directions in Google Maps", km "ផ្លូវទៅកាន់ហាងក្នុង Google Maps"; new-tab suffix en "(opens in a new tab)", km "(បើកក្នុងផ្ទាំងថ្មី)". "Google Maps" stays in Latin script in both languages, as Google writes it.

## 4. Data Changes

None. The e2e seed helper (`apps/web/e2e/support/seed.ts`) gains an optional `coordinates` option so tests can create a restaurant with a latitude and longitude.

## 5. Edge Cases & Error Handling

| Case | Expected behaviour |
|------|--------------------|
| No coordinates | No link; the address text shows as today ("Not provided" if there is no address either) |
| Coordinates but no street line (cannot happen today: `line` is required) | The link still shows |
| Negative or zero coordinates (for example 0, 0 or -33.8688, 151.2093) | Valid; the link shows with those values unchanged |
| Six decimals (11.556412) | Kept exactly; no rounding |
| Restaurant not published | The page is already a not-found (FR-005); no link anywhere |
| Page in `km` | Khmer link text; same URL; Google decides its own language |
| Restaurant owner changes coordinates | The page reads the API with `no-store` (SPEC-004), so the next visit shows the new link |
| Narrow screens (320 px) | The link wraps under the address; no sideways scrolling (WCAG reflow, TC-116 check) |
| Referrer | `rel="noreferrer"`: the browser sends no `Referer` to Google at all (stricter than the site's `strict-origin-when-cross-origin`) |

## 6. Acceptance Criteria → Test Cases

| Criterion (Given / When / Then) | TC ID | Type (unit / integration / e2e / manual) |
|---------------------------------|-------|------------------------------------------|
| Given coordinates (including negative, zero and 6-decimal values), when the URL is built, then it is Google's directions URL with those exact values | TC-216 | unit |
| Given a published restaurant at 11.5564, 104.9282, when a customer opens its page in `en` or `km`, then a link to Google Maps directions to 11.5564,104.9282 is shown, named in the page language, opening in a new tab with `rel="noopener noreferrer"` | TC-217 | e2e |
| Given a published restaurant with no coordinates, when a customer opens its page, then no Google Maps link is shown | TC-218 | e2e |
| Given the page with the link, when it loads, then no request goes to any other origin and the Content-Security-Policy is unchanged (NFR-011) | TC-219 | e2e |
| Given the page with the link in `en` and `km`, when it is checked with axe and at 320 px, then there are no violations and no sideways scrolling | TC-220 | e2e |

## 7. Security / Performance Notes

- No new origin in the CSP: nothing is fetched from Google by the page. The link is followed only when the visitor clicks it.
- `noopener` stops the new tab from reaching back into the page; `noreferrer` sends no page address (FR-033).
- The coordinates come from the API, which validates their range (SPEC-002, `RestaurantProfileEditor`); `URLSearchParams` encodes them, so no text from the owner reaches the URL unencoded.
- No measurable performance cost: one server-rendered link, no script.

## 8. Files Expected to Change

- `apps/web/src/lib/maps.ts` (new), `apps/web/src/lib/maps.test.ts` (new)
- `apps/web/src/app/[locale]/restaurants/[slug]/page.tsx`
- `apps/web/src/components/icons.tsx` (arrow icon, if none fits)
- `apps/web/src/lib/i18n/messages/en.ts`, `apps/web/src/lib/i18n/messages/km.ts`
- `apps/web/e2e/restaurant-detail.spec.ts`, `apps/web/e2e/accessibility.spec.ts`, `apps/web/e2e/support/seed.ts`
- `docs/tests/TEST-PLAN.md`, `docs/traceability.md`, `docs/verify/VERIFY-2026-12-16-spec-009-directions-link.md` (new), `TODO.md`, `DONE.md`

## 9. Open Questions

### 9.1 Choices made in this SPEC (approved by owner 2026-12-16)

1. **Link text.** en "Directions in Google Maps", km "ផ្លូវទៅកាន់ហាងក្នុង Google Maps". Alternative: "Open in Google Maps" (shorter, but does not say directions).
2. **New-tab notice.** A screen-reader-only "(opens in a new tab)" plus a small arrow icon. The existing "Visit website" link opens a new tab without this notice; proposal: leave that link as it is in this change and raise it separately if wanted.
3. **Place.** Under the address in the contact card. Alternative: a separate button-styled link beside "Book a table". Proposal: under the address, to keep the booking panel the only call to action.
4. **Owner side.** Not in FR-033, so not proposed here: the owner's profile form could later offer the same link so an owner can check the pin they typed.

### 9.2 Not in scope

- Embedded maps, map images, geocoding an address into coordinates, or links to other map apps (Apple Maps, Waze). Each would need a change request (D-014 as amended by CR-003).
