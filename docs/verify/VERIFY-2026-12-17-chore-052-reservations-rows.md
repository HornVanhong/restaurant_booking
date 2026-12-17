# Verify Report: CHORE-052 admin Reservations row alignment (2026-12-17)

> **Requirements covered:** FR-026, NFR-006 (layout only)
> **Commit / branch:** uncommitted on `main` over `d3d08a0`, together with CHORE-051
> **Verified by:** Claude (Sonnet 5.5)

## 0. Scope

The owner's screenshot of one cancelled reservation showed its cells at different heights: the guest, restaurant and guest count sat in the middle while the status sat at the top. The status note wrapped onto two lines.

- **Changes:**
  - `components/admin/ui.tsx`: the shared `Row` has an opt-in `top` prop, which top-aligns cells.
  - `components/admin/Reservations.tsx`:
    - uses `top`;
    - gives the single-line cells a small top padding so they share a line with the guest's name;
    - widens the status and date columns from 85 rem up;
    - sets the status note in `text-ink-warm`.
- **Not changed:** other lists, strings, accessible names, the API.

## 1. Commands Run

```text
API_PORT=8081 DB_PORT=55433 docker compose -p restaurant-booking-e2efresh -f compose.yaml -f compose.e2e.yaml up -d --build --wait db api
cd apps/web && E2E_PORT=3101 API_ORIGIN=http://localhost:8081 npx playwright test e2e/zz-shots.spec.ts --project=desktop-chromium --workers=1
    # throwaway spec, deleted: a restaurant, one guest, a customer-cancelled booking and a confirmed one; en at 1440/1115/768/390/320 and km at 1440; overflow 0 in all
cd apps/web && npm run lint && npm run typecheck && npm test   # exit 0; 42 files, 251 tests passed
cd apps/web && E2E_PORT=3101 API_ORIGIN=http://localhost:8081 npx playwright test e2e/admin- e2e/keyboard.spec.ts e2e/smoke.spec.ts e2e/mobile.spec.ts   # 56 passed
API_PORT=8081 DB_PORT=55433 docker compose -p restaurant-booking-e2efresh -f compose.yaml -f compose.e2e.yaml down -v
```

The Playwright web server builds the app before each run (`playwright.config.ts`).

## 2. Results

| TC ID | Result | Evidence |
|---|---|---|
| TC-173 (reservations list and cancel) | Pass | `admin-reservations.spec.ts` |
| TC-179 (axe, 320 px reflow) | Pass | `admin-accessibility.spec.ts` |

## 3. Manual Inspection

I looked at the screenshots at 1440 px in English and Khmer: each row is two lines high, cells share a first line, and the status note and the "(GMT+7)" stay on one line. I also looked at 1115 px, where the actions drop below the row, left-aligned. Below `md` the layout is unchanged. I did not look at the phone card list again after the change.

## 4. Verdict

- [x] **Verified:** the linked TCs pass on the final code.
