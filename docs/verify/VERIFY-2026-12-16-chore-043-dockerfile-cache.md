# Verify Report: Remove cache mount from API Dockerfile (2026-12-16)

> **Requirements covered:** CHORE-043 (no FR/NFR behaviour change)
> **Commit / branch:** `main`
> **Verified by:** Antigravity

---

## 1. Commands Run

```text
docker build -t restaurant-booking-api-test apps/api
python3 -m unittest discover -s .claude/hooks -p "test_*.py"
python3 .claude/hooks/trace_check.py
```

## 2. Results

| Check | Result | Evidence |
|---|---|---|
| API Docker image build | Pass | `docker build` finished (24/24) in 251.0 s, exit 0 |
| Guard self-tests | Pass | `Ran 22 tests in 0.392s` / `OK` |
| Traceability check | Pass | `[guard:trace_check] OK` |

## 3. Verdict

- [x] **Verified:** `apps/api/Dockerfile` builds cleanly without `--mount=type=cache,target=/root/.m2`, resolving Railway's missing cache `id` validation error.
