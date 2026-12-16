# Verify Report: BUG-005 lost language-switch click after page load (2026-12-16)

> **Requirements covered:** BUG-005; NFR-009 (TC-144, TC-178; TC-107 unit)
> **Commit / branch:** `main`, the BUG-005 commit (parent `c7d4cea`)
> **Verified by:** Claude (Opus 5.5)

---

## 1. Commands Run

```text
# Cause (temporary instrumented copy of TC-144, deleted afterwards; capture-phase pointerdown/click logging)
npx playwright test e2e/tmp-debug-144.spec.ts --project=mobile-chromium --repeat-each=40     # 1 failed: see §4
# Fix
cd apps/web && npx vitest run src/components/LanguageSwitcher.test.tsx                      # 5 passed
git stash push src/components/LanguageSwitcher.tsx && npx vitest run src/components/LanguageSwitcher.test.tsx
    # old code: 1 failed (the new BUG-005 test), 4 passed; then git stash pop
caffeinate -dims npx playwright test e2e/owner-localization.spec.ts e2e/tmp-debug-144.spec.ts e2e/admin-localization.spec.ts \
    -g "TC-144|TC-178" --project=mobile-chromium --repeat-each=40                            # 120 passed (7.7m)
caffeinate -dims npx playwright test e2e/owner-localization.spec.ts e2e/admin-localization.spec.ts \
    -g "TC-144|TC-178" --project=desktop-chromium --repeat-each=30                           # 60 passed (4.4m)
cd apps/web && npm run lint                                                                  # exit 0
cd apps/web && npm run typecheck                                                             # exit 0
cd apps/web && npm test                                                                      # 41 files, 246 passed
docker compose -p restaurant-booking-e2efresh -f compose.yaml -f compose.e2e.yaml up -d --build --wait db api
cd apps/web && npm run test:e2e                                                              # 179 passed, 1 failed, 2 skipped, 4 did not run
npx playwright test e2e/discovery.spec.ts -g "twelve cuisines" --project=mobile-chromium --repeat-each=40   # 37 passed, 3 failed
    # same with the old LanguageSwitcher.tsx (stashed): 32 passed, 8 failed
npx playwright test e2e/discovery.spec.ts -g "TC-108|TC-122" --project=mobile-chromium       # 4 passed (the 4 that did not run)
docker compose -p restaurant-booking-e2efresh -f compose.yaml -f compose.e2e.yaml down -v
./.github/scripts/security-scan.sh       # npm audit "found 0 vulnerabilities"; OSV "No issues found"; gitleaks "no leaks found"
python3 .claude/hooks/trace_check.py     # [guard:trace_check] OK
python3 -m unittest discover -s .claude/hooks -p "test_*.py"                                 # OK (22 tests)
```

The API is unchanged, so `./mvnw verify` was not run again (last run: CHORE-041, 106 unit and 172 integration passed). Two earlier repeat runs were discarded: the Mac slept during them (`pmset -g log`: sleep at 11:37, 12:06 and 12:23), and tests "took" 27 to 30 minutes.

## 2. Results

| TC ID | Requirement | Result | Evidence (log line, screenshot, test name) |
|-------|-------------|--------|---------------------------------------------|
| TC-107 | NFR-009 | Pass | `LanguageSwitcher.test.tsx` 5 tests, including "keeps the same link elements when the path becomes known (BUG-005)", which fails on the old code |
| TC-144 | NFR-009 | Pass | mobile 40 of 40 (plus 40 of 40 for the instrumented copy) and desktop 30 of 30 with `--repeat-each`; in the full e2e run, desktop and mobile |
| TC-178 | NFR-009 | Pass | mobile 40 of 40 and desktop 30 of 30 with `--repeat-each`; in the full e2e run, desktop and mobile |

Before and after, on mobile:

| Code | TC-144 runs | Failed |
|---|---|---|
| CHORE-041 tree (`6997e8f`), measured for that report | 166 | 11 |
| With the fix | 80 (TC-144 and its instrumented copy) | 0 |

## 3. Traceability Check

```text
[guard:trace_check] OK
```

## 4. Issues Found

- **Cause of BUG-005.** In a failed run the log showed `124 pointerdown target=A link=?lang=en react=none` and then no `click` event at all. The press landed on the server-rendered placeholder link. `LanguageSwitcher` rendered the links inside a Suspense boundary because it reads `useSearchParams()`. After hydration React replaced the placeholder `<a>` elements with new ones for the real path, and a browser fires no click when the pressed element is removed before release. The timing depends on how fast the page hydrates, which is why the CHORE-041 bundle made it more frequent.
- **Fix.** `LanguageSwitcher` renders `Links` once, outside the boundary, with the placeholder `?lang=` hrefs. A child `CurrentPath`, inside its own Suspense boundary, renders nothing and reports the path through an effect. React then only changes the `href` attributes of the same elements. Behaviour before the path is known is as before (BUG-004: a query-only link).
- **New, separate flake (BUG-006).** In the full run, "the home page shows twelve cuisines and keeps the rest one click away" failed on mobile, and the 4 later tests of that serial file did not run (they pass on their own). Instrumented runs show `pointerdown SUMMARY`, then `pointerup A` 90 to 150 ms later, then `click NAV`. The list moved during load, so the release landed on a cuisine link and the `<details>` stayed closed. No element is replaced, so this is not BUG-005. It is more frequent on the old code (8 of 40) than with the fix (3 of 40). Recorded as BUG-006 in `TODO.md`, not fixed here.

## 5. Verdict

- [x] **Verified:** BUG-005 is fixed; TC-107, TC-144 and TC-178 pass.
- [ ] **Not verified**
