# Verify Report: BUG-004 language links before hydration (2026-12-14)

> **Requirements covered:** NFR-009
> **Commit / branch:** main, the commit that adds this file
> **Verified by:** Claude (Sonnet 5.5)

---

## 1. Commands Run

```text
cd apps/web && npx vitest run src/proxy.test.ts            (before the fix: 5 failed, 1 passed)
cd apps/web && npm run lint && npm run typecheck           (no errors)
cd apps/web && npm test                                    (Test Files 27 passed, Tests 118 passed)
docker compose -f compose.yaml -f compose.e2e.yaml up -d --build --wait db api web
cd apps/web && npm run test:e2e                            (94 passed (3.2m))
python3 .claude/hooks/trace_check.py
python3 -m unittest discover -s .claude/hooks -p "test_*.py"   (Ran 22 tests, OK)
```

API tests were not run: no API file changed.

## 2. Results

| TC ID | Requirement | Result | Evidence |
|-------|-------------|--------|----------|
| TC-181 | NFR-009 | Pass | `src/proxy.test.ts`; `e2e/localization.spec.ts` on desktop and mobile Chromium |
| TC-144 | NFR-009 | Pass | Now clicks the language link without waiting for hydration |
| TC-107 | NFR-009 | Pass | Interactive links still carry the path and query |

## 3. Traceability Check

```text
[guard:trace_check] OK
```

## 4. Issues Found

None. Known limit, accepted by the owner: without JavaScript the current page's own query parameters are not kept.

## 5. Verdict

- [x] **Verified:** all linked TCs pass; NFR-009 stays `Verified`
