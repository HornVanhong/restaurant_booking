# Verify Report: CHORE-053 admin Reservations redesign (2026-12-17)

> **Requirements covered:** FR-026, NFR-006, NFR-009 (screen layout and filter controls only)
> **Commit / branch:** uncommitted on `main` over `0a0f79e`
> **Verified by:** Claude (Sonnet 5.5)

## 0. Scope

The owner's brief to turn the Reservations screen into a compact, professional management table.

- **Files changed:**
  - `components/admin/Reservations.tsx` (rewritten, same props, API calls and logic);
  - `components/admin/Reservations.test.tsx` (new);
  - `components/admin/ui.tsx` (`adminDangerClass`; the earlier opt-in `top` row alignment is kept);
  - `components/admin/Cuisines.tsx` (uses the shared `adminDangerClass` in place of its own copy);
  - `en.ts` and `km.ts` (`admin.reservations.clear`, `noMatchBody`, `noneBody`);
  - `e2e/admin-reservations.spec.ts`.
- **Not changed:** the API, routes, schema, dependencies, `ConfirmDialog`, `StatusBadge`, `SourceBadge`, the label texts that TC-173 and TC-179 use, or SPEC-006 (it lists only the route and the endpoint).
- **Status filter:** option A, toggle chips. The values are the backend's `ReservationStatus` (`CONFIRMED`, `COMPLETED`, `CANCELLED`, `NO_SHOW`). There is no `MISSED`: the shared status names show `NO_SHOW` as "Missed". All sends no `status`.
  - The unit test asserts each chip's request value.
  - A chip click is one request, as the old dropdown change was.
- **Clear filters:** resets From and To to today in Asia/Phnom_Penh (the page's existing `todayIn` convention), the status and the reference. A restaurant scope stays, and there is no navigation. It is disabled while nothing differs from the default, and the empty and no-match state shows one more.
- **Time zone:** unchanged and dynamic. `zoneLabel(r.restaurant.timeZone, startsAt)`; nothing is hard-coded.
- **Cancelling:** the same `ConfirmDialog`, required reason, `cancelByAdmin`, 409 handling and visibility rule (`CONFIRMED` and in the future).
- **No data invented:** no counts, restaurants or records are added.

## 1. Commands Run

```text
cd apps/web && npm run lint && npm run typecheck && npm test   # exit 0; 43 files, 261 tests passed (10 new)
API_PORT=8081 DB_PORT=55433 docker compose -p restaurant-booking-e2efresh -f compose.yaml -f compose.e2e.yaml up -d --build --wait db api
cd apps/web && E2E_PORT=3101 API_ORIGIN=http://localhost:8081 npx playwright test e2e/zz-shots.spec.ts --project=desktop-chromium --workers=1
    # throwaway spec, deleted: real bookings (confirmed and customer-cancelled); en at 1440/1280/768/390/360/320 and km at 1440/390/320;
    # list, a Missed filter with no result, the loading skeleton (route held 3 s) and the error state (route aborted); overflow 0 in every state
cd apps/web && E2E_PORT=3101 API_ORIGIN=http://localhost:8081 npx playwright test e2e/admin- e2e/keyboard.spec.ts e2e/smoke.spec.ts e2e/mobile.spec.ts   # 58 passed
API_PORT=8081 DB_PORT=55433 docker compose -p restaurant-booking-e2efresh -f compose.yaml -f compose.e2e.yaml down -v
python3 .claude/hooks/trace_check.py   # [guard:trace_check] OK
python3 -m unittest discover -s .claude/hooks -p "test_*.py"   # OK
```

The Playwright web server runs `npm run build` and then the standalone server (`playwright.config.ts`), so the production build passed on the final code. A separate `npm run build` was not run. The demo stack was not touched.

## 2. Results

| TC ID | Result | Evidence |
|---|---|---|
| TC-173 (find by date and by reference; cancel) | Pass | `admin-reservations.spec.ts`, original test unchanged, desktop and mobile |
| TC-173 (chips, one restaurant, Clear filters, empty and no-match) | Pass | `admin-reservations.spec.ts`, new test, desktop and mobile; passed twice alone and once in the full run |
| TC-173 (time zones; status values; Clear filters; 409; empty, error and loading states) | Pass | `Reservations.test.tsx`, 10 tests |
| TC-179 (axe, 320 px reflow, en and km; this page with rows) | Pass | `admin-accessibility.spec.ts` |
| TC-180 (keyboard) | Pass | `admin-accessibility.spec.ts` |
| TC-178 (Khmer admin pages) | Pass | `admin-localization.spec.ts` |

## 3. Manual Inspection

I looked at the screenshots from the throwaway spec in both languages at all six required widths (Khmer at three).

- **Desktop 1440:** one line per row. A first screenshot showed "Lotus Courtyard" and "2 people" wrapping; I widened the columns, narrowed the action buttons and stopped the wrapping. The "Cancelled by the customer" note then fitted on one line.
- **1280 and 768:** five columns, with the actions on a line under each row, right-aligned.
- **Phones (390, 360, 320):** cards. At 320 px the two buttons stack. The status chips are one row that scrolls sideways inside the toolbar, because they otherwise filled the first screen; it is not page overflow.
- **Khmer:** the table, chips and cards render in Noto Sans Khmer and nothing clips.
- **Not done:** no screen reader was used. I could only seed confirmed and customer-cancelled bookings, so the Completed, Missed and Phone/Walk-in appearances were not seen on screen (the status badge and source badge are unchanged shared components).

## 4. Issues Found

- **Test isolation (fixed):** the new e2e test failed once in a full run, because other runs had left more than 20 bookings on the day it used and its rows moved to page 2. It now books on a day of its own (LESSONS 2026-12-17).
- **Formatting:** `admin-reservations.spec.ts` already had one line over 120 columns before this change.
- **Khmer review:** the three new Khmer strings are unreviewed by a native speaker (CHORE-013).
- **Not built:** the brief mentions the people icon and "small appropriate" visuals; there is no separate "unlimited" restaurant selector, because the existing "Only this restaurant" and "Show all restaurants" controls are kept as they are.

## 5. Verdict

- [x] **Verified:** the linked TCs pass on the final code.
