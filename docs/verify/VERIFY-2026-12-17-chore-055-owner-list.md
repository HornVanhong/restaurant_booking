# Verify Report: CHORE-055 owner "My restaurants" list redesign (2026-12-17)

> **Requirements covered:** FR-023, NFR-006, NFR-009 (layout of SPEC-005 §2.1 `/owner` only)
> **Commit / branch:** uncommitted on `main` over `36a83bf`, with the uncommitted CHORE-054 files
> **Verified by:** Claude (Sonnet 5.5)

## 0. Scope

- **Files changed:** `owner/RestaurantList.tsx` (rewritten), `owner/RestaurantList.test.tsx` (new), `en.ts`, `km.ts` (`owner.subtitle`, `count`, `summaryLabel`, `manage`, `updated`, `emptyHelp`).
- **Not changed:** the API, routes, the role guard, `Loaded`, the existing keys and e2e assertions ("My restaurants", "Add your first restaurant").
- **Data:** only what `listRestaurants()` returns (`id`, `slug`, `name`, `status`, `statusReason`, `createdAt`, `updatedAt`). No other request; the counts and the summary are computed in the browser. Initials come from the name.
- **Dates:** "Updated" uses `updatedAt` in `Asia/Phnom_Penh`, because the list carries no restaurant time zone.
- **Links:** each card has one link, the name, stretched over the whole card; "View public page" (published only) sits above it. The "Manage restaurant →" cue is decorative.
- **Header "Add restaurant":** shown only when there is at least one restaurant, so the empty state has a single add link.

## 1. Commands Run

```text
cd apps/web && npm run lint && npm run typecheck && npm test   # exit 0; 45 files, 283 tests passed (8 new)
API_PORT=8081 DB_PORT=55433 docker compose -p restaurant-booking-e2efresh -f compose.yaml -f compose.e2e.yaml up -d --build --wait db api
cd apps/web && E2E_PORT=3101 API_ORIGIN=http://localhost:8081 npx playwright test e2e/zz-shots.spec.ts --project=desktop-chromium
    # throwaway spec, deleted: five restaurants of one owner (2 published, review, draft, rejected with a reason), one draft, none;
    # en 1440/1280/768/390/360/320, km 1440/390/320; overflow 0 in every shot
cd apps/web && E2E_PORT=3101 API_ORIGIN=http://localhost:8081 npx playwright test e2e/owner- e2e/auth.spec.ts e2e/mobile.spec.ts
    # first run: 62 passed, 4 failed (TC-145 axe, color-contrast, desktop and mobile, en and km); fixed; final run: 66 passed
cd apps/web && npm run build   # exit 0
API_PORT=8081 DB_PORT=55433 docker compose -p restaurant-booking-e2efresh -f compose.yaml -f compose.e2e.yaml down -v
python3 -m unittest discover -s .claude/hooks -p "test_*.py"   # OK
python3 .claude/hooks/trace_check.py   # [guard:trace_check] OK
```

## 2. Results

| TC ID | Result | Evidence |
|---|---|---|
| TC-135 (empty list, "Add your first restaurant", create, submit) | Pass | `owner-listing.spec.ts`, unchanged |
| Sign-in lands on "My restaurants" | Pass | `auth.spec.ts`, unchanged |
| TC-144 (Khmer owner pages), TC-145 (axe, 320 px reflow) | Pass | `owner-localization.spec.ts`, `owner-accessibility.spec.ts` |
| Heading, count, one add link; status counts; one link per card; public link only when published; reason without an alert; empty; loading; error | Pass | `RestaurantList.test.tsx`, 8 tests |

## 3. Manual Inspection

I looked at the screenshots in both languages at the listed widths: five cards in two columns at 1440 and 768, one column on phones, one card at half width without stretching, and the empty state centred. Khmer names, badges and the reason box wrap without clipping.

- **Not done:** no screen reader, no real device. The card's hover lift and focus ring were not exercised in a screenshot.

## 4. Issues Found

- **TC-145 (fixed):** the cards faded in by opacity, and axe scanned them half-faded (`color-contrast`). They now rise by a transform only.
- **Flaky test, not mine:** `ProfileEditor.test.tsx` (TC-134) failed once in one full run (focus assertion) and passed in 3 of 3 runs alone and in the final full run. I did not touch that file or its component; it is worth watching.
- **Test bug (fixed):** my first `beforeEach` returned the mock, which Vitest ran as a cleanup (LESSONS 2026-12-17).
- **Khmer review:** the 6 new Khmer strings are unreviewed by a native speaker (CHORE-013).

## 5. Verdict

- [x] **Verified:** the linked TCs pass on the final code.
