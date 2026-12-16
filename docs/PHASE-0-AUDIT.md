# Phase 0 Audit and Implementation Roadmap

> **Date:** 2026-12-14 · **Task:** CHORE-001, CHORE-005 · **Role:** architect / analyst
> **Input:** owner implementation brief (2026-12-14) and every file in the repository.

This document records what the repository contains, where the documents disagree with the owner brief or with each other, which decisions are still open, and the order in which the platform will be built. Decisions marked **Needs owner** block the phase listed against them.

## 1. Repository state at audit start

| # | Finding | Action |
|---|---|---|
| T-1 | Folder was not a Git repository. | Initialized `main`; baseline committed unchanged as `a53f39e`. |
| T-2 | `.githooks/*` were not executable, so the commit-message and protected-path guards never ran. | Made executable (CHORE-005). |
| T-3 | `requirement_gate.code_globs` (`src/*`, `app/*`, …) do not match `apps/api/**` or `apps/web/**`, so code edits would never be gated. | Added `apps/*` to both `.claude` and `.codex` configs (CHORE-005). |
| T-4 | `protected_paths` covers `*/migrations/*` but Flyway's default path is `db/migration/`. Applied migrations would be unprotected. | Added `*/db/migration/*` (CHORE-005). |
| T-5 | `.gitignore` has no Java (`target/`) or Next.js (`.next/`, `playwright-report/`) entries. | Added. |
| T-6 | `SETUP.md` is the template's bootstrap guide ("delete this file when done"). README still says "no application code". | Kept until Phase 1 ends; README rewritten from verified commands in Phase 1. |
| T-7 | `docs/api/API-PLAN.md` resource table header has 3 columns but the separator has 2. | Fixed. |
| T-8 | `dangerous_cmd` blocks any `> /dev/null` redirect. | No change; noted in `LESSONS_LEARNED.md`. |
| T-9 | No application code, migrations, CI, or containers exist. Guard self-tests: 19 pass. Trace check: OK. | Baseline confirmed. |

Toolchain observed on the development machine: OpenJDK 21.0.10, Maven 3.9.16, Node 24.16.0, Docker 29.2.0 (daemon running).

## 2. Requirements validation

All BR/PRD/FR/NFR items are **Draft**. `AGENTS.md` forbids implementing Draft requirements. Phase 1 (project foundation) implements no FR behaviour and proceeds as CHORE-004. **Phases 2–8 need the owner to approve the requirements and the decisions in §4.**

### 2.1 Conflicts between the brief and existing documents

| # | Conflict | Resolution |
|---|---|---|
| C-1 | BRD said launch country unknown and "do not hard-code Cambodia currency"; brief sets Cambodia and USD. | BRD updated: Cambodia market, USD platform currency, per-restaurant IANA zone (default `Asia/Phnom_Penh`), currency stored with every amount (NFR-010). |
| C-2 | BRD listed multi-language as out of scope; brief asks to consider Khmer and English. | BRD updated; NFR-009 added. Launch completeness is D-012. |
| C-3 | API-PLAN left "cookie session vs JWT" open; brief requires JWT access + refresh with rotation. | Adopted; token design in D-004. |
| C-4 | PRD-Q-005 asked whether menus are managed or seeded; brief requires owner menu management. | Answered; PRD-011 / FR-018 added. |
| C-5 | Brief says customers view "available tables"; PRD flow has customers choose a time. | Proposal D-001: customer chooses date, time, party size; server assigns a table. |
| C-6 | Brief lists "reservation confirmation"; documents do not say whether bookings confirm instantly or need restaurant approval. | D-005. |
| C-7 | Documents mention restaurant "staff"; brief names only owners. | D-007: MVP has owners only; schema keeps a membership role for later staff. |
| C-8 | Brief asks the owner to approve each phase, but `AGENTS.md` blocks coding against Draft requirements. | Phase 1 proceeds; Phase 2 starts after approval. |

### 2.2 Scope in the brief that had no requirement (added as Draft)

| New ID | Covers |
|---|---|
| PRD-011, FR-018 | Owner menu and menu-item management |
| PRD-012, FR-019, FR-020 | Owner registration; restaurant submission and admin approval |
| FR-021 | Restaurant image upload |
| FR-022 | Cuisine categories (filter + assignment) |
| PRD-013, FR-023 | Owner booking analytics |
| PRD-014, FR-024 | Platform statistics |
| FR-025 | Token refresh, rotation, logout |
| PRD-015, NFR-009 | English / Khmer localization |
| NFR-010 | Exact decimal money with currency code |

### 2.3 Gaps that remain open (not in brief or documents)

| # | Gap | Proposal |
|---|---|---|
| G-1 | **Password reset.** No requirement exists, and it needs an email or SMS channel, which is not selected (BR-Q-008). | Defer with email (D-009). Admin can trigger a reset in the meantime. |
| G-2 | **Email verification.** BR-Q-007 open. | Defer with email (D-009). |
| G-3 | **Customer contact phone for the restaurant.** Restaurants need a way to reach a guest. | Require phone on the customer profile; copy name and phone onto the reservation at booking time. |
| G-4 | **Account deletion and data retention** (BR-Q-010, FR-Q-009). | Not blocking until Phase 9. Soft-delete accounts and anonymise personal fields; keep reservation rows. |
| G-5 | **Numeric performance targets** (NFR-007). | **Approved by owner 2026-12-14:** p95 < 300 ms for search and availability, 50 concurrent users, on a dataset of 200 restaurants. |
| G-6 | **Price level** for discovery cards and filters. | Add a restaurant `price_level` of 1–4 ("$" to "$$$$"). |

## 3. Architecture and database review

The proposed modular monolith (`ARCHITECTURE.md`) fits the scope. Findings:

- **A-1 Same-origin API.** The browser calls `/api/v1/**` on the Next.js origin, and Next.js rewrites it to Spring Boot. Same origin lets the refresh token live in an `HttpOnly; Secure; SameSite=Strict` cookie and removes the need for CORS in production.
- **A-2 Double-booking protection** needs a database guarantee, not only a check in a transaction. Proposal: `reservation_allocations` stores `dining_table_id`, a `tstzrange` period and an `active` flag. A PostgreSQL exclusion constraint `EXCLUDE USING gist (dining_table_id WITH =, period WITH &&) WHERE (active)` (needs the `btree_gist` extension) makes overlapping allocations for one table impossible. The service tries candidate tables in order inside one transaction and maps a constraint violation to `409 SLOT_UNAVAILABLE`. A Testcontainers test runs N parallel bookings for one last table and asserts exactly one success (NFR-002).
- **A-3 Backend package layout.** Packages by module (`identity`, `restaurant`, `menu`, `table`, `availability`, `reservation`, `admin`, `common`). Inside each module: `api` (controllers, DTOs), `application` (services), `domain` (entities, rules), `infrastructure` (repositories). Entities never leave the module's `application` layer.

ERD gaps that the SPECs must close:

| # | Gap in `ERD.md` |
|---|---|
| E-1 | No global role on `USERS`; no phone or locale preference. |
| E-2 | `RESTAURANTS` lacks listing status values, description, cuisine links, price level, contact phone, city/province, lat/lng, booking settings (D-002). |
| E-3 | No `OPENING_HOURS` / `OPENING_HOUR_EXCEPTIONS` / `MENUS` / `MENU_ITEMS` / `RESTAURANT_IMAGES` / `AUDIT_LOGS` attributes; no `CUISINES`, `RESTAURANT_CUISINES`, `REFRESH_TOKENS`. |
| E-4 | `RESERVATIONS` lacks a human-readable reference code, `cancelled_by`, cancel reason, guest name/phone snapshot, idempotency key, optimistic `version`. |
| E-5 | `RESERVATION_ALLOCATIONS` lacks the period and active flag needed for the exclusion constraint (A-2). |
| E-6 | `DINING_TABLES` lacks a min-capacity and an area/section label; a unique `(restaurant_id, label)` constraint is needed. |

## 4. Decision register

All decisions were approved by the project owner on 2026-12-14. The server and storage provider is chosen with SPEC-008.

| ID | Decision | Proposal | Status | Blocks |
|---|---|---|---|---|
| D-001 | Table allocation | Server assigns **one** table: the smallest active table where `min_capacity ≤ party ≤ capacity`. No table combining in MVP. Customer does not pick a table. Amended 2026-12-16 (CR-004, FR-034): an owner entering a phone or walk-in booking may pick a specific free table that fits. | **Approved by owner 2026-12-14** | Phase 4 |
| D-002 | Booking rules | Per restaurant: slot interval 15 min, duration 90 min, buffer 0, horizon 60 days, minimum lead time 60 min, party size 1–20. Owner editable. | **Approved by owner 2026-12-14** | Phase 4 |
| D-003 | Onboarding | Owners self-register; restaurant goes `DRAFT → PENDING_REVIEW → APPROVED/REJECTED`; admin can `SUSPEND`. One owner may own several restaurants. | **Approved by owner 2026-12-14** | Phase 3 |
| D-004 | Authentication | Email + password; BCrypt (cost 12) via Spring Security. Access JWT 15 min, HS256, signed with an environment secret, validated by Spring's resource server, held in browser memory. Refresh token: 256-bit random, stored as SHA-256 hash, 14 days, single-use rotation with family revocation on reuse (amended 2026-12-14, BUG-003: a rotated token is accepted again for 10 s while its replacement is unused), `HttpOnly; Secure; SameSite=Strict; Path=/api/v1/auth`. No guest booking. Login rate limit: 5 attempts/min/IP+email. | **Approved by owner 2026-12-14** | Phase 2 |
| D-005 | Reservation lifecycle | Bookings are **confirmed instantly** when a table is allocated. States: `CONFIRMED → CANCELLED` (by customer, restaurant or admin; `cancelled_by` recorded), `CONFIRMED → COMPLETED`, `CONFIRMED → NO_SHOW` (owner, after start time). Final states are terminal. | **Approved by owner 2026-12-14** | Phase 4 |
| D-006 | Cancellation | Customer may cancel up to 2 h before start (restaurant editable); restaurant may cancel any time before start with a reason. Cancelling a cancelled booking returns `200` with no change. | **Approved by owner 2026-12-14** | Phase 4 |
| D-007 | Roles | Global roles `CUSTOMER`, `RESTAURANT_OWNER`, `ADMIN`. Restaurant access via `restaurant_memberships(role=OWNER)`. Admins are created by seed or by another admin, never by self-registration. | **Approved by owner 2026-12-14** | Phase 2 |
| D-008 | Image storage | `ImageStorage` interface; local-disk implementation for development and tests. Production: S3-compatible object storage, private bucket, served through the API. | **Approved by owner 2026-12-14** | Phase 9 |
| D-009 | Email | No email provider in MVP; no verification or reset emails. `NotificationPort` interface with a logging implementation. Amended 2026-12-16 (CR-005): post-MVP Telegram alerts to restaurant chats through `NotificationPort` (implemented 2026-12-16 in CHORE-041, SPEC-011), on only when configured; customer email still deferred. Amended 2026-12-16 (CR-006): the same bot greets people who start it without a code, with buttons into the site (FR-037, SPEC-012, CHORE-044), and a menu in private chats (FR-038, CR-007, SPEC-013, CHORE-046). | **Approved by owner 2026-12-14**: no email in MVP; admin handles password resets | Phase 2 scope |
| D-010 | API conventions | `/api/v1`; JSON; UUID ids; errors as RFC 9457 Problem Details with `code` and `errors[]`; `page`/`size` pagination, max size 100; OpenAPI 3 from springdoc at `/api/v1/docs`; optional `Idempotency-Key` on reservation create. | **Approved by owner 2026-12-14** | Phase 2 |
| D-011 | Opening hours | Weekly intervals in restaurant local time, several per day; an interval whose close is before its open ends the next day; date exceptions mark closed or override hours. Last bookable start = close − duration. | **Approved by owner 2026-12-14** | Phase 3 |
| D-012 | Khmer at launch | `en` and `km` catalogs from Phase 5. Claude drafts Khmer strings; a native speaker reviews before launch. Locale in URL prefix (`/en`, `/km`), English default. | **Approved by owner 2026-12-14** | Phase 5 |
| D-013 | Search | Case-insensitive name/description search with PostgreSQL `pg_trgm`; filters: cuisine, city/province, price level, party size; sort by name or newest. | **Approved by owner 2026-12-14** | Phase 3 |
| D-014 | Location | Structured address + city/province + optional latitude/longitude. No map provider in MVP. Amended 2026-12-16 (CR-003): a plain outbound Google Maps directions link is allowed; no map script, image or API key. | **Approved by owner 2026-12-14** | Phase 3 |
| D-015 | Repository layout | Monorepo: `apps/api` (Maven wrapper), `apps/web` (npm). | **Approved by owner 2026-12-14** | Phase 1 |
| D-017 | Edge proxy and client IP | Found in Phase 2 verification (BUG-001): the Next.js rewrite proxy passes client-supplied `X-Forwarded-For` through and adds none, so per-IP rate limits are spoofable or shared. Proposal: in deployment, an edge reverse proxy (TLS termination) routes `/api/v1/**` to the API and the rest to the web app, and overwrites `X-Forwarded-For`; only the edge is publicly exposed; API and web ports stay private. BUG-001 stays open until then. | **Approved by owner 2026-12-14** | Phase 9 |
| D-018 | Hosting | One virtual server in Singapore running Docker Compose with Caddy (D-017); PostgreSQL on the same server; nightly off-server backups. | **Approved by owner 2026-12-14** | Phase 9 |
| D-019 | Retention and deletion | Administrator-run account anonymisation; owner deletion blocked while restaurants are published or have upcoming reservations; guest details 12 months; audit events 2 years; logs and backups 30 days. Owner verifies legal compliance before launch. | **Approved by owner 2026-12-14** | Phase 9 |
| D-020 | Uptime and recovery | 99.5% monthly, excluding scheduled maintenance; RPO 24 h; RTO 4 h. | **Approved by owner 2026-12-14** | Phase 9 |
| D-016 | Framework versions | Brief names Spring Boot 3 and Next.js 15; both are out of or near the end of free support (§5). Spring Boot 4.2 and Next.js 16.5. | **Approved by owner 2026-12-14** | Phase 1 |

## 5. Version choice (checked on 2026-12-14)

Sources: Maven Central, npm registry, endoflife.date, start.spring.io metadata.

| Component | Brief | Finding | Chosen (D-016, owner decision 2026-12-14) |
|---|---|---|---|
| Spring Boot | 3.x | 3.5 open-source support ended 2026-06-30; last free release 3.5.16 (2026-06-25). Spring Initializr no longer generates 3.x projects. | **4.2.0** (free support to 2027-12-31) |
| Next.js | 15 | 15.x support ends 2027-01-31 (last release 15.5.29). | **16.5.x** (LTS, support to 2027-10-22) |
| Java | 21 | Supported by Boot 3.5 and 4.x | 21 |
| PostgreSQL | — | 18 is the current major | 18 (`postgres:18-alpine`) |
| Flyway, Testcontainers, Jackson, Hibernate | — | — | Versions managed by the Spring Boot BOM |
| JWT | — | Spring Security's resource server includes Nimbus JOSE | No separate JWT library |
| React | — | — | Version required by the chosen Next.js |
| TypeScript | — | 7.0 is out; Next.js tooling targets 5.x | 5.x |
| Tailwind CSS | — | — | 4.x |
| Vitest, Playwright | — | — | Latest stable |

## 6. Roadmap

Each phase ends with tests run, trace check, a verify report under `docs/verify/`, `TODO.md`/`DONE.md`/`traceability.md` updated, and a commit citing its IDs. A phase does not start until its gate is met.

| Phase | Work | Requirements | Gate before starting |
|---|---|---|---|
| 0 | Audit, requirement gaps, decision register, guard fixes | CHORE-001, CHORE-005 | None. **This document.** |
| 1 | Monorepo scaffold: Spring Boot API with health endpoint, Flyway baseline, Docker Compose PostgreSQL, Next.js app with health page, test harnesses (JUnit + Testcontainers, Vitest, Playwright), env templates | CHORE-004 | D-015, D-016 |
| 2 | Authentication and authorization: register (customer, owner), login, refresh rotation, logout, `/me`, roles, error format, rate limit, protected routes | FR-001, FR-002, FR-019, FR-025, NFR-004, NFR-005, NFR-001 | Requirements approved; D-004, D-007, D-009, D-010 |
| 3 | Restaurant management: onboarding + approval, profile, location, cuisines, hours, images, menus, public discovery/search/detail | FR-003–FR-007, FR-018, FR-020–FR-022, NFR-008 | D-003, D-011, D-013, D-014 |
| 4 | Tables and reservation engine: table CRUD, availability, booking with exclusion constraint, cancel, history, status transitions, concurrency tests | FR-008–FR-014, NFR-002, NFR-003 | D-001, D-002, D-005, D-006 |
| 5 | Customer frontend: home, discovery, filters, detail, menu, booking flow, dashboard, history, profile, en/km | PRD-002–PRD-005, PRD-015, NFR-006, NFR-009 | D-012 |
| 6 | Owner dashboard: overview, profile, tables, menus, reservations, analytics | FR-023, PRD-006, PRD-007, PRD-011, PRD-013 | Phases 3–4 |
| 7 | Admin dashboard: overview, users, restaurant approvals, reservation monitoring, statistics | FR-015, FR-024, PRD-008, PRD-014 | Phase 2–4 |
| 8 | Quality: coverage review, security and authorization suites, a11y checks, load test against NFR-007 targets, OpenAPI review | NFR-001–NFR-010 | G-5 targets approved |
| 9 | Deployment preparation: production images, config, migration verification, logging/monitoring, runbook. **No deployment without owner approval.** | — | D-008 provider, hosting choice, G-4 |

Post-MVP (not scheduled): notifications (FR-016), reviews (FR-017), table combining, staff role, password reset by email.

2026-12-16: a post-MVP round was approved by the owner: directions link (FR-033, CR-003 on D-014), phone and walk-in bookings (FR-034, CR-004), Telegram alerts and customer email (FR-016, FR-035, FR-036, NFR-016, CR-005 on D-009). D-001, D-009 and D-014 above carry the amendments; customer email (FR-036) stays Draft. See `docs/requirements/FRD.md` §5.
