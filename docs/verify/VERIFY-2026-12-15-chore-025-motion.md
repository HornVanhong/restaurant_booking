# Verify Report: CHORE-025 motion and interaction pass (2026-12-15)

> **Requirements covered:** NFR-006 (accessibility kept), NFR-011 (no new sources under the CSP); no functional requirement changes
> **Commit / branch:** `main`, the CHORE-025 commit
> **Verified by:** Claude (Opus 5.5)

---

## 0. What changed

The motion system is CSS only, in `apps/web/src/app/globals.css`, with no new dependency. Framer Motion was not added: most pages are server components, and it would need client components and about 30 KB of script.

- **Shared values:** `--ease-soft` and a spring `--ease-spring`.
- **Load entrances:** `.motion-enter`, a clip-and-rise staggered by `--i`. `.motion-pop` for list items. `.motion-photo` for the hero's zoom-out. `.motion-drift` for decorations that move into place once.
- **Interaction effects:** `.motion-pick`, a spring pulse on a chosen time slot. `.motion-shine`, a light sweep on calls to action. `.motion-underline` for footer links.
- **Scroll reveals:** `.reveal`, `.reveal-image` and `.reveal-bar`, driven by `animation-timeline: view()`. They use no script, and content already on screen is never held back. Browsers without scroll timelines show everything in place.
- **Accessibility rules:**
  - Text never fades in: half-transparent text fails contrast.
  - Nothing moves endlessly (WCAG 2.2.2).
  - `prefers-reduced-motion: reduce` turns everything off through the existing global rule.

**Where it is applied:**
- **Home hero:** the photo zooms out, the headline, intro and search rise in turn, and sparkles drift in (wide screens only).
- **Search:** the search field glows and its icon turns orange on focus, and the Search button gets the sweep plus a tilting icon.
- **Home sections:**
  - Section bars grow as they scroll in.
  - Cuisine tiles spring up on hover.
  - Cards reveal column by column.
  - The owner banner reveals and its photo slowly zooms on hover; the benefit icons tilt.
- **Restaurant cards:**
  - Lift, a slower photo zoom and a dark shade on hover.
  - A decorative arrow slides in and the badge tilts.
  - A focus ring on the whole card for keyboard users.
- **Other pages:**
  - Search results and reservation cards settle in.
  - Restaurant photos reveal as they scroll in.
  - Time slots lift on hover and pulse when picked.
  - The current booking step has a halo and a pulse.
- **Controls:**
  - Busy buttons show a spinner.
  - All buttons press in slightly, and fields show a soft focus ring.
  - The password eye animates.
  - Alerts, dialogs and menus slide in, and dialog backdrops fade.

**Not done, because the platform has no data for it:** ratings, favourites, promotions, social links and contact details in the footer, and date and time in the search. The search API has no date or time.

**Not done in this pass:** a photo lightbox on the restaurant page, a loading state while search results load, and an "active cuisine" marker in the home carousel (the home page has no selected cuisine).

## 1. Commands Run

```text
cd apps/web && npm run lint && npx tsc --noEmit && npm test
cd apps/web && npm run build
docker compose -p restaurant-booking-e2efresh -f compose.yaml -f compose.e2e.yaml up -d --wait db api
cd apps/web && npm run test:e2e
cd apps/web && npx playwright test e2e/accessibility.spec.ts --project=desktop-chromium --repeat-each 6
cd apps/web && npx playwright test e2e/admin-localization.spec.ts e2e/owner-localization.spec.ts --repeat-each 10
node overflow.mjs http://localhost:3000   (scratch script: 7 pages at 1440/1280/768/390/360 px)
python .claude/hooks/trace_check.py
python -m unittest discover -s .claude/hooks -p "test_*.py"
```

## 2. Results

| Check | Result | Evidence |
|-------|--------|----------|
| Lint, types, unit | Pass | clean; `Tests 152 passed (152)`, 36 files |
| Build | Pass | `next build` exit 0 |
| E2E, first run | Fail, fixed | TC-116 (km, desktop): `target-size` on the phone link. Axe named the header logo as its neighbour. The booking card's load entrance and the staggered time slots were still moving when Playwright acted, so Playwright retried with a different scroll and left the phone link under the sticky header. Both entrances were removed. |
| TC-116 after the fix, 6 repeats | Pass | `36 passed (1.6m)`; before the fix it failed 2 in 5 |
| E2E, second run | 1 known flake | TC-178 line 49: the language-link click was ignored (BUG-005) |
| Language specs, 10 repeats | 39 of 40 | the same BUG-005 symptom once (TC-178, mobile). One run stalled for 30 minutes, probably while the computer slept. |
| E2E, final run | Pass | `128 passed (4.2m)` |
| Overflow, demo stack | Pass | `no horizontal overflow (7 pages x 5 widths)` |

## 3. Traceability Check

```text
[guard:trace_check] OK
```

Hook tests: `OK`.

## 4. Issues Found

- BUG-005 (already open) was seen twice in about 42 runs of the language specs: once on an admin page in a full run, and once in the 10-repeat run. The rate it had before this change was 1 in 30 to 80. The header and the language links were not changed. The new sightings are added to the BUG-005 row.

## 5. Verdict

- [x] **Verified:** the full suite passes. The one remaining failure mode is the open BUG-005, which predates this change.

## 6. Follow-up: CHORE-026 hero slideshow (same day)

`HeroSlideshow.tsx` (client) replaces the single hero photo. It shows four local photos (`public/images/CREDITS.md`) and moves to the next one every 7 s.
- **Accessibility:** a pause/play button and one button per photo, top-right of the hero (WCAG 2.2.2). Under reduced motion it starts paused.
- **Behaviour:** it does not advance in a hidden tab, and it fetches only the shown and next photos.
- **Photo choice:** a Pub Street photo was tried and dropped, because its large beer-brand signs would read as an advert.

| Command | Result |
|---|---|
| `npm run lint`, `npx tsc --noEmit`, `npm test` | clean; 155 passed (37 files), 3 new in `HeroSlideshow.test.tsx` |
| `npm run build` | passed |
| `npm run test:e2e`, empty database | 128 passed (4.0 m) |
| overflow script, 7 pages, 1440/1280/768/390/360 px | no horizontal overflow |
| screenshots at 2.5 s, 9.5 s, 16.5 s (1440 and 390 px) | photos 1, 2, 3 shown in turn; controls clear of the search card |
| `trace_check.py`, hook tests | OK, OK |

The unused `.motion-photo` rule was removed after these runs; `npm run build` passed again afterwards.

## 7. Follow-up: slideshow controls hidden (same day)

The owner asked to remove the visible dots and pause bar. WCAG 2.2.2 (NFR-006) still needs a way to stop content that changes on its own, so the pause/play button stays but is visually hidden until it has keyboard focus. It then appears in the hero's top-right corner. Reduced motion still starts the slideshow paused. The per-photo buttons and their message were removed.

| Command | Result |
|---|---|
| `npx tsc --noEmit`, `npx eslint src`, `npm test` | clean; 156 passed (37 files), 4 in `HeroSlideshow.test.tsx` |
| `npm run build` | passed |
| `npm run test:e2e`, empty database | 128 passed (3.4 m) |
| overflow script, 7 pages, 5 widths | no horizontal overflow |
| screenshot with the button focused | the button shows top-right with its label |
| `trace_check.py`, hook tests | OK, OK |

## 8. Follow-up: Khmer owner banner (CHORE-027, same day)

The photo on the home page's owner banner ends in a hard edge against the cream panel, and the Khmer body text runs into it. Changes: the photo covers 45% of the banner and fades in with a CSS mask, replacing the overlay gradient; the text column is `max-w-sm` so it stops before the photo; the heading uses `text-balance`.

| Command | Result |
|---|---|
| `npx tsc --noEmit`, `npm run lint`, `npm test` | clean; 156 passed (37 files) |
| `npm run build` | passed |
| `npm run test:e2e`, empty database | 128 passed (4.3 m); includes axe checks of the Khmer home page |
| overflow script, 7 pages, 5 widths | no horizontal overflow |
| screenshots of the Khmer banner at 1440 and 390 px | no hard edge; text clear of the photo |
| `trace_check.py`, hook tests | OK, OK |

## 9. Follow-up: owner section in a new dark style (CHORE-028, same day)

The owner banner and the separate white benefits panel are now one dark block (`stone-900`) with soft orange light in two corners.
- **Layout:** an eyebrow pill, the title, the body and an orange button on the left. The photo is on the right on desktop and above the text on phones and tablets, fading into the dark with CSS masks and a bottom gradient. The three benefits are cards inside the block: in a row from 1024 px, stacked below.
- **Markup:** one `section` landmark with the title `h2`. The benefits sit under a screen-reader-only `h3` and a labelled list, replacing the second `section`.
- **Content:** the same messages as before; nothing was added or removed.
- **Tried and dropped:** `word-break: keep-all` on the heading did nothing, because Khmer has no spaces to break at, and it was reverted.

| Command | Result |
|---|---|
| `npx tsc --noEmit`, `npm run lint`, `npm test` | clean; 156 passed (37 files) |
| `npm run build` | passed |
| `npm run test:e2e`, empty database | 128 passed (4.5 m); includes axe checks of the Khmer and English home pages |
| overflow script, 7 pages, 5 widths | no horizontal overflow |
| screenshots: km 1440, 390, 320 px; en 1440, 768 px | photo fades with no hard edge; text and cards readable |
| `trace_check.py`, hook tests | OK, OK |

## 10. My reservations page redesign (CHORE-029, same day)

Owner screenshot of `/km/account/reservations`: "I want this UI better than". The page was a plain stack of white cards with a text button.
- **Card:** a solid orange date tile (month and day), the restaurant name, a status pill, then the date, the time and the party size each with an icon, a reference chip and a round arrow. The whole card is one link to the reservation, with the restaurant name still linking to the restaurant. The link's accessible name is unchanged ("View reservation {reference}"), so the tests that find it did not change.
- **Layout:** the page is wider and the cards sit in two columns from 1024 px; the tab bar fits its content.
- **Fix found on the way:** the date tile took its month from the browser, and Chromium has no Khmer data, so `/km` showed "DEC". `formatMonthShort()` builds the Khmer name from the same CLDR table as the full date (new unit test).
- **Shared card:** the account home page uses the same card for the next bookings, so it changed too.

| Command | Result |
|---|---|
| `npx tsc --noEmit`, `npx eslint src`, `npm test` | clean; 157 passed (37 files) |
| `npm run build` | passed |
| `npm run test:e2e`, empty database | 127 passed, 1 failed (3.8 m): TC-144 desktop, the language click on an owner page ignored (BUG-005) |
| `npx playwright test e2e/owner-localization.spec.ts --repeat-each=4` | 7 passed, 1 failed: the same step again. Not caused by this change: owner pages were not touched |
| overflow script, 7 pages, 5 widths | no horizontal overflow |
| screenshots: km 1440 and 390 px, en 1440 and 820 px | cards, tile and tabs read correctly; Khmer month shown |
| `trace_check.py`, hook tests | OK, OK |

The accessibility checks (TC-116, in both languages, including this page and the reservation detail page) passed in the full run. The full suite was not green: BUG-005 failed once, so this is not a clean 128/128.

## 11. About page redesign (CHORE-030, same day)

Owner brief: a premium editorial About page, "Premium Editorial + Modern Cambodian Hospitality", in the ivory, forest green and terracotta palette.
- **Sections:** hero (arch photo, inset photo and a round photo, two buttons), our story, our mission on forest green, three feature cards, a real restaurant count, and a closing call to action over a photo. Each is its own labelled `section`; the page keeps one `h1`.
- **Content:** the existing About copy (lead, for guests, for owners) is kept in the story section. Headlines and button labels are the brief's. New short texts (mission, the three cards, the closing line) only restate what the platform already does: search, free online booking, pay at the restaurant, Khmer and English. No history, dates, awards or claims were added.
- **Statistics:** only the number of published restaurants is public (`GET /restaurants`, `totalElements`; 9 on the demo data). Customers and reservations are admin-only, so they are not shown. The count is rendered by the server and counts up once in view; under reduced motion, or without scripts, it is simply the number. It is hidden if the request fails or the count is 0.
- **Palette and contrast:** terracotta `#C65D35` is only 3.9:1 on ivory, so text and buttons use `#B4502B` (4.8:1 on ivory, 5.1:1 with white text) and `#C65D35` stays on shapes. Muted text `#77716A` is 4.5:1 on ivory. On forest green, labels use `#E58A63` (4.6:1).
- **Type:** Playfair Display for Latin headlines (`next/font`, self-hosted, no new dependency; `preload: false`). Khmer headlines keep Noto Sans Khmer with letter spacing 0 and a tighter line height.
- **Motion:** the existing CSS system, no Motion/Framer dependency: staggered load entrances for the hero, scroll-driven reveals for images, cards and headings, a slow photo zoom and card lift on hover. Reduced motion turns all of it off.
- **Page background:** the page is ivory down to the footer wave (`body:has([data-ivory])`), so there is no colour seam above the footer.
- **Khmer:** all new keys exist in `km.ts`. They are my wording and belong to the native-speaker review that gates launch (CHORE-013). The browser can still break "ភោជនីយ/ដ្ឋាន" across two lines (see §8).
- **Test added:** `/about` joins the public pages in the TC-116 axe test, in both languages.

| Command | Result |
|---|---|
| `npx tsc --noEmit`, `npx eslint src e2e`, `npm test` | clean; 157 passed |
| `npm run build` | passed |
| `npm run test:e2e`, empty database | 126 passed, 2 failed (4.3 m): TC-178 and TC-144, both the BUG-005 language click. Re-run: 6 of 6 passed. TC-116 passed in both languages, now including `/about` |
| page width check at 360, 390, 768, 1280, 1440 px (`scrollWidth` equals the viewport) | no horizontal overflow |
| screenshots: en 1440, 768, 390; km 1440, 1280, 390, 360 | layout reads correctly; Khmer headings readable |
| `trace_check.py`, hook tests | OK, OK |

The full suite was not green: two BUG-005 failures, then green on re-run.

## 12. My reservations dashboard (CHORE-031, same day)

Owner brief: a premium reservation dashboard in place of the two-column card list of §10.
- **Header:** "Your Dining Journey" with a plate icon, the subtitle and a "Find a restaurant" button.
- **Summary cards:** Upcoming, Completed, Cancelled, counted from the customer's own reservations: the API total for upcoming, and the past ones counted by status (the API returns at most 100 per page, so the two past counts get a plus sign beyond that). They count up once in view.
- **Not built, and why:** there is no "Pending" status (the statuses are Confirmed, Cancelled, Completed, Missed), so the third card is Cancelled. The API has no search, date or status filter, and no change-booking or contact endpoint, so there is no date filter and no "Modify" action. Search is a box that filters the reservations on the open page by restaurant name or reference. The "more actions" menu is not a menu: View, Cancel and Call are shown directly, because a dialog inside a closed menu is fragile for keyboard users.
- **Tabs:** Upcoming and Past are the API's lists. Cancelled is the cancelled ones among the past, read from the same request as the summary.
- **Card:** the restaurant's cover photo (from its public page, one request per restaurant, shared by all its cards) with a date chip on it; name, place, date, time, party size and a reference chip; status badge, "View reservation", "Cancel reservation" (only when the API says `cancellable`; same dialog as the detail page) and a phone link for a confirmed booking when the restaurant published a number. The card is complete when the lookup fails.
- **States:** a welcome with a photo when there is nothing upcoming ("Your next great meal is waiting."), grey placeholder cards while loading, an alert with "Try again" on an error, and a status message that takes focus after a cancellation.
- **Fixed on the way:** the new Cancel buttons shared a name with the detail page's button and made a test click a hidden one. List buttons now carry the reference in their name, and the old tests use the exact name.
- **Palette:** brand orange-700 stays for actions (white on `#C65D35` is 4.2:1); `#EAE6E1` borders and the `#16845B`-family green badges are in use. The page background stays the site's own.
- **Wave:** the footer is shared by every page, so it stays.
- **Khmer:** all new keys exist in `km.ts`, my wording, for the native-speaker review (CHORE-013).
- **New dependencies:** none. Motion is the existing CSS system.

| Command | Result |
|---|---|
| `npx tsc --noEmit`, `npx eslint src e2e`, `npm test` | clean; 157 passed |
| `npm run build` | passed |
| `npm run test:e2e`, empty database | 130 passed (4.5 m), none failed; includes the new dashboard test and axe on the list in both languages |
| `reservations.spec.ts` + `keyboard.spec.ts`, desktop, 4 repeats | 12 of 12 passed (after the name fix; before it, the old TC-113 test failed 1 in 2) |
| page width at 1440, 768, 360 px (en) and 1440, 390 px (km) | `scrollWidth` equals the viewport at each |
| screenshots: Upcoming en 1440, 360; km 1440, 390; Past en 768 | layout reads correctly, Khmer month and text shown |
| `trace_check.py`, hook tests | OK, OK |

Not run: a screenshot of the welcome state and of the error state (both are covered by the e2e test or the code path only; the welcome is asserted by text, not looked at).

## 13. Account page redesign (CHORE-032, same day)

Owner brief: a premium personal dining dashboard at `/account`, after a screenshot at `/km/account` (a tall profile card, very large photos and restaurant names wrapping in narrow columns).
- **Layout:** header "My Account" with an icon; on desktop a 17.5 rem left column (compact profile card and the account menu) and the content on the right, in a container up to 1200 px; stacked on phones and tablets. Owners and admins get the same header, card and menu in one centred column (they have no reservations).
- **Profile card:** initial in a round avatar, name, account type, email (`data-testid="account-email"` kept) and "Edit profile". Nothing else about the account is shown.
- **Account menu:** Overview (marked current), My reservations (customers only) and Profile settings. These are the only account routes that exist; none were added.
- **Content:** the three summary cards (the same component and counting rules as §12), then "Your Dining Experiences" with Upcoming, Past and Cancelled, showing up to three bookings each, "All reservations" and "View all (n)" links to the full list, and cancelling from here with the same dialog. The tabs are toggle buttons (`aria-pressed`) because they switch the view in place; the reservations page keeps its link tabs.
- **Reservation card (shared with §12):** the photo is now an inset rounded image of 176 by 160 px on wide cards, with the date chip on it. The card lays itself out by its own width with container queries: details beside the photo with status and actions in a column of their own from 768 px of card width (256 px column, wraps the phone link), and a row under the details below that. This is what keeps the restaurant name from being squeezed beside a sidebar at 1024 px. Found in the browser: in Khmer the actions poked out of a 208 px column; widened and the phone link allowed to wrap.
- **Welcome:** "Your next great meal is waiting." with the account page's own description text.
- **Not built:** change booking and contact endpoints do not exist (View, Cancel and Call are shown). The search box is on the reservations page only: the overview shows three per tab.
- **Khmer:** all new keys exist in `km.ts`, my wording, for the native-speaker review (CHORE-013). No new dependencies.

| Command | Result |
|---|---|
| `npx tsc --noEmit`, `npx eslint src e2e`, `npm test` | clean; 157 passed |
| `npm run build` | passed |
| `npm run test:e2e`, empty database | 132 passed (3.7 m), none failed; includes the new overview test (desktop and mobile) and axe on `/account` in both languages |
| `reservations.spec.ts`, both projects, 2 repeats | 12 of 12 passed |
| page width at 1440, 1280, 768, 360 px (en) and 1440, 390 px (km), owner at 1440 and 390 | `scrollWidth` equals the viewport at each |
| screenshots of the same | layout reads correctly; the Khmer overflow above was seen here and fixed |
| `trace_check.py`, hook tests | OK, OK |

Not run: a screenshot of the error state (covered by the code path only).

## 14. Glass style (CHORE-033, same day)

Owner decision: apply a shared light and dark glass style to the home hero search bar, the hero text panel and the Open/Closed badges, the owner benefit cards, and the About closing card. Forms, inputs and plain lists stay solid white.
- **Classes** (`globals.css`, components layer, so utilities can still adjust them):
  - `.glass`: white at 76% with a 16 px blur. Text must be stone-700 or darker.
  - `.glass-dark`: near-black at 62%. White text.
  - `.glass-frost`: white at 9%, for light text on a section that is dark behind it.
  - `.glass-open` and `.glass-closed` tint `.glass-dark` for the badges.
- **Where:**
  - Search bar: a `.glass` frame with a solid white pill for every field (the form stays solid white).
  - Hero headline and intro: a `.glass-dark` panel over the dark scrim of the photo.
  - Badges on restaurant cards: `.glass-open` and `.glass-closed`.
  - Owner benefit cards: `.glass-frost`, with one more soft orange light behind them so the blur shows.
  - About closing card: the overlay is lighter and the text sits in a `.glass-dark` panel.
- **Fallbacks:** with no `backdrop-filter`, with `prefers-reduced-transparency: reduce`, or in forced colors, each class is a solid colour and the blur is off.
- **Worst-case contrast** (computed, then tested):

| Surface | Text | Over pure white | Over pure black |
|---|---|---|---|
| `.glass` | stone-700 | 10.3 | 5.8 |
| `.glass` | stone-900 | 17.5 | 9.8 |
| `.glass-dark` | white | 5.1 | 19.5 |
| `.glass-dark` | stone-100 | 4.7 | 17.9 |
| `.glass-open` | white | 5.7 | 12.1 |
| `.glass-closed` | white | 6.9 | 18.7 |
| solid fallbacks | white on emerald-800 7.7; stone-300 on stone-900 11.7 | | |

  The orange word of the home headline (orange-400, 5.0:1) and the lighter greys rely on the darkened photo behind the panel; over pure white they would not hold. The owner cards (`.glass-frost`) rely on their dark section; axe measures them in the normal page scan.
- **Tests** (`e2e/glass.spec.ts`, both languages, desktop and phone projects):
  - the blur and the alpha floors are in the computed styles, and every field in the search frame is `rgb(255, 255, 255)`;
  - with `prefers-reduced-transparency: reduce` emulated (CDP), every glass surface on `/` and `/about` has no blur and an opaque background, and the page passes axe and the 320 px reflow check;
  - with plain white put behind every glass surface, axe's colour-contrast scan of the glass finds nothing (the orange headline word is excluded, as above).
- **Bug found by the tests:** the badge tint was an important utility and overrode the solid fallback; it is now two classes with their own fallbacks.

| Command | Result |
|---|---|
| `npx tsc --noEmit`, `npx eslint src e2e`, `npm test` | clean; 157 passed |
| `npm run build` | passed |
| `npm run test:e2e`, empty database | 144 passed (4.9 m), none failed. The normal axe scan and 320 px reflow of `/` and `/about` (TC-116, en and km) are in it |
| `glass.spec.ts`, 2 repeats, both projects | 24 of 24 passed |
| screenshots: hero en 1440, km 1440 and 320; owner section en 1440 and 320; About card en 1440, km 320 | blur visible, text readable, no sideways scroll |
| `trace_check.py`, hook tests | OK, OK |

Not run: a browser without `backdrop-filter` (no such browser is installed; the `@supports` rule is read by the test only through the reduced-transparency path). Real devices were not used.

