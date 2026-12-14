# Verify Report: BUG-003 refresh grace period (2026-12-14)

> **Requirements covered:** FR-025 (amended 2026-12-14)
> **Commit / branch:** `main`, the commit that adds this report (BUG-003)
> **Verified by:** Claude (Sonnet 5.5). Claude also wrote the fix, so this is not an independent review.

---

## 1. Commands Run

```text
cd apps/api && ./mvnw -B verify        (run twice, both passed)
  → Tests run: 93, Failures: 0, Errors: 0, Skipped: 0 (unit)
  → Tests run: 100, Failures: 0, Errors: 0, Skipped: 0 (integration); BUILD SUCCESS
docker compose -f compose.yaml -f compose.e2e.yaml up -d --build --wait db api web
cd apps/web && npx playwright test auth
  → 10 passed (TC-033, TC-034, TC-035, TC-119, TC-149; desktop and mobile Chromium)
cd apps/web && npm run lint && npm run typecheck && npm test
  → Test Files 17 passed (17), Tests 81 passed (81)
python3 .claude/hooks/trace_check.py                           → [guard:trace_check] OK
python3 -m unittest discover -s .claude/hooks -p "test_*.py"   → Ran 22 tests, OK
```

Reproduction with a real browser: a local proxy in front of the web container holds the refresh response for 1.5 s, and the page is reloaded 0.7 s in.

| Run | Before the fix | After the fix |
|---|---|---|
| No second reload (control) | signed in, `refresh -> 200` | signed in, `refresh -> 200` |
| Reload during refresh (twice) | signed out to `/en/login`, `refresh -> 200, refresh -> 401` | signed in, `refresh -> 200, refresh -> 200` |

## 2. Results

| TC ID | Requirement | Result | Evidence |
|-------|-------------|--------|----------|
| TC-015 | FR-025 | Pass | `RefreshTokenIT.reusingRotatedTokenAfterTheGracePeriodRevokesWholeSession` |
| TC-016 | FR-025 | Pass | `ConcurrentRefreshIT`: 8 parallel requests all 200, one usable token |
| TC-147 | FR-025 | Pass | `RefreshTokenIT.justRotatedTokenIsAcceptedAgainWhileItsReplacementIsUnused` |
| TC-148 | FR-025 | Pass | `RefreshTokenIT`: replacement used, retired replacement, logged-out session |
| TC-149 | FR-025 | Pass | `e2e/auth.spec.ts` |

The other FR-025 cases (TC-014, TC-017, TC-018, TC-020, TC-030, TC-031, TC-034, TC-119) passed in the same runs.

The 10 s boundary is tested by moving `used_at` back in the database (9 s accepted, 11 s refused), not by waiting.

## 3. Traceability Check

```text
[guard:trace_check] OK
```

## 4. Issues Found

- The first version retired the newest token before refusing a plain reuse, so that token reported "reused" instead of "invalid". `TC-148` caught it; fixed.
- Changed behaviour of an earlier test: TC-016 used to expect exactly one of 8 parallel refreshes to succeed. With the grace period all succeed and each retires the one before.
- Not tested: a logout arriving at the same instant as a grace-period refresh. The same window exists for an ordinary refresh.

## 5. Verdict

- [x] **Verified:** all linked TCs pass; FR-025 stays `Verified` with its amended text.
- [ ] **Not verified**
