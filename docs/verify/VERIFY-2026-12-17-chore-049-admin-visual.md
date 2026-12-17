# Verify Report: CHORE-049 admin visual direction 2 (2026-12-17)

> **Requirements covered:** FR-015, FR-022, FR-024, FR-026 to FR-029, NFR-006, NFR-009 (look and layout only)
> **Commit / branch:** uncommitted changes on `main` over `54e0b7a` (CHORE-048 also uncommitted)
> **Verified by:** Claude (Opus 5.5)

---

## 0. Scope

The owner's "Restroq-inspired" brief and reference screenshot, adapted rather than copied. There is no glass (LESSONS 2026-12-15) and no upgrade or payment block.

- **Tokens** (`globals.css`):
  - colours: canvas `#FAF8F3`, cream `#F5F0E8`, peach `#FCE9DC`, coral `#F6D6C8`, ink `#29231F`, line `#EAE3DA`, ink-warm `#655E58`, success-ink `#11704C`;
  - four chart series;
  - `shadow-soft`;
  - keyframes `ring`, `grow-x` and `tile-in`. The global reduced-motion rule stops them.
- **Contrast** (computed):
  - `#77716C` is 4.24:1 on cream and 4.09:1 on peach, so `#655E58` (5.4:1+) is used on tinted surfaces.
  - `#A94424` is 5.04:1 on peach.
  - White on `#A94424` is 5.93:1.
  - `#16845B` is 4.41:1 on canvas, so it is not used for text.
- **Chart palette:** `#C65D35, #1A8A5F, #D39B2A, #3F72C2`, checked with the dataviz validator using `--pairs all`.
  - Lightness, chroma and the normal-vision floor pass.
  - Colour-blind separation is a WARN, at 6.9 for the protan pair green/terracotta.
  - Mitigation: 2 px gaps and a legend table that carries every number.
- **Shell:** a floating cream sidebar with a peach active pill and a terracotta bar. On phones it is a pill strip, and `nav` keeps its name (TC-178).
- **Overview:**
  - Bento layout:
    - an Accounts stacked bar;
    - Restaurants status bars;
    - a Reservations donut, with the total paragraph in its centre;
    - a deep "Waiting for review" tile, placed first below `lg`;
    - the 14-day trend chart (still 14 single-day calls);
    - a review queue with monograms, province, owners and created date;
    - recent activity tiles showing actor, role, action, target and time.
  - Percentages are derived from the API counts. They are hidden from screen readers and kept out of the count cells.
- **Lists:** pill filters and buttons, cream table heads, monograms in the restaurant list, and a pill pager.

## 1. Commands Run

```text
node <dataviz>/scripts/validate_palette.js "#C65D35,#3F72C2,#D39B2A,#1A8A5F" --mode light --surface "#FFFFFF" --pairs all   # see §0
cd apps/web && npm run lint && npm run typecheck && npm test   # exit 0; 42 files, 251 tests passed
API_PORT=8081 DB_PORT=55433 docker compose -p restaurant-booking-e2efresh -f compose.yaml -f compose.e2e.yaml up -d --wait db api
cd apps/web && E2E_PORT=3101 API_ORIGIN=http://localhost:8081 npx playwright test e2e/admin-   # 28 passed
cd apps/web && E2E_PORT=3101 API_ORIGIN=http://localhost:8081 npx playwright test e2e/zz-screens.spec.ts --project=desktop-chromium
    # throwaway spec, deleted: 6 pages, en at 1440/1280/768/390/360/320 and km at 1440/390; "OVERFLOW []"
cd apps/web && E2E_PORT=3101 API_ORIGIN=http://localhost:8081 npx playwright test e2e/admin- e2e/keyboard.spec.ts e2e/smoke.spec.ts e2e/mobile.spec.ts   # final code: 50 passed
API_PORT=8081 DB_PORT=55433 docker compose -p restaurant-booking-e2efresh -f compose.yaml -f compose.e2e.yaml down -v
python3 .claude/hooks/trace_check.py   # [guard:trace_check] OK
```

The Playwright web server runs `npm run build` before each run, so the production build passed on the final code. The demo stack was not touched.

## 2. Results

| TC ID | Result | Evidence |
|---|---|---|
| TC-167 | Pass | `Statistics.test.tsx` (unchanged assertions) |
| TC-170 to TC-178, TC-203 | Pass | `admin-*.spec.ts`, desktop and mobile Chromium |
| TC-179 (axe, 320 px) | Pass | `admin-accessibility.spec.ts`, en and km |
| TC-180 (keyboard) | Pass | `admin-accessibility.spec.ts` |
| (CHORE-048) | Pass | `DailyReservations.test.tsx` (4) |

## 3. Traceability Check

```text
[guard:trace_check] OK
```

## 4. Issues Found

- **Lint error (fixed):** `react-hooks/immutability` rejected a running total reassigned inside the donut's `map`. The offsets are now computed without reassignment.
- **Not fixed (existing):** form input borders (`stone-300`) are below 3:1 against white. This is unchanged from the rest of the site and is not made worse here.

## 5. Verdict

- [x] **Verified:** the linked admin TCs pass on the final code.
