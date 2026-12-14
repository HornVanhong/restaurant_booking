# Proposed System Architecture

> Status: Draft proposal; confirm after BRD/PRD/FRD approval. Review findings and proposed decisions: `docs/PHASE-0-AUDIT.md` §3–§4.

## 1. Context

The platform has three primary actor groups: customers, restaurant operators, and platform administrators. A browser-based Next.js application communicates with a Spring Boot REST API. The API owns authorization, booking rules, and persistence. PostgreSQL is the source of truth.

## 2. Components

| Component | Responsibility | Proposed technology |
|---|---|---|
| Web application | Public restaurant discovery, customer account/reservations, owner console, admin console | Next.js, React, TypeScript |
| API | Authentication, authorization, restaurant, inventory, availability, reservation and administration use cases | Java 21, Spring Boot |
| Relational database | Accounts, restaurant tenancy, hours, tables, reservations, audit records | PostgreSQL |
| Schema migration | Versioned database changes | Flyway |
| Local environment | Reproducible developer dependencies | Docker Compose |
| Test environment | Unit, integration, browser tests | JUnit 5, Testcontainers, Vitest, Playwright |

## 3. Proposed backend boundaries

- Identity and access: accounts, roles, restaurant assignments, sessions.
- Restaurant catalog: public profile, publication status, images, menu display.
- Restaurant operations: opening hours, exceptions, tables, booking rules.
- Availability: candidate slots and eligible capacity.
- Reservations: create, query, cancel, and staff status transitions.
- Administration: restaurant and account moderation, audit events.
- Notifications: optional asynchronous event delivery.

Start as a modular monolith. Do not introduce microservices until measured operational needs justify them.

## 4. Critical booking transaction

1. Authenticate the customer and validate request data.
2. Resolve the restaurant and its configured time zone and booking policy.
3. Begin a database transaction.
4. Re-check the requested slot/capacity against current reservations using a documented locking or constraint strategy.
5. Create the reservation and its allocation atomically.
6. Commit; only then report confirmation.
7. Trigger optional notifications after commit.

Availability shown in the UI is advisory. Reservation creation must always re-check availability on the server. The exact allocation model (single table, combinable tables, or capacity pool) is an open product decision.

## 5. Security boundaries

- The API is the authorization boundary; hiding UI controls is not authorization.
- Resolve owner/staff restaurant assignments from server-side identity data.
- Validate object ownership on every private resource read and write.
- Use secure password hashing and a reviewed session/token design.
- Rate-limit authentication and sensitive endpoints.
- Keep secrets in environment/secret management, never in source control.
- Log security-relevant actions without logging passwords, tokens, or unnecessary personal data.

## 6. Deployment shape (not selected)

Production (SPEC-008, D-017 to D-020): one server running `compose.prod.yaml`. Caddy is the only public service and sends `/api/v1/*` to the API and the rest to the web app. PostgreSQL runs on the same server, images are in a private S3-compatible bucket served through the API, and encrypted backups go nightly to a bucket at another provider. Operations: `docs/ops/RUNBOOK.md`. Nothing is deployed. The domain, the monitoring service and the email provider are not chosen.
