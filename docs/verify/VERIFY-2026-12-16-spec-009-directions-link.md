# Verify Report: SPEC-009 directions link (2026-12-16)

> **Requirements covered:** FR-033 (with NFR-011 and NFR-006 checks for the new link)
> **Commit / branch:** `main`, the CHORE-039 commit (parent `d4f9ff7`)
> **Verified by:** Claude (Opus 5.5)

---

## 1. Commands Run

```text
cd apps/web && npx vitest run src/lib/maps.test.ts src/lib/i18n     # 16 passed
cd apps/web && npm test                                               # 39 files, 226 passed
docker compose -p restaurant-booking-e2efresh -f compose.yaml -f compose.e2e.yaml up -d --build --wait db api
cd apps/web && npx playwright test e2e/restaurant-detail.spec.ts --repeat-each 3   # 36 passed
cd apps/web && npm run test:e2e                                       # 172 passed, 2 skipped (5.5 min)
cd apps/web && npx playwright test e2e/restaurant-detail.spec.ts -g TC-219         # 2 passed (after the listener check, see §4)
docker compose -p restaurant-booking-e2efresh -f compose.yaml -f compose.e2e.yaml down -v
cd apps/web && npm run lint                                           # exit 0
cd apps/web && npm run typecheck                                      # exit 0
python .claude/hooks/trace_check.py                                   # [guard:trace_check] OK
python -m unittest discover -s .claude/hooks -p "test_*.py"           # Ran 22 tests, OK
```

The full e2e run builds the production web app (`npm run build`, standalone) through the Playwright web server, so the build passed too.

## 2. Results

| TC ID | Requirement | Result | Evidence (log line, screenshot, test name) |
|-------|-------------|--------|---------------------------------------------|
| TC-216 | FR-033 | Pass | `src/lib/maps.test.ts` "TC-216: directions link (FR-033)", 4 cases: 11.5564,104.9282; 0,0; -33.8688,151.2093; 11.556412,104.928201 |
| TC-217 | FR-033 | Pass | `✓ [desktop-chromium] … TC-217: a restaurant with coordinates links to Google Maps directions, in en and km` and the same on mobile-chromium. Accessible names "Directions in Google Maps (opens in a new tab)" and "ផ្លូវទៅកាន់ហាងក្នុង Google Maps (បើកក្នុងផ្ទាំងថ្មី)"; `href` `https://www.google.com/maps/dir/?api=1&destination=11.5564%2C104.9282`; `target="_blank"`; `rel="noopener noreferrer"` |
| TC-218 | FR-033 | Pass | `✓ … TC-218: a restaurant without coordinates has no Google Maps link`, both projects |
| TC-219 | FR-033, NFR-011 | Pass | `✓ … TC-219: the directions link loads nothing from another origin and leaves the CSP unchanged`, both projects; the policy (nonces masked) equals that of a page without the link and contains no Google source |
| TC-220 | FR-033, NFR-006 | Pass | `✓ … TC-116: public pages have no detectable WCAG violations (en)` and `(km)`, both projects: the scanned restaurant is now seeded with coordinates, so axe and the 320 px reflow check cover the link |

Visual check on the local demo stack (the demo owner's "Lotus Courtyard" was given coordinates 11.5696, 104.9312 through the owner API): the link sits under the address in both languages; link box 220×36 px (en) and 236×40 px (km); page width equals the viewport at 390 and 1280 px. Screenshots: `/private/tmp/claude-501/s/920850014900/scratchpad/ui/dir/` (not kept in the repository).

## 3. Traceability Check

```text
[guard:trace_check] OK
```

## 4. Issues Found

- None in the product.
- Test fix during the work: TC-219 first waited for `networkidle`, which this page never reaches (30 s timeout on both projects); it now waits for the `load` event. After the full run, a check that the request listener saw the page's own requests was added to TC-219; that version was run on its own (2 passed), not in the full run.

## 5. Verdict

- [x] **Verified:** TC-216 to TC-220 pass; the matrix row for FR-033 is `Verified`. The FRD status is for the owner to set.
- [ ] **Not verified**
