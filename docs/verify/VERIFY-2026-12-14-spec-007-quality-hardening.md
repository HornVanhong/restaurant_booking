# Verify Report: Phase 8 quality hardening, SPEC-007 (2026-12-14)

> **Requirements covered:** NFR-007, NFR-011; added checks for NFR-001, NFR-004, NFR-005; CHORE-011 (written, not yet run on a remote)
> **Commit / branch:** the Phase 8 commit on `main`, on top of `16e09df`
> **Verified by:** Claude (Sonnet 5.5)

---

## 1. Commands Run

```text
cd apps/api && ./mvnw -B verify
cd apps/web && npm run lint && npm run typecheck && npm run test:coverage
docker compose -f compose.yaml -f compose.e2e.yaml up -d --build --wait db api
cd apps/web && npm run test:e2e
./perf/run.sh
./.github/scripts/security-scan.sh
docker run --rm -v "$PWD:/repo:ro" -w /repo rhysd/actionlint:latest -color=false
python3 -m unittest discover -s .claude/hooks -p "test_*.py"
python3 -m unittest discover -s .codex/hooks -p "test_*.py"
python3 .claude/hooks/trace_check.py
```

| Check | Result |
|---|---|
| API unit / integration | 95 and 134 tests, 0 failures, BUILD SUCCESS |
| Web lint, typecheck | exit 0 |
| Web unit | 32 files, 140 tests passed |
| Browser suite (desktop and mobile Chromium) | 122 passed |
| Guard tests (`.claude`, `.codex`) | 22 OK each |
| actionlint on `ci.yml` | exit 0 |

The browser suite and the load test ran before two unused repository methods were deleted; the API checks ran again after.

## 2. Results

| TC ID | Requirement | Result | Evidence |
|---|---|---|---|
| TC-182 | NFR-007 | Pass | `perf/check.sql`: `restaurants, with hours, tables, with menu, future reservations = 200 200 2000 200 84000` |
| TC-183 | NFR-007 | Pass | search p95 22.64 ms, 0 of 7429 requests failed |
| TC-184 | NFR-007 | Pass | availability p95 24.78 ms, 0 of 7425 requests failed |
| TC-185 | NFR-001 | Pass | `AuthorizationMatrixIT`: the 75 mapped endpoints and the access table match |
| TC-186 | NFR-001 | Pass | `AuthorizationMatrixIT`: refused calls leave the database unchanged |
| TC-187 | NFR-005 | Pass | `MalformedInputIT` |
| TC-188 | NFR-004, NFR-005 | Pass | `LogRedactionIT`; it failed first on the administrator's email in the bootstrap log, which is fixed |
| TC-189 | NFR-011 | Pass | `security-headers.spec.ts`, desktop and mobile |
| TC-190 | NFR-011 | Pass | `security-headers.spec.ts`: no violation on the pages it visits; a provoked `img-src` violation is reported |
| TC-191 | NFR-005 | Pass | `OpenApiIT` |
| TC-192 | NFR-005 | Pass | `OpenApiIT` against `docs/api/openapi.json` |
| TC-193 | NFR-005 | Pass | `ApiDocsDisabledIT` |
| TC-194 | NFR-004 | Pass | no dependency finding; two test-only strings, see the security review |

TC-190 records violations only on the pages that spec visits. The rest of the browser suite passed with the policy on, but does not record violations.

### Load test

Machine: Intel i7-8559U, 8 threads, 16 GB. Docker 29.2.0 with 2 CPUs and 4 GB. The development containers were stopped. k6 `grafana/k6:2.4.0` in the same Docker VM as the API and database. 50 users, 1 s pause, 1 minute warm-up, 5 minutes measured; booking runs for 1 minute afterwards with 10 users.

| Requests | Count | Per second | p50 | p95 | p99 | Failed | Target |
|---|---|---|---|---|---|---|---|
| Search | 7429 | about 25 | 6.69 ms | 22.64 ms | 49.82 ms | 0 | p95 < 300 ms |
| Availability | 7425 | about 25 | 6.83 ms | 24.78 ms | 53.07 ms | 0 | p95 < 300 ms |
| Booking | 590 | about 10 | 12.44 ms | 50.52 ms | 149.48 ms | 0 | none |

Per second is the count over the measured time; k6 prints a lower figure because it divides by the whole run. No index or query was changed. The numbers describe this machine, not a production server, and leave out the web server and the network.

### Security review

| Finding | Action |
|---|---|
| Web pages had no security headers; any page could be framed | Fixed: headers in `next.config.ts` (NFR-011) |
| `AdminBootstrap` logged the administrator's email | Fixed: logs the user ID |
| API description served by default | Fixed: off unless `APP_API_DOCS_ENABLED=true` |
| `npm audit` | 0 vulnerabilities |
| OSV-Scanner 2.7.1: 540 npm and 116 Java packages | No issues found |
| gitleaks 8.30.1, 21 commits: 2 `generic-api-key` hits | Both are labelled throwaway JWT secrets for tests (`AccessTokenServiceTest`, `application-test.yaml`). Listed by fingerprint in `.gitleaksignore`; then `no leaks found`. Confirmed acceptable by the owner (2026-12-14) |
| CSP allows inline scripts | Accepted (SPEC-007 §9.1 #3) |
| Client IP behind the proxy can be spoofed (BUG-001) | Open, Phase 9 edge proxy |
| No HSTS; no rate limit on public search and availability | Open, Phase 9 edge proxy (D-017) |

### Coverage

Reported, not gated.

| | Lines | Branches |
|---|---|---|
| API (JaCoCo, unit and integration) | 96.7% | 87.5% |
| Web (Vitest unit tests only) | 53.98% | 51.18% |

Added for untested paths: `UntestedPathsIT` (special opening hours, booking and table input limits, an administrator whose role is removed, empty refresh cookie) and `AdminBootstrapTest`. Deleted two methods nothing called.

Still not reached by any test in authorization, booking and password code:

- `ReservationService`: handling of an idempotency-key race, a reference collision, an unexpected database error, and an interrupted retry. These need a forced database race.
- `TableService`: a reservation or a duplicate label added between the check and the write, and two validation branches that earlier request validation reaches first.
- `AuthenticationService`, `AdminUserService`: two registrations of one email at the same instant; the self-registration refusal for an administrator role.
- `TokenHasher`: the branch for a Java runtime without SHA-256.
- `FixedWindowRateLimiter`, `AuthRateLimits`: eviction and one limit's refusal branch.

In the web app, `src/lib/auth` is at 96% of statements. Booking and reservation pages have little or no unit coverage and are exercised by the browser suite, which coverage does not measure. `src/lib/api/server.ts` is left out of the report: the coverage tool fails to parse it.

## 3. Traceability Check

```text
[guard:trace_check] OK
```

## 4. Issues Found

No new bug. CHORE-011 stays open: the repository has no remote, so `.github/workflows/ci.yml` has never run. Its action versions are pinned to commits read from GitHub; its steps were not executed, apart from the scan script run by hand.

## 5. Verdict

- [x] **Verified:** TC-182 to TC-194 pass; traceability rows NFR-007 and NFR-011 set to `Verified`
- [ ] **Not verified:** CI (CHORE-011)

The owner approved `Verified` for NFR-007 and NFR-011 in the FRD (2026-12-14).
