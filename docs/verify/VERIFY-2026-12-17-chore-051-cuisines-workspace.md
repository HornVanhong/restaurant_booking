# Verify Report: CHORE-051 admin Cuisines workspace (2026-12-17)

> **Requirements covered:** FR-022, NFR-006, NFR-009 (screen behaviour and layout only)
> **Commit / branch:** uncommitted on `main` over `d3d08a0`
> **Verified by:** Claude (Sonnet 5.5)

## 0. Scope

The owner's CHORE-051 brief: turn the Cuisines screen into a full-width directory with search and move Add and Rename into a dialog.

- **Files changed:**
  - `components/admin/Cuisines.tsx`;
  - `components/admin/CuisineDialog.tsx` (new);
  - `app/globals.css` (scroll lock behind a modal);
  - `en.ts` and `km.ts` (13 keys under `admin.cuisines`; `subtitle` reworded);
  - `e2e/admin-cuisines.spec.ts` and `e2e/admin-accessibility.spec.ts`.
- **Not changed:** the API, routes, schema, dependencies, `ConfirmDialog.tsx` and `cuisinePhoto.ts`.
- **Header:** `AdminHeader` is exported from `ui.tsx`; the brief's `AdminHeader.tsx` does not exist.
- **Dialog:**
  - it is a native modal `<dialog>`, like `ConfirmDialog`, so the page behind it is inert and focus stays inside;
  - it opens on the English field;
  - Cancel, the close button, Escape and a click on the dimmed area close it (not while saving);
  - focus returns to the opener;
  - Save is off while the request runs, and for Rename until a name changes;
  - an API error shows as `role="alert"` inside the dialog;
  - on phones it is a bottom sheet.
- **Directory:**
  - columns: photo, English, Khmer, actions;
  - below `md` each row is a card with the photo and both names on top and two full-width buttons below;
  - photos come from `cuisinePhoto` (CHORE-024), with a bowl tile when there is no match;
  - no restaurant counts, because the API has none.
- **Search:**
  - client-side, with no extra request (asserted);
  - matches either name, ignoring case and Latin accents (Khmer letters are untouched);
  - the "n of N" line uses `aria-live="polite"`, not `role="status"`, which stays with the page notice.
- **SPEC-006:** it does not describe inline rename, so its text is unchanged.
- **Original TC-176 assertions kept:** add, rename, delete, in-use refusal, Cancel, Escape, focus return, pre-filled values.
- **New assertions:**
  - both validation errors;
  - the 60-character limit;
  - a duplicate-name API error in the dialog;
  - the double-press guard;
  - search;
  - the Khmer dialog.

## 1. Commands Run

```text
cd apps/web && npm run lint && npm run typecheck && npm test   # exit 0; 42 files, 251 tests passed
API_PORT=8081 DB_PORT=55433 docker compose -p restaurant-booking-e2efresh -f compose.yaml -f compose.e2e.yaml up -d --build --wait db api
cd apps/web && E2E_PORT=3101 API_ORIGIN=http://localhost:8081 npx playwright test e2e/admin-cuisines.spec.ts   # 8 passed (4 tests x desktop and mobile)
cd apps/web && E2E_PORT=3101 API_ORIGIN=http://localhost:8081 npx playwright test e2e/zz-shots.spec.ts --project=desktop-chromium --workers=1
    # throwaway spec, deleted: en at 1440/1280/768/390/360/320 and km at 1440/390/320; each of page, Add dialog, Add
    # errors, Rename dialog, search and no-match; horizontal overflow 0 in every state
cd apps/web && E2E_PORT=3101 API_ORIGIN=http://localhost:8081 npx playwright test e2e/admin- e2e/keyboard.spec.ts e2e/smoke.spec.ts e2e/mobile.spec.ts   # 56 passed
API_PORT=8081 DB_PORT=55433 docker compose -p restaurant-booking-e2efresh -f compose.yaml -f compose.e2e.yaml down -v
python3 .claude/hooks/trace_check.py   # [guard:trace_check] OK
python3 -m unittest discover -s .claude/hooks -p "test_*.py"   # OK
```

The Playwright web server runs `npm run build` and then the standalone server (`playwright.config.ts`), so the production build passed on the final code. A separate `npm run build` was not run. The demo stack was not touched.

## 2. Results

| TC ID | Result | Evidence |
|---|---|---|
| TC-176 (add, rename, delete; in-use refused; dialogs, validation, API error, double press, search, Khmer) | Pass | `admin-cuisines.spec.ts`, 4 tests, desktop and mobile |
| TC-179 (axe and 320 px reflow, en and km; now also the Add dialog with errors and a Rename dialog) | Pass | `admin-accessibility.spec.ts` |
| TC-180 (keyboard) | Pass | `admin-accessibility.spec.ts` |
| TC-178 (Khmer admin pages) | Pass | `admin-localization.spec.ts` |

## 3. Manual Inspection

I looked at the screenshots from the throwaway spec, in both languages, at all six required widths (Khmer at three).

- **Desktop:** the directory is level, with thumbnails of one size and aligned actions. The dialogs are centred.
- **Phones:** the dialogs are bottom sheets and no sheet clips. At 320 px the Rename title wraps cleanly.
- **Khmer:** the dialog and the cards render in Noto Sans Khmer.
- **Disabled Save:** the unchanged-Rename Save is visibly dimmed.
- **Not done:** no screen reader was used, and the touch keyboard was not tried on a real phone.

## 4. Issues Found

- **Test scope (fixed):** `getByLabel` inside a row also matched the closed dialog's inputs. The test now addresses the dialog by role.
- **Backdrop blur:** the dimmed area has the site-wide 2 px blur (`globals.css`, `dialog::backdrop`), as the Delete dialog does. I left it for consistency.
- **Accented slug:** the API still turns "Café" into the slug `caf` (reported with CHORE-050; not changed).
- **Khmer review:** the 13 new Khmer strings are unreviewed by a native speaker (CHORE-013).
- **Formatting:** `admin-accessibility.spec.ts` already had a line over 120 columns before this change; I did not reformat it.

## 5. Verdict

- [x] **Verified:** the linked TCs pass on the final code.
