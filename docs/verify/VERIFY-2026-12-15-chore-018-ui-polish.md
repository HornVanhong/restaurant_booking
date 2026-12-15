# Verify Report: UI polish, CHORE-018 (2026-12-15)

> **Requirements covered:** none new; NFR-006, NFR-009 and NFR-011 checked for regressions
> **Commit / branch:** the CHORE-018 commit on `main`, on top of `944ef60`
> **Verified by:** Claude (Sonnet 5.5)

Changed: styling and layout in `apps/web` only. No API, route, message key, dependency or test was changed.

## 1. Commands Run

| Command (in `apps/web`) | Result |
|---|---|
| `npm run lint`, `npm run typecheck` | clean |
| `npm test` | 143 passed (32 files) |
| `npm run test:e2e`, empty database, desktop and mobile Chromium | 126 passed, including the axe-core, keyboard, 320 px, localization and security-header specs |
| `python3 -m unittest discover -s .claude/hooks -p "test_*.py"` | 22 tests, OK |
| `python3 .claude/hooks/trace_check.py` | `[guard:trace_check] OK` |

## 2. Screenshots

Made-up demo data in a temporary database. Customer, owner and admin pages, in `en` and `km`, at 1280 px and 320 px. The script measured horizontal overflow on every one: none. I looked at a selection of them, not all.

## 3. What changed

- Terracotta (`orange-800`) for actions, warm page background, common card, field, badge, alert, empty-state, loading and section-menu styles.
- Header: a drawn logo mark and a mark on the current page's link. The link is rendered the same before hydration (BUG-004).
- Home: hero with the search card, cuisine chips, card grid with 16:10 pictures and a drawn placeholder.
- Restaurant page: large lead photo; on wide screens the booking panel sits beside the details. It stays last in the reading and focus order.
- Dashboards: pill section menus, tiles, two-column user list, accented reservation rows.

## 4. Not checked

- Screen reader (CHORE-014 stays open) and native Khmer review (CHORE-013).
- Safari, Firefox and real phones.
- Hover effects and dialog animation were not looked at one by one. The existing reduced-motion rule switches off all transitions and animations.

## 5. Verdict

- [x] No regression found by the automated checks. NFR statuses are unchanged.

## 6. Follow-up: CHORE-019 (2026-12-15)

- The home page listed every cuisine. It now shows the first 12; the rest open with "Show N more".
- The first full run failed TC-116: axe scanned the cancel dialog while the new fade-in left it half transparent. The dialog now slides without fading.
- After both: lint and typecheck clean, 143 unit tests, `npm run test:e2e` on an empty database: 128 passed (one new test, desktop and mobile).
- The new Khmer string belongs to the native-speaker review (CHORE-013).

## 7. Follow-up: CHORE-020 restaurant page (2026-12-15)

- Photo mosaic from three photos, header with tags, hours on one line per day, booking panel sticky on wide windows at least 40rem tall.
- The outline drawn around `main` after a page change is removed; controls keep their focus outline.
- Lint and typecheck clean, 143 unit tests, `npm run test:e2e` on an empty database: 128 passed. No horizontal overflow at 320 or 1210 px.
- Not checked: the sticky panel with a full list of times in a short window.

## 8. Follow-up: CHORE-021 account page (2026-12-15)

- Profile card with initial, name and actions beside the next reservations; reservation cards gain a date tile (hidden from screen readers, the date is in the text).
- Lint and typecheck clean, 143 unit tests. No horizontal overflow at 1210 px (`en`) or 320 px (`km`).
- `npm run test:e2e`, empty database: 127 passed, 1 failed (TC-144, the language link click). Repeating TC-144 gave 1 failure in 30 runs here and 1 in 60 on `944ef60`. Recorded as BUG-005.

## 9. Follow-up: CHORE-022 header (2026-12-15)

- Pill links, a two-way language control at the far right (top right on phones), round sign-in and sign-out buttons.
- Lint and typecheck clean. `npm test`: one focus assertion in `ProfileEditor.test.tsx` failed once and passed in five later runs (143 passed).
- `npm run test:e2e`, empty database: 128 passed. Header screenshots, `en` and `km`, signed in and out, 1210 and 320 px: no horizontal overflow.
- TC-144 repeated 40 times per browser: 79 passed, 1 failed. BUG-005 stays open.
- On phones the language control is drawn top right but comes after the links in focus order.
