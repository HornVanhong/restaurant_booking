# Test Plan

> **Last Updated:** 2026-12-14
> Test cases will be added after requirements are approved and SPEC documents are written.

## 1. Strategy

| Level | Tool / framework | Command | Runs in CI |
|---|---|---|---|
| Frontend unit/component | Vitest + React Testing Library | `cd apps/web && npm test` | Yes |
| Backend unit (`*Test`) | JUnit 5 | `cd apps/api && ./mvnw test` | Yes |
| Backend integration (`*IT`) | JUnit 5 + Testcontainers (`postgres:18-alpine`) | `cd apps/api && ./mvnw verify` | Yes |
| API contract | OpenAPI validation / integration tests | TBD after API contract | Yes |
| End-to-end | Playwright (desktop + mobile Chromium, standalone production build) | `cd apps/web && npm run test:e2e` | Yes |
| Security | Dependency scanning + targeted authorization tests | TBD | Yes, where configured |
| Manual | Accessibility, responsive layout, booking operations checklist | See §4 | No |

## 2. Test Cases

No TC cases are approved yet. Add a TC row only when its linked SPEC is created; keep `docs/traceability.md` in sync. Prioritize: tenant isolation, concurrent reservation creation, cancellation state transitions, time-zone boundaries, and role authorization.

| TC ID | Verifies (FR/NFR) | SPEC | Type | Steps / scenario | Expected | Automated at | Status |
|---|---|---|---|---|---|---|---|

## 3. Test Data & Environments

- Use synthetic users, restaurants, tables, and reservations only.
- Integration tests must use PostgreSQL through Testcontainers rather than substituting a different database engine for concurrency-sensitive behaviour.
- Include at least two restaurant tenants, two owners, customers, staff, and an administrator in authorization fixtures.
- Include time-zone and daylight-saving boundary fixtures for supported launch regions.
- Never use production customer data in development or test environments.

## 4. Manual Test Checklist

- [ ] Customer can discover a published restaurant and cannot see a suspended one.
- [ ] Customer can complete a reservation and see its confirmation.
- [ ] A conflicting last-seat/last-table booking is handled without overbooking.
- [ ] Customer cannot view or cancel another customer's reservation.
- [ ] Owner cannot view or modify a restaurant outside their assignment.
- [ ] Staff can perform only permitted reservation status changes.
- [ ] Administrator-only actions are unavailable to customers and owners.
- [ ] Reservation date/time is displayed correctly in the restaurant's time zone.
- [ ] Booking forms are keyboard accessible and validation errors are announced clearly.
