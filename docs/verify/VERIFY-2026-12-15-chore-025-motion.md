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

## 14. Glass style tried and removed (CHORE-033, CHORE-034, same day)

CHORE-033 added a shared glass style (commit `7972544`) to the home hero search bar and headline panel, the Open/Closed badges, the owner benefit cards and the About closing card. The owner then asked for it to be removed, with a screenshot of the dark hero panel. CHORE-034 reverts it, so none of CHORE-033's code or tests remain.

| Command | Result |
|---|---|
| `npx tsc --noEmit`, `npx eslint src e2e`, `npm test` | clean; 157 passed |
| `npm run test:e2e`, empty database | 132 passed (4.7 m), none failed; the same count as after CHORE-032, so only the 12 glass tests left |
| `grep -c glass` on the five edited source files | 0 in each |

## 15. HeroUI pilot: Tabs on the Account page (CHORE-035, same day)

Owner request: use HeroUI (heroui.com) in small parts. Decision recorded: small parts only, not whole pages.
- **Added:** `@heroui/react` and `@heroui/styles` 3.2.9 (peers satisfied: React 19.3.1, Tailwind 4.3.3). CSP needs no change: HeroUI ships its CSS in the build (`style-src 'self' 'unsafe-inline'` already allows inline styles), and it loads no fonts or images.
- **Used in one place:** the Upcoming / Past / Cancelled switch in "Your Dining Experiences" (`AccountViews.tsx`). It was a group of toggle buttons; it is now HeroUI `Tabs` with `role="tab"`, `aria-selected`, arrow-key navigation and one tab panel. The My reservations page keeps its link nav, because those tabs change the URL.
- **Theme:** accent is orange-700 (#C2410C, white 5.2:1) and muted text is stone-700 (#44403C). The default was blue, and its pale grey failed axe on the unselected tabs (`color-contrast`, found by TC-116 on `/account`). The hover fade (opacity 0.7) is replaced by a tint so the text stays above 4.5:1.
- **Tests:** TC-113 (account overview) now finds the tablist by role, checks `aria-selected`, and moves from Past to Cancelled with the ArrowRight key. TC-116 covers `/account` in `en` and `km`.

| Command | Result |
|---|---|
| `npx tsc --noEmit`, `npx eslint src e2e`, `npm test` | clean; 157 passed |
| `npm run build` | passed |
| `reservations.spec.ts`, `keyboard.spec.ts`, `accessibility.spec.ts` | 20 passed after the contrast fix; before it, 2 failed (TC-116, `/account`, en) |
| `npm run test:e2e`, empty database | 132 passed (4.5 m), none failed |
| screenshots: account en 1440, km 390 | tabs render, no sideways scroll at 1440/1280/768/390/360 |
| `trace_check.py`, hook tests | see the commit run below |

Not measured: the effect on JavaScript bundle size. Not run: HeroUI in a screen reader (TC-120 stays a manual task).

## 16. Aceternity-style motion in four places (CHORE-036, same day)

Owner request: the top four items of the Aceternity UI survey, in order. Forms, the booking panel and the owner and admin tables stay plain. No 3D or canvas effect, no moving border, no meteors.

| # | Where | What it is now |
|---|---|---|
| 1 | Restaurant cards, home and `/restaurants` (`HoverGrid`) | One soft orange box behind the grid slides to the card that is pointed at or focused, fades in where it first appears, and goes when the pointer leaves the grid. Touch does not move it. |
| 2 | Home hero (`Spotlight`) | A cone of white light (20% opacity, blurred) sweeps in once from the top right and stays. It is on wide screens only and on the right, away from the headline. It is an SVG with `aria-hidden`. |
| 3 | Owner section (`TiltCard`) | The three benefits are a bento grid: the first is a large tile on the left (two rows tall), the other two stack beside it. Each tile leans up to 3 degrees toward the mouse. On a phone the grid is one column. |
| 4 | Home heading (`HeroTitle`) | The place name flips through the country and four provinces in the visitor's language (Phnom Penh, Siem Reap, Battambang, Kampot), every 3.2 s. A visible "Pause place names" button stops it and becomes "Play place names". |

How each one handles the rules:
- **Reduced motion:** the heading does not flip and the pause button is not shown; the spotlight and the highlight use no animation; the tilt is off. Under the reduced-motion media query the heading's text is exactly the plain title (tested).
- **Contrast:** the flipping word keeps the heading's own colour (orange-400) at all times because the change is a clip and a slide, never a fade. The highlight is behind the cards, which keep a white background. The tile text is white or stone-300 on the dark section, as before. The pause button is white on stone-950 at 70%.
- **Layout jump:** every candidate word is laid, invisibly, in the same grid cell, so the heading is always as wide as the longest word. The heading box was sampled 40 times over 14 s: one size each time at 320 px and 1440 px, in `en` and `km` (en 288x120 and 672x180; km 288x189 and 672x210).
- **Khmer clipping:** the clip reaches 40% above and below the text and 10% to each side, so stacked Khmer marks are not cut. Checked in screenshots mid-flip, at 1440 and 320 px.
- **Assistive technology:** the heading's accessible name stays the full sentence with the country (the flipping words are `aria-hidden`); in Khmer the browser adds one space at the place name. The smoke test now checks the accessible name instead of the text content, because the text content has the flipping word in it.
- **Pause control (WCAG 2.2.2):** a visible button, 44 px tall, reached and operated from the keyboard (tested with Enter).

**Bundle size** (gzip of every script the browser loads, measured with the same script before and after, production build, `/en`):

| Page | Before (`c15b93d`) | First try with the `motion` library | Final |
|---|---|---|---|
| Home | 156.1 KB (12 files) | 211.9 KB (+55.8) | **157.4 KB (+1.3)** |
| `/restaurants` | 154.9 KB | 209.7 KB (+54.8) | **155.4 KB (+0.5)** |
| `/about` | 153.2 KB | 153.2 KB | 153.2 KB |

The first version used the `motion` library, and its layout animation and exit animation cost about 56 KB on the home page. I replaced all of it with CSS keyframes, CSS transitions and a few lines of script, and removed the dependency (`package.json` and the lockfile are back to HEAD for it). The stylesheet grew from 21.2 KB to 21.6 KB gzip. This is the bundle impact the request asked for: about 1 KB, with no animation library shipped.

**Bugs found and fixed while building:**
- The hidden accessible copy of the place name had both `relative` and `sr-only`; `relative` won, and it set the grid baseline, so the word sat a line below "in" (heading 234 px tall instead of 180). It is now a plain `sr-only` span.
- The width-reserving words were text in the heading (`textContent` had all five). They are now drawn by CSS (`before:content-[attr(data-word)]`).

**Tests** (`e2e/motion.spec.ts`, desktop and phone projects, `en` and `km`; 40 of 40 passed over two repeats):
- the place name changes by itself; the heading size never changes while it does; the accessible name stays; the button pauses (the word holds for 4.2 s), resumes, and works from the keyboard;
- the bento grid has three tiles, the first is at least 1.5 times taller than the second on wide screens, and a tile tilts while the mouse is over it and returns to 0 when it leaves;
- the highlight is transparent until a card is pointed at, moves to the next card, goes when the pointer leaves, and shows on keyboard focus (home and `/restaurants`);
- the spotlight is `aria-hidden` and ignores pointer events;
- with reduced motion: plain heading text for 3.8 s, no pause button, no spotlight animation, no tilt.
TC-116 (axe and the 320 px reflow check of `/`, `/restaurants?q=...`, login, register and About, in `en` and `km`) ran in the full suite with all four effects on the page.

| Command | Result |
|---|---|
| `npx tsc --noEmit`, `npx eslint src e2e`, `npm test` | clean; 157 passed |
| `npm run build` | passed |
| `npm run test:e2e`, empty database | 152 passed (4.6 m), none failed |
| `trace_check.py`, hook tests | OK, OK |

Not verified: the pause button and the flipping heading with a screen reader (TC-120 stays a manual task); the Khmer button wording ("ផ្អាកឈ្មោះទីកន្លែង", "ចាក់ឈ្មោះទីកន្លែង") is mine and needs the CHORE-013 native review; the spotlight's effect on the headline's contrast over the photo was checked by eye only, because axe cannot measure text over an image (it is placed on the right and at 20% opacity); a touch device (the tilt and highlight are skipped for touch input, tested only with the phone project's emulated touch).

## 17. Mobile layout pass (CHORE-037, 2026-12-16)

Owner request: check the site on phones and make it look good. Audit first, on the demo stack, with a script that opens every main page at 360 and 390 px (Pixel 7 profile, touch) in `en` and `km`, as a guest, a customer and an owner. For each page it reports sideways scrolling, any element outside the screen, and tap targets under 24 px; it also saves a full-page screenshot at 390 px.

Found:
- **Sideways scrolling:** none, on any page, at either width, in either language.
- **Account menu off screen:** on every signed-in page the menu panel was anchored to the right of the account button, which sits mid-header on a phone. Opened, it ran from x = -115 to 173 px at 360 px wide.
- **Home page length:** the eight newest restaurants stacked as eight full cards; the page was about 5,380 px tall at 390 px.
- **Restaurant search:** six full-width fields and the button took about a full screen before the first result.
- **Small tap targets:** the footer links (20 px tall) and the restaurant page's phone and website links (21 px).

Changed (all under 640 px only; wider screens are as before):
- The header menus open as a full-width panel under the header (`fixed inset-x-3 top-16`). Measured after: x 12 to 348 px at 360 px, in `en` and `km`.
- The home page's newest restaurants are one swipe row: cards 80% wide with the next one peeking in, snap scrolling, the scroll reveal off inside the row. The 390 px home page went from 14,125 to 8,271 screenshot pixels (about 41% shorter). The card highlight from CHORE-036 is hidden on phones, where it was never shown anyway (touch).
- The search filters are two to a row; the name field spans both; the last row is "sort" and the search button.
- Footer links are 32 px tall with the underline still under the words; the phone and website links on a restaurant page have the same padding.

Still under 24 px by the script's count, and left as they are: restaurant names on cards (the whole card is the link), the two checkboxes on the register form (inside their labels, which take the tap), and the hero search fields (inside their 48 px white pills, which take the tap).

Tests (`e2e/mobile.spec.ts`, 360 px with touch, `en` and `km`, run in both projects; 32 of 32 over two repeats): the newest restaurants are one row with the second card peeking in, the first card is shown, and the page does not scroll sideways; the cuisine and province filters share a row; the account menu opens inside the screen; footer links are at least 32 px tall. The CHORE-036 card-highlight test now skips below 640 px (2 skips in the full run).

| Command | Result |
|---|---|
| `npx tsc --noEmit`, `npx eslint src e2e`, `npm test` | clean; 157 passed |
| `npm run test:e2e`, empty database | 166 passed, 2 skipped (the highlight test on the phone project), none failed (4.9 m) |
| audit script after the change, demo stack, 360 and 390 px | no sideways scroll; no element outside the screen; the small targets listed above only |
| screenshots: menu open km 360; home en 390; restaurants km 390 | checked by eye |
| `trace_check.py`, hook tests | OK, OK |

Not run: a real phone or tablet (all checks use Chromium's device emulation); Safari on iOS, where snap scrolling and `backdrop-filter` can behave differently.

## 18. Backend and frontend checked together (CHORE-038, 2026-12-16)

Owner request: check the backend with the frontend. Three checks, plus the end-to-end suite that already drives the real API from the browser (166 passed earlier the same day, §17).

**1. Backend suite** (`cd apps/api && ./mvnw verify`, Testcontainers PostgreSQL): BUILD SUCCESS in 2 min 20 s; 96 unit tests and 145 integration tests, no failures, errors or skips. Among them: `OpenApiIT` (the checked-in `docs/api/openapi.json` equals what the running API serves), `AuthorizationMatrixIT`, `TenantIsolationIT` and `ConcurrentBookingIT`.

**2. Every web request is a documented API operation.** New unit test `apps/web/src/lib/api/contract.test.ts`. It calls every exported function of `admin.ts`, `booking.ts` and `owner.ts` with a stubbed `fetch` that records method and URL, and checks each request against the operations in `openapi.json`. It also reads the literal API paths elsewhere in the app from the source: sign-in, register, sign-out, profile update, the session refresh and the server-side page reads (`publicGet`).
- Result: 65 tests passed; 62 functions each reached a documented operation.
- The test was checked against a planted fault: changing `/no-show` to `/noshow` in `owner.ts` made it fail with `POST /api/v1/owner/restaurants/p1/reservations/p1/noshow is not in docs/api/openapi.json`; the file was then restored.
- API operations the web does not call by URL, by design: `GET /api/v1/media/{key}` (images, loaded by `<img src>`).

**3. Error codes.** The API's `ErrorCode` enum has 35 codes. 28 map to their own catalog message in `errorMessages.ts`. The other 7 fall back by status to the generic message, which is intended: `UNAUTHENTICATED`, `REFRESH_TOKEN_INVALID` and `REFRESH_TOKEN_REUSED` are handled by the session layer (refresh, or back to sign-in); `CSRF_HEADER_MISSING` cannot happen (the web always sends the header); `METHOD_NOT_ALLOWED` is now ruled out by check 2; `MALFORMED_REQUEST` and `INTERNAL_ERROR` are not something a visitor can act on. `NETWORK_ERROR` is the web's own code.

**4. Field names.** A one-off script compared the fields of 36 web types (`types.ts`, `admin.ts`, `owner.ts`) with the matching OpenAPI schemas. No response field the web reads is missing from the API. One request type was looser than the API: `TableInput` allows `active`, which `TableCreate` does not have, and the API fails on unknown fields. The form never sends it on create, so there was no live bug; `createTable` now takes `Omit<TableInput, "active">` so the compiler stops it.

| Command | Result |
|---|---|
| `cd apps/api && ./mvnw verify` | BUILD SUCCESS; 96 unit, 145 integration, 0 failed |
| `npx vitest run src/lib/api/contract.test.ts` | 65 passed |
| `npx tsc --noEmit`, `npx eslint src`, `npm test` | clean; 222 passed (38 files) |
| `npm run build` | passed |
| `trace_check.py`, hook tests | OK, OK |

Not covered by these checks: response field types and nullability beyond names (the end-to-end suite exercises real responses), and the shape of query strings (names of query parameters are not compared with the OpenAPI parameters).

