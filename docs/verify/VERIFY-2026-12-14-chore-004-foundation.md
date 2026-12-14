# Verify Report: Phase 1 project foundation (2026-12-14)

> **Requirements covered:** CHORE-004 (no FR/NFR implemented; no TC rows apply)
> **Commit / branch:** `main`, working tree on top of `5904ccc`; committed as the CHORE-004 foundation commit
> **Verified by:** Claude (Opus 5.5), tester role

---

## 1. Commands Run

```text
python3 -m unittest discover -s .claude/hooks -p "test_*.py"
python3 .claude/hooks/trace_check.py
cd apps/api && ./mvnw -B verify
cd apps/web && npm run lint && npm run typecheck && npm test && npm run test:e2e
docker compose up -d --build
curl http://127.0.0.1:8080/actuator/health/readiness
curl http://127.0.0.1:8080/actuator/env
curl http://127.0.0.1:3000/healthz
curl http://127.0.0.1:3000/healthz/ready
curl http://127.0.0.1:3000/api/v1/does-not-exist
docker compose stop api && curl http://127.0.0.1:3000/healthz/ready && docker compose start api
```

Local `.env` used `DB_PORT=55432` because host port 5432 was already in use by another process on this machine.

## 2. Results

| Check | Result | Evidence |
|---|---|---|
| Guard self-tests | Pass | `Ran 19 tests in 0.313s` / `OK` |
| API integration tests (Testcontainers, `postgres:18-alpine`) | Pass | `HealthEndpointIT` 5/5, `FlywayMigrationIT` 3/3; `Tests run: 8, Failures: 0, Errors: 0` / `BUILD SUCCESS` |
| API unit tests | None yet | Surefire `Tests run: 0` |
| Web lint (ESLint) | Pass | exit 0, no findings |
| Web typecheck (`tsc --noEmit`) | Pass | exit 0 |
| Web unit tests (Vitest) | Pass | `Test Files 3 passed (3)`, `Tests 11 passed (11)` |
| Web e2e (Playwright, desktop + mobile Chromium, standalone build) | Pass | `4 passed (8.7s)` |
| Compose stack health | Pass | `api=healthy db=healthy web=healthy` |
| API readiness | Pass | `{"status":"UP"} [HTTP 200]` |
| Sensitive actuator endpoint hidden | Pass | `/actuator/env` → `[HTTP 404]` |
| Web liveness / readiness | Pass | `{"status":"UP"} [HTTP 200]`; `{"status":"UP","api":"UP"} [HTTP 200]` |
| Same-origin API proxy | Pass | `:3000/api/v1/does-not-exist` → Spring error body `"path":"/api/v1/does-not-exist"` `[HTTP 404]` |
| Web readiness with API stopped | Pass | `{"status":"DOWN","api":"UNREACHABLE"} [HTTP 503]` |
| Earlier in session: containers run as non-root | Pass | `whoami` → `app` in `api` and `web` |
| Earlier in session: API without `DB_PASSWORD` | Exits | `exit=1`, log `password authentication failed for user` |

## 3. Traceability Check

```text
[guard:trace_check] OK
```

## 4. Issues Found

None blocking. Noted for later phases:
- Spring's default error body (`timestamp`, `status`, `error`, `path`) is not yet the RFC 9457 format chosen in D-010; this is Phase 2 work.
- No CI workflow exists yet; the commands above were run locally only.

## 5. Verdict

- [x] **Verified:** Phase 1 foundation checks all pass. No requirement status changes (CHORE only).
- [ ] **Not verified**
