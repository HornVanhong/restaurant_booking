# Lessons Learned - Restaurant Booking Platform

> Add verified engineering lessons here. Do not add assumptions as lessons.


## 2026-12-14 - Guards
- `dangerous_cmd` blocks any redirect to `/dev/null` (pattern `>\s*(nul|/dev/null)`). Drop the redirect or write to a file in a temp directory instead.
- Git hooks in `.githooks/` must be executable (`chmod +x`), or git skips them with only a hint. Run `git config core.hooksPath .githooks` after each clone.
- `requirement_gate.code_globs` matches repo-relative paths with `fnmatch`; application code lives under `apps/`, so `apps/*` must stay in the list.

## 2026-12-14 - Foundation
- Spring Initializr only generates Spring Boot 4.x; Boot 3.5 open-source support ended 2026-06-30. Initializr writes the parent version as `4.2.0.RELEASE`, but Maven Central publishes `4.2.0`, so fix the POM after generating.
- The PostgreSQL JDBC driver sets the session `TimeZone` from the JVM default zone. `hibernate.jdbc.time_zone=UTC` does not change it, so plain JDBC and `now()` would see local time. `spring.datasource.hikari.connection-init-sql: SET TIME ZONE 'UTC'` fixes it; `FlywayMigrationIT.databaseSessionUsesUtc` guards it.
- Spring Boot 4 test classes moved: `RestTestClient` needs `@AutoConfigureRestTestClient` (`org.springframework.boot.resttestclient.autoconfigure`); `LocalServerPort` is in `org.springframework.boot.test.web.server`.
- Next.js `rewrites()` are fixed at `next build`, so `API_ORIGIN` must be set at build time (Docker build arg). `/healthz/ready` reads it at runtime.
- A `package-lock.json` in a parent folder makes Next.js guess the wrong workspace root; `turbopack.root` and `outputFileTracingRoot` are pinned to `apps/web`.
- With `output: "standalone"`, run `npm run start:standalone`, not `next start`.
- `vitest@5` needs `@types/node` 22 or 24+; the Next template ships `^20`.
- PostgreSQL 18 images store data under `/var/lib/postgresql/<major>/`; mount the volume at `/var/lib/postgresql`.
- Host port 5432 may already be taken on a developer machine; set `DB_PORT` in `.env` (for example `55432`).
- macOS has no `timeout` command; do not use it in scripts meant for macOS.
