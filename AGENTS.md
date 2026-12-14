# AGENTS.md

Instructions for every AI coding agent and human working in this repository. This file is the single source of truth.

## Project overview

**Project:** Restaurant Booking Platform.

A multi-restaurant reservation platform. Customers discover participating restaurants and request table reservations. Restaurant owners manage their own restaurant profile, tables, opening hours, and reservations. Platform administrators manage access and platform-wide operations. The initial release does not process online payments.

### Planned architecture

- `apps/web`: Next.js + React + TypeScript customer experience and role-based dashboards.
- `apps/api`: Java 21 + Spring Boot REST API.
- PostgreSQL: persistent relational data; Flyway owns schema migrations.
- Docker Compose: local development dependencies.
- Frontend tests: Vitest and Playwright. Backend tests: JUnit 5 and Testcontainers.

Versions in use: Spring Boot 4.2 and Next.js 16.5 (owner decision D-016, replacing Boot 3 / Next 15, which are out of or near the end of support). Phases 1 (foundation), 2 (authentication, SPEC-001), 3 (restaurant management and discovery, SPEC-002), 4 (tables, availability and reservations, SPEC-003), 5 (customer frontend in `en` and `km`, SPEC-004) 6 (owner dashboard and booking analytics, SPEC-005), 7 (admin dashboard, SPEC-006), 8 (quality hardening, SPEC-007) and 9 (deployment preparation, SPEC-008; nothing is deployed) are implemented. See `docs/architecture/ARCHITECTURE.md` and `docs/PHASE-0-AUDIT.md`.

## Development commands

Run from the repository root; all were verified on 2026-12-14 (see `docs/verify/VERIFY-2026-12-14-chore-004-foundation.md` and `VERIFY-2026-12-14-spec-007-quality-hardening.md`).

- Local stack: `cp .env.example .env` (set `DB_PASSWORD`), then `docker compose up -d --build`, or `docker compose up -d db` to run only PostgreSQL.
- API tests (unit + Testcontainers integration; Docker required): `cd apps/api && ./mvnw verify`
- Web checks: `cd apps/web && npm run lint && npm run typecheck && npm test` (coverage: `npm run test:coverage`)
- API description: `docs/api/openapi.json` is checked by `OpenApiIT`; after changing an endpoint run `cd apps/api && ./mvnw verify -Dopenapi.update=true -Dit.test=OpenApiIT -Dtest=NoSuchTest -Dsurefire.failIfNoSpecifiedTests=false`. Every new endpoint needs `@ApiDoc` and a row in `AuthorizationMatrixIT`.
- Load test (NFR-007, throwaway stack): `./perf/run.sh`
- Dependency and secret scans: `./.github/scripts/security-scan.sh`
- Production stack tests (need ports 80 and 443): `./ops/test/edge_test.sh` and `./ops/test/backup_test.sh`. Operations: `docs/ops/RUNBOOK.md`; never deploy without the owner's approval.
- Web end-to-end: `docker compose -f compose.yaml -f compose.e2e.yaml up -d --build db api`, then `cd apps/web && npm run test:e2e` (first run: `npx playwright install chromium`; needs the bootstrap admin in `.env`). The override raises the auth rate limits; `docker compose up -d db api` restores them.

Skeleton guard tests: `python -m unittest discover -s .claude/hooks -p "test_*.py"`
Traceability check: `python .claude/hooks/trace_check.py`

## Session protocol

1. Read `TODO.md` and relevant `LESSONS_LEARNED.md` entries.
2. Claim a ready task before editing implementation files.
3. Read linked requirements and approved SPEC/TC artifacts before coding.
4. Do not implement Draft or Review requirements as if they were approved.
5. At handoff, run relevant tests and trace checks, update TODO/DONE, and record evidence.

## Requirement workflow

`BRD (BR) → PRD → FRD (FR/NFR) → SPEC → TC → code → VERIFY`. Human project owner approval is required before implementation design is treated as binding. Never silently change an Approved requirement; create a change request and stop for approval.

## Project-specific rules

- Tenant isolation: a restaurant owner may access only restaurants explicitly assigned to that owner. Enforce this in backend authorization and data access, not only in the UI.
- Reservation correctness: availability checks and reservation creation must be concurrency-safe. A successful booking must not overbook a table or time slot.
- Time handling: store instants consistently (UTC) and retain the restaurant's IANA time zone for business-hour and display calculations. Do not assume all restaurants use the server's time zone.
- Authorization: derive identity and roles from the authenticated server-side principal; never trust role, owner, restaurant, price, or reservation status values supplied by the browser without authorization and validation.
- Secrets: never commit credentials, tokens, or real customer data.
- Database changes: use reviewed Flyway migrations; do not edit an already-applied migration.
- API errors: use a consistent documented error format and avoid leaking stack traces or sensitive data.
- No payment collection in the initial release. Do not add payment fields or flows without an approved change request.
- No invented verification: report only commands actually run and results actually observed.

## Definition of done

- Linked acceptance criteria are covered by tests.
- Relevant unit, integration, and end-to-end tests pass.
- `python .claude/hooks/trace_check.py` passes.
- A verification report records commands and evidence.
- Requirement status and TODO/DONE are updated.

See `docs/WORKFLOW.md`, `docs/requirements/REQUIREMENT_RULES.md`, and `docs/agents/ROLES.md`.
