# Verify Report: SPEC-005 owner dashboard and booking analytics (2026-12-14)

> **Requirements covered:** FR-023; owner interface of FR-006, FR-007, FR-008, FR-009, FR-014, FR-018, FR-020, FR-021; NFR-001, NFR-005, NFR-009, NFR-010
> **Commit / branch:** main, the CHORE-015 commit that adds this file
> **Verified by:** Claude (Sonnet 5.5)

---

## 1. Commands Run

```text
cd apps/api && ./mvnw -B verify
  Tests run: 93, Failures: 0, Errors: 0, Skipped: 0      (unit)
  Tests run: 105, Failures: 0, Errors: 0, Skipped: 0     (integration)
  BUILD SUCCESS

cd apps/web && npm run lint && npm run typecheck && npm test
  eslint, tsc --noEmit: no findings
  Test Files  26 passed (26)
  Tests  112 passed (112)

docker compose -f compose.yaml -f compose.e2e.yaml up -d --build --wait db api
cd apps/web && npm run test:e2e
  92 passed (3.2m)                                       (desktop-chromium and mobile-chromium)

docker compose up -d --build --wait db api web           (normal rate limits restored)
  db, api, web Healthy
  api environment: 0 RATELIMIT variables
  GET /healthz/ready -> 200 {"status":"UP","api":"UP"}
  GET /api/v1/owner/restaurants/{id}/analytics, no token -> 401 UNAUTHENTICATED

python3 -m unittest discover -s .claude/hooks -p "test_*.py"   Ran 22 tests, OK
python3 -m unittest discover -s .codex/hooks -p "test_*.py"    Ran 22 tests, OK
```

Screenshots of the overview, figures (per day and per month), menu, opening hours and the Khmer figures page at 320 px were looked at. They were taken with a temporary spec that was removed afterwards.

## 2. Results

| TC ID | Requirement | Result | Evidence |
|-------|-------------|--------|----------|
| TC-123 – TC-126 | FR-023, FR-006, NFR-001, NFR-005 | Pass | `OwnerAnalyticsIT` (5 tests) |
| TC-127 | FR-008 | Pass | `HoursEditor.test.tsx` |
| TC-128 | FR-009 | Pass | `TablesEditor.test.tsx` |
| TC-129 | FR-008 | Pass | `BookingRulesForm.test.tsx` |
| TC-130 | FR-018, NFR-010 | Pass | `MenuEditor.test.tsx` |
| TC-131 | FR-021 | Pass | `PhotoManager.test.tsx`, `owner.test.ts` (multipart) |
| TC-132 | FR-014 | Pass | `ReservationRow.test.tsx` |
| TC-133 | FR-023 | Pass | `Analytics.test.tsx` |
| TC-134 | FR-007, NFR-005 | Pass | `ProfileEditor.test.tsx` |
| TC-135, TC-136 | FR-007, FR-020 | Pass | `owner-listing.spec.ts` |
| TC-137 | FR-008 | Pass | `owner-hours.spec.ts` |
| TC-138 | FR-021 | Pass | `owner-photos.spec.ts` |
| TC-139 | FR-018 | Pass | `owner-menu.spec.ts` |
| TC-140 | FR-009, FR-008 | Pass | `owner-tables.spec.ts` |
| TC-141, TC-142 | FR-014, FR-023 | Pass | `owner-reservations.spec.ts` |
| TC-143 | FR-006, NFR-001 | Pass | `owner-access.spec.ts` |
| TC-144 | NFR-009 | Pass | `owner-localization.spec.ts` |
| TC-145, TC-146 | FR-007 – FR-009, FR-014, FR-018, FR-021, FR-023 | Pass | `owner-accessibility.spec.ts` |

The earlier TCs in these suites still pass, including TC-035.

## 3. Traceability Check

```text
python3 .claude/hooks/trace_check.py
[guard:trace_check] OK
```

## 4. Issues Found

- **BUG-004** (new, in `TODO.md`, not fixed): until a page is interactive, the language links point at the home page. The served HTML of `/km/owner`, `/km/owner/restaurants/{id}/hours`, `/km/account/reservations` and `/km/account/reservations/{id}` all carried `href="/en"`, so it predates this phase. TC-144 now waits for the link to have its final target.
- Fixed during the run: a test locator for the customer's status (TC-141); a list page left empty with no way back after its last reservation changed status; a photo description field that did not follow a reload.

### Not covered

- **Complete and no-show are not clicked end to end:** the public API cannot create a reservation that has already started. TC-132 covers the screen with a mocked API; SPEC-003 integration tests cover the transitions.
- **Browsers:** Chromium only (desktop and Pixel 7 emulation).
- **Khmer text** added here is a draft until the native-speaker review (CHORE-013).
- **Screen reader:** no manual review of owner screens (SPEC-005 §9.1 #8).

## 5. Verdict

- [x] **Verified:** TC-123 – TC-146 pass; FR-023 set to `Verified` in traceability. The FRD status is the owner's to set.
- [ ] **Not verified:** reasons above
