# Restaurant Booking Platform

A multi-restaurant platform where customers discover restaurants and reserve tables, restaurant owners manage their venues and reservations, and platform administrators oversee the service.

The initial release supports reservations only. Online payments, deposits, delivery, and point-of-sale features are out of scope. Requirements are drafts until approved by the project owner.

## Planned technology

- Frontend: Next.js, React, TypeScript, Tailwind CSS
- Backend: Java 21, Spring Boot, Spring Security, Spring Data JPA
- Database: PostgreSQL with Flyway migrations
- Testing: JUnit 5, Testcontainers, Vitest, Playwright
- Local development: Docker Compose

Exact framework versions and commands will be recorded after the toolchain is selected and verified.

## Project status

Requirements preparation. No application code or runtime commands are claimed to exist yet. Start with `docs/requirements/BRD.md`, `PRD.md`, and `FRD.md`.

## Development workflow

Follow the requirement → specification → test → implementation → verification workflow in `docs/WORKFLOW.md`. See `AGENTS.md` for repository rules.

## Project layout

- `docs/requirements/`: business, product, and functional requirements
- `docs/architecture/`: proposed system architecture
- `docs/database/`: proposed relational model
- `docs/api/`: API design decisions to resolve
- `docs/specs/`: implementation specifications after requirement approval
- `docs/tests/`: test strategy and cases

## License

See `LICENSE`.
