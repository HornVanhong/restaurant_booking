# Verify Report: CHORE-048 admin dashboard redesign (2026-12-17)

> **Requirements covered:** FR-015, FR-022, FR-024, FR-026, FR-027, FR-028, FR-029, FR-030, NFR-006, NFR-009 (look and layout only; no behaviour change)
> **Commit / branch:** uncommitted changes on `main` over `54e0b7a`
> **Verified by:** Claude (Opus 5.5)

---

## 0. Scope

A visual redesign of the administrator pages, on the owner's brief of 2026-12-17. The APIs, database, routes, permissions, business rules and message keys that were already there are unchanged. No dependency was added. Nothing was deployed.

- **Shell** (`AdminShell.tsx`): from `lg` up, a sticky left sidebar with section icons, a current-page bar, the signed-in administrator and **Sign out**. Below `lg`, the same `nav` is a row of tabs that scrolls sideways and brings the current tab into view. On admin pages the background is canvas `#F8F9FA` and the marketing footer is hidden.
- **Shared pieces** (`ui.tsx`): page header with breadcrumb, panels, empty state, skeletons, an error banner with **Try again**, rows that are cards on phones and table rows from `md`, and initials avatars. `Pager.tsx` restyled.
- **Overview** (`Overview.tsx`, new `DailyReservations.tsx`):
  - greeting, today's date and **Refresh**;
  - the date-range form (labels unchanged);
  - three totals cards with proportion bars, kept as the TC-167/TC-174 regions;
  - a "Waiting for review" card;
  - a 14-day reservations-per-day bar chart with a table view;
  - a review queue of the newest 5 pending restaurants;
  - the 6 newest audit events.
  - All of it is real API data. Each chart day is one `GET /admin/statistics?from=d&to=d` (14 calls), because the API has no daily series.
- **Lists:**
  - Restaurants: location, owners, status, created.
  - Users: avatar, email, role, status, registered.
  - Reservations: guest and reference, restaurant, date and time, guests, status, actions.
  - Audit log: card per event, with the same terms and values as before.
  - Cuisines: an add card next to a table.
  - Every row is still an `li`, with the same link and button names.
- **Detail pages** (restaurant review, user, new administrator): header with breadcrumb; the "All restaurants" and "All accounts" links stay.
- **Messages:** new keys `admin.shell.*`, `admin.actions`, and extra `admin.overview`, `restaurants`, `users`, `reservations` and `cuisines` keys, in both `en.ts` and `km.ts`. The new Khmer joins the CHORE-013 review.
- **Theme and helpers:**
  - `globals.css`: tokens `brand #C65D35`, `brand-deep #A94424`, `ink #24211E`, `ink-soft #77716C`, `line #E8E8E8`, `canvas #F8F9FA`, plus a `grow` keyframe. The global reduced-motion rule still stops all animation.
  - `format.ts`: `formatDateShort` added.
  - `icons.tsx`: nine icons added.

Colour use (contrast computed):

| Colour | Ratio on white | Used for |
|---|---|---|
| `#C65D35` | 4.18:1 | Bars, icons and the current-page bar only, never text. Above 3:1, so it passes for non-text marks. |
| `#A94424` | 5.93:1 | Text, and the fill behind white button text. |
| `#77716C` | 4.81:1 | Secondary text. |

## 1. Commands Run

```text
cd apps/web && npx vitest run src/components/admin            # 25 passed (after the test fix in §4)
cd apps/web && npx vitest run src/lib/i18n/format.test.ts     # 9 passed
cd apps/web && npm run lint && npm run typecheck && npm test  # exit 0; 42 files, 251 tests passed
cd apps/web && npm run build                                  # exit 0, all admin routes built
API_PORT=8081 DB_PORT=55433 docker compose -p restaurant-booking-e2efresh -f compose.yaml -f compose.e2e.yaml up -d --build --wait db api
cd apps/web && E2E_PORT=3101 API_ORIGIN=http://localhost:8081 npx playwright test e2e/admin-
    # first run: 12 failed, 16 passed (320 px overflow; see §4); after the fix: 28 passed; final code: 28 passed (1.9 min)
cd apps/web && E2E_PORT=3101 API_ORIGIN=http://localhost:8081 npx playwright test e2e/keyboard.spec.ts e2e/smoke.spec.ts e2e/accessibility.spec.ts e2e/mobile.spec.ts e2e/security-headers.spec.ts
    # 38 passed
cd apps/web && E2E_PORT=3101 API_ORIGIN=http://localhost:8081 npx playwright test e2e/zz-screens.spec.ts --project=desktop-chromium
    # throwaway screenshot spec (deleted afterwards): 6 pages × en at 1440/1280/768/390/360 and km at 1440/390;
    # scrollWidth never above the viewport ("OVERFLOW []")
API_PORT=8081 DB_PORT=55433 docker compose -p restaurant-booking-e2efresh -f compose.yaml -f compose.e2e.yaml down -v
python3 .claude/hooks/trace_check.py                          # [guard:trace_check] OK
python3 -m unittest discover -s .claude/hooks -p "test_*.py"  # OK
```

The e2e runs used a throwaway stack on ports 8081 and 55433. The demo stack (`restaurant-booking-demo`, ports 3000, 8080 and 55432) was neither stopped nor written to. Its containers were still healthy afterwards.

## 2. Results

| TC ID | Requirement | Result | Evidence |
|-------|-------------|--------|----------|
| TC-167 | FR-024 | Pass | `Statistics.test.tsx` (2 tests). Its assertions are unchanged; the mock gains `listAuditEvents`, and the chart is stubbed because it counts `getStatistics` calls |
| TC-170 | FR-015, FR-020 | Pass | `admin-restaurants.spec.ts`, desktop and mobile |
| TC-171, TC-172, TC-203 | FR-015, FR-029, FR-030 | Pass | `admin-users.spec.ts` (4 tests), desktop and mobile |
| TC-173 | FR-026, FR-027 | Pass | `admin-reservations.spec.ts`, desktop and mobile |
| TC-174 | FR-024 | Pass | `admin-overview.spec.ts`, desktop and mobile |
| TC-175 | FR-028 | Pass | `admin-audit.spec.ts`, desktop and mobile |
| TC-176 | FR-022, FR-015 | Pass | `admin-cuisines.spec.ts`, desktop and mobile |
| TC-177 | FR-015, NFR-001 | Pass | `admin-access.spec.ts`, desktop and mobile |
| TC-178 | NFR-009 | Pass | `admin-localization.spec.ts`, desktop and mobile |
| TC-179 | NFR-006 | Pass | `admin-accessibility.spec.ts` (axe, 320 px reflow), en and km, desktop and mobile |
| TC-180 | NFR-006 | Pass | `admin-accessibility.spec.ts` keyboard test, desktop and mobile |
| (new) | FR-024 | Pass | `DailyReservations.test.tsx` (4 tests): 14 single-day calls, the table, the empty state, the error with **Try again**, axis steps |

## 3. Traceability Check

```text
[guard:trace_check] OK
```

## 4. Issues Found

All of these were fixed before the final runs. No BUG row is open.

- **320 px overflow and mobile click timeouts.** The first e2e run had 12 failures: the page was 765 px wide at 320 px. Cause: below `lg` the shell grid had no column template, so its implicit column took the full width of the sideways-scrolling tab row. Fix: `grid-cols-[minmax(0,1fr)]` and `min-w-0`.
- **Unit test failing after a passing render.** `beforeEach(() => mock.mockReset())` returns the mock, and Vitest runs a function returned from `beforeEach` as its teardown, so the test called the mock once more. Fix: a block body.
- **Layout fixes seen in the screenshots:**
  - the chart's top axis label touched the subtitle;
  - review-queue rows were too narrow on phones;
  - the "Suspended" badge ran into the next column at 768 px;
  - an empty band appeared under the tab row on phones, because the grid stretched its rows;
  - the current tab was off-screen on phones.

## 5. Verdict

- [x] **Verified:** every admin TC listed above passes on the final code. Requirement statuses do not change; this was a restyle.

## 6. Second pass (owner feedback, same day)

The owner asked for a cleaner reservations page (screenshot of the filter bar and list).

**Changes:**
- **Filter bars:** labels sit on one line, fields share the row, and hints or errors appear under their own field. The submit button is a filled brand button level with the inputs (`toolbarClass`, `toolbarSubmitClass`). This applies to restaurants, users, reservations and the overview range.
- **Page subtitles:** added under each list title (`admin.<section>.subtitle`, en and km).
- **Reservation rows:**
  - guest initials avatar, and the reference as a code tag;
  - from 85rem (1360 px) up, a fixed-width actions column with the two buttons side by side, so every row lines up;
  - below that, the actions sit on their own line under the booking.
- **Tailwind note:** the `min-[1360px]` variant was ordered before `md:` and lost to it, so the breakpoint is written in rem.

**Checks:**

```text
cd apps/web && npm run lint && npm run typecheck && npm test   # exit 0; 42 files, 251 tests passed
cd apps/web && E2E_PORT=3101 API_ORIGIN=http://localhost:8081 npx playwright test e2e/admin-   # 27 passed, 1 failed
cd apps/web && E2E_PORT=3101 API_ORIGIN=http://localhost:8081 npx playwright test e2e/admin-accessibility.spec.ts --repeat-each=3   # 18 passed
```

- **The one failure:** TC-179 (km, mobile) timed out at sign-in. The page still showed "Signing in…" after 5 s while parallel workers signed in. All 18 runs of the repeat passed.
- **Screenshots:** taken at 1440, 768 and 390 px; nothing overflows.
- **Not run in this pass:** the full build was not run separately; the Playwright web server builds the production app before each e2e run.
