# Verify Report: CHORE-050 admin Cuisines restyle (2026-12-17)

> **Requirements covered:** FR-022, NFR-006 (look and layout only)
> **Commit / branch:** uncommitted on `main` over `54e0b7a`, with CHORE-048 and CHORE-049
> **Verified by:** Claude (Opus 5.5)

## 0. Scope

The owner sent a screenshot of `/en/admin/cuisines` and asked for a better style. Only `components/admin/Cuisines.tsx` and three new icons (`PlusIcon`, `PencilIcon`, `TrashIcon`) in `components/icons.tsx` changed.

- **Photos:** the row pictures are the existing stock photos from the home page (`cuisinePhoto`, CHORE-024). They are decoration (`alt=""`), and a cuisine with no keyword match gets a bowl tile instead.
- **Slug line:** a slug line was tried and removed, because the API slug for "Café" is `caf`, which reads like a typo.
- **Names and roles:** accessible names, the list semantics and the page's one status line are unchanged.

## 1. Commands Run

```text
API_PORT=8081 DB_PORT=55433 docker compose -p restaurant-booking-e2efresh -f compose.yaml -f compose.e2e.yaml up -d --build --wait db api
cd apps/web && E2E_PORT=3101 API_ORIGIN=http://localhost:8081 npx playwright test e2e/zz-shots.spec.ts --project=desktop-chromium --workers=1
    # throwaway spec, deleted: seeded 9 cuisines; en at 1440/1024/768/390/320 and km at 1440; horizontal overflow 0 at every width
cd apps/web && npm run lint && npm run typecheck && npm test   # exit 0; 42 files, 251 tests passed
cd apps/web && E2E_PORT=3101 API_ORIGIN=http://localhost:8081 npx playwright test e2e/admin- e2e/keyboard.spec.ts e2e/mobile.spec.ts   # 46 passed
API_PORT=8081 DB_PORT=55433 docker compose -p restaurant-booking-e2efresh -f compose.yaml -f compose.e2e.yaml down -v
python3 .claude/hooks/trace_check.py   # [guard:trace_check] OK
python3 -m unittest discover -s .claude/hooks -p "test_*.py"   # OK
```

The Playwright web server builds the app (`npm run build`) before each run. The demo stack was not touched.

## 2. Results

| TC ID | Result | Evidence |
|---|---|---|
| TC-176 (add, rename, delete; in-use refused) | Pass | `admin-cuisines.spec.ts` |
| TC-179 (axe, 320 px) | Pass | `admin-accessibility.spec.ts` |
| TC-180 (keyboard) | Pass | `admin-accessibility.spec.ts` |

## 3. Issues Found

- **Not changed:** the API turns "Café" into the slug `caf`, dropping the accented letter. It is not shown on the page any more. It is outside this task.

## 4. Second pass: Cancel on rename (owner's question)

The owner asked why the rename form had no Cancel. The only way to close it was pressing Rename again, and nothing on screen showed that.

- **Changes:**
  - Cancel next to Save, below the fields;
  - Escape closes the form;
  - the English field takes focus when the form opens;
  - closing puts focus back on Rename;
  - the form has a "Rename Café" line and a check icon on Save;
  - Rename stays tinted while its form is open. An earlier version added the tint on top of `bg-white`, which won.
- **New key:** `admin.cuisines.cancel`, "Cancel" / "បោះបង់". The Khmer is the wording `owner.actions.cancel` already uses.
- **Test:** TC-176 in `e2e/admin-cuisines.spec.ts` now checks that Cancel and Escape close the form, keep the old name and return focus to Rename.

```text
cd apps/web && npm run lint && npm run typecheck && npm test   # exit 0; 42 files, 251 tests passed
cd apps/web && E2E_PORT=3101 API_ORIGIN=http://localhost:8081 npx playwright test e2e/admin- e2e/keyboard.spec.ts e2e/mobile.spec.ts   # 46 passed
```

Screenshots of the open form were taken with a throwaway spec, since deleted: en at 1440, 768 and 390, and km at 1440, with no horizontal overflow; plus an empty-name error at 1440.

## 5. Verdict

- [x] **Verified:** the linked TCs pass on the final code.
