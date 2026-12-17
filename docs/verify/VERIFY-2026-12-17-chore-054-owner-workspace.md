# Verify Report: CHORE-054 owner restaurant workspace redesign (2026-12-17)

> **Requirements covered:** FR-023, NFR-006, NFR-009 (layout and presentation of SPEC-005 §2.1 and §2.2 only)
> **Commit / branch:** uncommitted on `main` over `36a83bf`
> **Verified by:** Claude (Sonnet 5.5)

## 0. Scope

- **Files changed:** `owner/RestaurantShell.tsx`, `owner/RestaurantStatusBadge.tsx`, `owner/Overview.tsx`, `owner/Overview.test.tsx` (new), `components/icons.tsx` (5 icons), `en.ts`, `km.ts`.
- **Not changed:** the API, routes, permissions, the submit call and its error handling, every existing translation key and e2e assertion, `pages.tsx`, SPEC-005 (its §2.2 still describes the checklist; the owner may want it updated).
- **Setup steps:** basic information (phone, street, province and a cuisine, all four), weekly hours (`weekly.length > 0`, the existing rule), an active table, and submitted (status is `PENDING_REVIEW` or `APPROVED`).
- **Data:** hours and tables are read once in the shell, per page, and shared. While they load, or when they cannot be read, the Overview shows a skeleton or a retry and no "Missing"; the section links keep their last answer. The cover photo comes from the existing photo list. No request was added for data already read, except that the shell reads hours and tables again on the Hours and Tables pages, which read them themselves.
- **Submit for review:** option A. The button stays pressable with a muted look and a description (`aria-describedby`). `aria-disabled` is not used: Playwright refuses to click it, which would break TC-135.

## 1. Commands Run

```text
cd apps/web && npm run lint && npm run typecheck && npm test   # exit 0; 44 files, 275 tests passed (14 new)
API_PORT=8081 DB_PORT=55433 docker compose -p restaurant-booking-e2efresh -f compose.yaml -f compose.e2e.yaml up -d --build --wait db api
cd apps/web && E2E_PORT=3101 API_ORIGIN=http://localhost:8081 npx playwright test e2e/owner-
    # first run: 36 passed, 4 failed (TC-144 and TC-142, desktop and mobile); fixed in the component, tests untouched
cd apps/web && E2E_PORT=3101 API_ORIGIN=http://localhost:8081 npx playwright test e2e/owner- e2e/admin-access.spec.ts e2e/smoke.spec.ts   # 46 passed
    # throwaway screenshot spec, deleted: en 1440/1280/768/390/360/320, km 1440/390/320; draft (empty and partly filled), in review, changes needed, published; overflow 0 in all 25 shots
cd apps/web && npm run build   # exit 0
API_PORT=8081 DB_PORT=55433 docker compose -p restaurant-booking-e2efresh -f compose.yaml -f compose.e2e.yaml down -v
python3 .claude/hooks/trace_check.py   # [guard:trace_check] OK
python3 -m unittest discover -s .claude/hooks -p "test_*.py"   # OK
```

## 2. Results

| TC ID | Result | Evidence |
|---|---|---|
| TC-135 (both tests: complete, submit, review; rejected shows the reason and resubmits) | Pass | `owner-listing.spec.ts`, unchanged |
| TC-137, TC-142 (overview matches the bookings) | Pass | `owner-reservations.spec.ts`, unchanged |
| TC-144 (every owner page in Khmer) | Pass | `owner-localization.spec.ts`, unchanged |
| Owner access, accessibility (axe), hours, tables, photos, menu, alerts | Pass | the other `owner-*` specs |
| Step counts, next-up, unknown and error states, submit, review, published, today, preview | Pass | `Overview.test.tsx`, 14 tests |

## 3. Manual Inspection

I looked at the screenshots at all six widths in English and three in Khmer. Header, tabs (with fades and dots), setup card, today card and preview all fit with no horizontal overflow; below `lg` the preview moves under the main column.

- **Fixed after looking:** the "0 reservations" tile wrapped beside its icon (icon now above the text from `sm`); the preview photo was too tall at 768 px (flatter ratio between `md` and `lg`).
- **Not done:** no screen reader, and no real-device test. The Overview was seen only with the seeded data: a confirmed-booking list for a published restaurant, and a green test photo.
- **Contrast:** colours follow the Restroq rules (secondary text `ink-warm`, white on the dark orange buttons); I did not measure each pair beyond the axe scans in `owner-accessibility`.

## 4. Issues Found

- Two existing tests failed on the first run (name shown twice in `main`; "1 reservation" sentence gone). The design was changed to keep both; no assertion was edited.
- The section strip scrolls at every width, because ten links do not fit in 64 rem; the edge fades show it.
- The shell reads hours and tables again when the Hours or Tables page opens, so those two pages make one duplicate read each.
- The new Khmer strings are unreviewed by a native speaker (CHORE-013).

## 5. Verdict

- [x] **Verified:** the linked TCs pass on the final code.
