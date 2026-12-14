# Restaurant Booking Platform

A multi-restaurant reservation platform for Cambodia: customers find restaurants and book tables, restaurant owners manage their venues and bookings, and administrators run the platform. No online payments in the initial release.

**Status:** Phases 1–6 implemented. In English or Khmer, anyone can search and view approved restaurants; customers book a table, see their reservations and cancel them; owners list a restaurant, manage its hours, photos, menu, tables, booking rules and reservations, and see booking figures. Administrators approve restaurants through the API; their screens come in Phase 7. Roadmap: `docs/PHASE-0-AUDIT.md` §6; tasks: `TODO.md`.

## Requirements

- Java 21
- Node.js 24 and npm
- Docker with Docker Compose v2 (PostgreSQL 18 runs in a container; integration tests use Testcontainers)

## Install

```bash
git config core.hooksPath .githooks       # enable repository guards (once per clone)
cp .env.example .env                      # then set DB_PASSWORD and APP_JWT_SECRET in .env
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
| `POST /api/v1/auth/register`, `/login`, `/refresh`, `/logout` | Accounts and sessions (SPEC-001) |
| `GET`/`PATCH /api/v1/me` | Signed-in user's profile |
| `GET /api/v1/restaurants`, `/restaurants/{slug}`, `/restaurants/{slug}/menu`, `/cuisines`, `/media/{key}` | Public search (incl. `partySize`), detail, menu, cuisines, images (SPEC-002, SPEC-003) |
| `GET /api/v1/restaurants/{slug}/availability?date=&partySize=` | Public: bookable times for a local date (SPEC-003) |
| `POST /api/v1/restaurants/{slug}/reservations`, `/api/v1/me/reservations/**` | Customer: book (optional `Idempotency-Key`), list, view, cancel (`CUSTOMER`) |
| `/api/v1/owner/restaurants/**` | Owner: restaurants, submission, hours, images, menu, booking settings, tables, reservations, booking figures (`RESTAURANT_OWNER`, own restaurants only) |
| `/api/v1/admin/restaurants/**`, `/admin/cuisines`, `/admin/audit-events` | Admin: review, cuisines, audit log (`ADMIN`) |
| `/api/v1/admin/users/**`, `/admin/reservations/**`, `/admin/statistics` | Admin: accounts, reservations, platform counts (`ADMIN`) |
| `/api/v1/auth/password-reset` | Public: set a password with a one-time link |
| `GET :8080/api/v1/docs`, `:8080/api/v1/docs/ui` | OpenAPI document and Swagger UI |

Web pages live under `/en` or `/km`; a link without a language redirects to one (cookie `rb_locale`, then `Accept-Language`, then English): `/`, `/restaurants`, `/restaurants/{slug}`, `/register`, `/login`, `/account`, `/account/reservations`, `/account/profile`, `/owner` (restaurant owners; `/owner/restaurants/new` and `/owner/restaurants/{id}` with `reservations`, `analytics`, `profile`, `hours`, `photos`, `menu`, `tables`, `booking`), `/admin` (administrators; with `restaurants`, `users`, `reservations`, `audit`, `cuisines`), `/reset-password` (one-time link from an administrator). Open the app at `http://localhost:3000`. The refresh cookie is `Secure`; browsers accept it over plain HTTP on `localhost`, which the e2e tests exercise.

## Configuration

Set in `.env` (see `.env.example`). Compose and the natively run API both read these variables.

| Variable | Default | Meaning |
|---|---|---|
| `DB_PASSWORD` | none (required) | PostgreSQL password |
| `APP_JWT_SECRET` | none (required) | Base64 HMAC key for access tokens, at least 32 bytes (`openssl rand -base64 48`) |
| `APP_JWT_ISSUER` | `restaurant-booking-api` | Access-token issuer |
| `APP_BOOTSTRAP_ADMIN_EMAIL`, `APP_BOOTSTRAP_ADMIN_PASSWORD` | empty | If both set, creates this administrator at API start when the email is not yet registered |
| `APP_AUTH_COOKIE_SECURE` | `true` | `Secure` flag on the refresh cookie |
| `APP_API_DOCS_ENABLED` | `false` | Serve OpenAPI docs. `.env.example` and Compose set `true` for development; keep it `false` in production |
| `APP_MEDIA_DIR` | `./var/media` | Where uploaded images are stored (Compose: the `media-data` volume) |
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
docker compose -f compose.yaml -f compose.e2e.yaml up -d --build db api  # e2e stack: raised auth rate limits
(cd apps/web && npx playwright install chromium && npm run test:e2e)  # web end-to-end tests
docker compose up -d db api                                   # back to the normal limits
(cd apps/web && npm run test:coverage)                        # web coverage; API coverage: apps/api/target/site/jacoco
./perf/run.sh                                                 # load test on a throwaway stack (about 10 minutes)
./.github/scripts/security-scan.sh                            # dependency and secret scans (needs Docker)
./ops/test/edge_test.sh && ./ops/test/backup_test.sh          # production stack on localhost (ports 80, 443)
```

After changing an endpoint, regenerate the committed API description, `docs/api/openapi.json`:

```bash
(cd apps/api && ./mvnw verify -Dopenapi.update=true -Dit.test=OpenApiIT -Dtest=NoSuchTest -Dsurefire.failIfNoSpecifiedTests=false)
```

How we work (requirements → spec → test → verify): see `AGENTS.md` and `docs/WORKFLOW.md`.

The end-to-end tests create their own data and approve it with the bootstrap admin, so set `APP_BOOTSTRAP_ADMIN_EMAIL` and `APP_BOOTSTRAP_ADMIN_PASSWORD` in `.env` first.

## Production

`compose.prod.yaml` runs Caddy, web, API, PostgreSQL and nightly backups on one server, configured by `.env.prod` (see `.env.prod.example`). Read [`docs/ops/RUNBOOK.md`](docs/ops/RUNBOOK.md) first. Nothing is deployed, and deploying needs the owner's approval.

## Project layout

- `apps/api/`: Spring Boot 4.2 REST API (Java 21, Maven wrapper); Flyway migrations in `src/main/resources/db/migration/`
- `apps/web/`: Next.js 16.5 web app (React 19, TypeScript, Tailwind CSS 4)
- `compose.yaml`: local PostgreSQL, API, and web containers
- `docs/`: requirements, Phase 0 audit and decisions, architecture, test plan, traceability

## License

MIT, see `LICENSE`.
