# Restaurant Booking Platform

A multi-restaurant reservation platform for Cambodia: customers find restaurants and book tables, restaurant owners manage their venues and bookings, and administrators run the platform. No online payments in the initial release.

**Status:** project foundation (Phase 1) only. The API serves health checks and database migrations; the web app serves a placeholder page and health checks. No booking features exist yet. Roadmap: `docs/PHASE-0-AUDIT.md` §6; tasks: `TODO.md`.

## Requirements

- Java 21
- Node.js 24 and npm
- Docker with Docker Compose v2 (PostgreSQL 18 runs in a container; integration tests use Testcontainers)

## Install

```bash
git config core.hooksPath .githooks       # enable repository guards (once per clone)
cp .env.example .env                      # then set DB_PASSWORD in .env
(cd apps/web && npm ci)
```

## Usage

Full stack in containers (web on :3000, API on :8080, PostgreSQL on `DB_PORT`):

```bash
docker compose up -d --build
curl http://127.0.0.1:3000/healthz/ready
```

```text
{"status":"UP","api":"UP"}
```

Or run only the database in Docker and the apps natively:

```bash
docker compose up -d db
(set -a; . ./.env; set +a; cd apps/api && ./mvnw spring-boot:run)    # API on :8080
(cd apps/web && npm run dev)                                          # web on :3000
```

| Endpoint | Meaning |
|---|---|
| `GET :8080/actuator/health/liveness` | API process is running |
| `GET :8080/actuator/health/readiness` | API and database are ready |
| `GET :3000/healthz` | Web server is running |
| `GET :3000/healthz/ready` | Web server can reach a ready API; `503` otherwise |
| `:3000/api/v1/**` | Forwarded by Next.js to the API (same-origin API) |

## Configuration

Set in `.env` (see `.env.example`). Compose and the natively run API both read these variables.

| Variable | Default | Meaning |
|---|---|---|
| `DB_PASSWORD` | none (required) | PostgreSQL password |
| `DB_NAME` | `restaurant_booking` | Database name |
| `DB_USERNAME` | `restaurant_booking` | Database user |
| `DB_HOST` | `localhost` | Database host for the API (Compose sets `db`) |
| `DB_PORT` | `5432` | Database port published on the host |
| `API_PORT` | `8080` | API HTTP port |
| `WEB_PORT` | `3000` | Web port published by Compose |
| `API_ORIGIN` | `http://localhost:8080` | API origin the web server forwards `/api/v1/**` to; read at `next build` |

## Development

```bash
python3 -m unittest discover -s .claude/hooks -p "test_*.py"   # guard self-tests
python3 .claude/hooks/trace_check.py                          # requirement traceability
(cd apps/api && ./mvnw verify)                                # API unit + integration tests (needs Docker)
(cd apps/web && npm run lint && npm run typecheck && npm test) # web lint, types, unit tests
(cd apps/web && npx playwright install chromium && npm run test:e2e)  # web end-to-end tests
```

How we work (requirements → spec → test → verify): see `AGENTS.md` and `docs/WORKFLOW.md`.

## Project layout

- `apps/api/`: Spring Boot 4.2 REST API (Java 21, Maven wrapper); Flyway migrations in `src/main/resources/db/migration/`
- `apps/web/`: Next.js 16.5 web app (React 19, TypeScript, Tailwind CSS 4)
- `compose.yaml`: local PostgreSQL, API, and web containers
- `docs/`: requirements, Phase 0 audit and decisions, architecture, test plan, traceability

## License

MIT, see `LICENSE`.
