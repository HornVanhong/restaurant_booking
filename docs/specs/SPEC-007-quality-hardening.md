# SPEC-007: Quality hardening (Phase 8)

> **Implements:** NFR-007; adds checks for NFR-001, NFR-004, NFR-005; NFR-011; CHORE-011
> **Author / role:** Claude (Sonnet 5.5) / architect
> **Status:** Approved (2026-12-14)
> **Last Updated:** 2026-12-14

---

## 1. Summary

Phase 8 adds no product features. It measures the performance targets, closes security gaps, makes the API description accurate, and runs the existing checks in CI.

What the code has today (checked 2026-12-14):

| Area | Finding |
|---|---|
| Web responses | No `Content-Security-Policy`, `X-Frame-Options`, `X-Content-Type-Options` or `Referrer-Policy`. Pages, including admin pages, can be framed. |
| API responses | `nosniff`, `X-Frame-Options: DENY` and no-store are sent (Spring Security defaults). |
| API description | 75 operations; none has a summary; the only documented responses are 200 and 204. Served by default. |
| Logs | `AdminBootstrap` logs the administrator's email address. |
| Dependencies | `npm audit`: 0 vulnerabilities. Java dependencies are not scanned. |
| CI | None. The repository has no Git remote. |
| Load | Never measured. Docker here has 2 CPUs and 4 GB. |

## 2. Design

### 2.1 Load test (NFR-007)

- **Separate stack.** Compose project `restaurant-booking-perf` (database and API only, other ports, own volumes), so local data is untouched. It is removed after the run.
- **Dataset.** `perf/seed.sql`, repeatable: 200 approved restaurants in several provinces and cuisines, each with weekly hours, 10 tables and a small menu; 30 confirmed reservations per restaurant per day for the next 14 days (84,000).
- **Tool.** k6, run from its pinned container image; script `perf/load.js`.
- **Load.** 50 virtual users, 1 s pause between requests, half searching (name, cuisine, province, party size) and half asking availability (random restaurant, date in 14 days). 1 minute warm-up, then 5 minutes measured.
- **Pass.** p95 < 300 ms for search and, separately, for availability; no failed requests.
- **Report.** `docs/verify/` records the figures (p50, p95, p99, requests per second), the machine and the dataset size. The figures describe this machine only, not production.
- If a target is missed: profile, then fix queries or add indexes (`V6__…`), and record before and after. The targets do not change without the owner.

### 2.2 Authorization suite (NFR-001)

`AuthorizationMatrixIT` reads every mapped `/api/v1` endpoint from Spring and compares it with a table of who may call it (anyone, signed in, customer, owner of the restaurant, administrator). An endpoint missing from the table fails the build. Each entry is called anonymously and as each role, including an owner of another restaurant.

### 2.3 Input and error handling (NFR-005)

The same endpoint list receives malformed input (bad UUID, broken JSON, unknown property, wrong content type, oversized page size). Every answer is a 4xx problem document: no 500, no stack trace or class name.

### 2.4 Browser security headers (NFR-011)

Set in `next.config.ts` for every web response:

- `Content-Security-Policy`: `default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; script-src 'self' 'unsafe-inline'; connect-src 'self'; font-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'`
- `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy: camera=(), microphone=(), geolocation=()`

`script-src 'unsafe-inline'` stays because a per-request nonce would turn off the prerendered pages (`cacheComponents`), see §9.1 #3. HSTS belongs to the TLS edge (Phase 9, D-017).

### 2.5 Other security work

- Remove the email address from the bootstrap log line; a test checks that sign-in, refresh and password-reset flows log no password, token or email.
- API documentation is off unless `APP_API_DOCS_ENABLED=true`; `.env.example` and Compose turn it on for development.
- Scans: `npm audit --audit-level=high`, OSV-Scanner for both lock sources, gitleaks over the history. A written review in `docs/verify/` lists each finding and what was done.

### 2.6 API description (OpenAPI)

- Every operation has a summary and a tag, the real success status (201 where the API sends 201), and its error statuses with the problem schema. Public operations carry no security requirement.
- The generated document is committed as `docs/api/openapi.json`; a test fails when the API and the file differ. `docs/api/API-PLAN.md` points to it.

### 2.7 Coverage

JaCoCo (API) and `@vitest/coverage-v8` (web) produce reports. The verify report lists untested branches in authorization, booking and password code, and tests are added for them. No percentage gate.

### 2.8 CI (CHORE-011)

`.github/workflows/ci.yml`, on pull requests and on pushes to `main`:

| Job | Runs |
|---|---|
| guards | hook tests, `trace_check.py` |
| api | `./mvnw -B verify` |
| web | lint, typecheck, unit tests |
| e2e | Compose stack with throwaway secrets generated in the job, `npm run test:e2e` |
| security | `npm audit`, OSV-Scanner, gitleaks |

Actions are pinned to commit SHAs and the token is read-only. The load test is not run in CI (shared runners are too noisy). CHORE-011 stays open until a run passes on a remote; none exists yet.

## 3. Interfaces

No new endpoints. Response headers (§2.4) and a more complete API description (§2.6).

## 4. Data Changes

None, unless §2.1 needs indexes (`V6__…`, indexes only).

## 5. Edge Cases & Error Handling

| Case | Expected behaviour |
|---|---|
| The CSP blocks something the app needs | The e2e run fails on the console violation; the policy is widened only for that source, and recorded |
| Load test run while the dev stack is running | Separate ports and volumes; the report says whether the dev stack was stopped |
| A scan finds a vulnerability with no fix | Recorded in the review with the reason it is accepted; the owner decides |

## 6. Acceptance Criteria → Test Cases

| Criterion | TC | Type |
|---|---|---|
| NFR-007: the load test uses the stated dataset | TC-182 | integration |
| NFR-007: search p95 < 300 ms with 50 users | TC-183 | load |
| NFR-007: availability p95 < 300 ms with 50 users | TC-184 | load |
| NFR-001: every endpoint has a stated and enforced access rule | TC-185, TC-186 | integration |
| NFR-005: bad input never leaks internals | TC-187 | integration |
| NFR-004: secrets and emails stay out of logs; no known vulnerable or leaked material | TC-188, TC-194 | integration, manual |
| NFR-011: pages send the headers and still work | TC-189, TC-190 | e2e |
| NFR-005: documented errors match the API | TC-191, TC-192 | integration |
| NFR-005: documentation is off by default | TC-193 | integration |

## 7. Security / Performance Notes

- The load test never runs against anything but the local `perf` stack.
- CI secrets are generated per run; nothing is stored in the repository.
- Public search and availability have no rate limit. Limiting belongs to the edge (Phase 9).

## 8. Files Expected to Change

- `perf/**`, `compose.perf.yaml`, `compose.yaml`, `.env.example` (new or changed)
- `.github/workflows/ci.yml` (new)
- `apps/api/pom.xml`, `apps/api/src/main/**` (annotations, OpenAPI config, log line, `application.yaml`), `apps/api/src/test/**`
- `apps/web/next.config.ts`, `apps/web/package.json`, `apps/web/e2e/**`
- `docs/api/**`, `docs/tests/TEST-PLAN.md`, `docs/traceability.md`, `README.md`, `AGENTS.md` (new commands)

## 9. Open Questions

### 9.1 Choices (approved by the owner, 2026-12-14)

1. **NFR-011** (browser security headers) is added to Phase 8.
2. **Load-test shape:** 1 s pause between each user's requests (about 50 requests a second), 84,000 reservations, measured at the API, not through the web server. Booking creation is measured and reported without a target. Alternative: no pause, which tests throughput rather than 50 people.
3. **CSP allows inline scripts.** It still blocks framing, outside script hosts and plugins. Alternative: nonces, which make every page render on each request.
4. **API documentation off by default.**
5. **Coverage is reported, not gated.**
6. **CI is GitHub Actions**, written now and proven later: there is no remote. Alternative: you add a private remote during this phase (I will not push without your approval).
7. **New tools:** k6, OSV-Scanner and gitleaks (container images), JaCoCo, `@vitest/coverage-v8`.
8. **`docs/api/openapi.json` is committed** and checked by a test.

### 9.2 As built (2026-12-14)

- **Headers (§2.4):** set for every web path except `/api/v1/**`, which keeps the API's own headers (`nosniff`, `X-Frame-Options: DENY`, no-store). The development server also allows `'unsafe-eval'`, which hot reloading needs; production builds do not.
- **CSP check (TC-190):** `security-headers.spec.ts` visits the public, booking, owner and admin pages and fails on any violation; it then provokes one to show the check works. The rest of the browser suite does not record violations.
- **Bad input (TC-187):** unexpected query text on a `GET` must not cause a 5xx; it may be ignored with a 200.
- **API description (§2.6):** each operation is annotated with `@ApiDoc` (summary, success statuses, query parameters, extra errors).
- **Scans (§2.5):** OSV-Scanner reads the resolved Java tree (CycloneDX list), not only `pom.xml`. `.gitleaksignore` names two test-only secrets.

### 9.3 Not in Phase 8

BUG-001 (edge proxy), HSTS, deployment, monitoring, retention and privacy (Phase 9); manual screen-reader review (CHORE-014) and Khmer review (CHORE-013), which need a person.
