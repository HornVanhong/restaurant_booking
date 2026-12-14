# TODO - Restaurant Booking Platform

> **Status:** Requirements preparation
> **Last Updated:** 2026-12-14

## Critical rules

1. Do not implement Draft requirements. Obtain project-owner approval first.
2. Reservation creation must be concurrency-safe; UI availability is not a guarantee.
3. Enforce restaurant tenant isolation in the backend on every private operation.
4. Use restaurant IANA time zones for booking rules and display.
5. No online payment features in the initial release.
6. Claim a task before implementation and cite a requirement/CHORE/BUG ID in commits.

## Task board

| ID | Task | Req IDs | Owner | Status | Claimed |
|---|---|---|---|---|---|
| CHORE-001 | Review project scope and answer open questions | BR-001, PRD-001, FR-001 | - | ready | - |
| CHORE-002 | Approve BRD, PRD, and FRD drafts | BR-001, PRD-001, FR-001 | - | blocked | - |
| CHORE-003 | Finalize architecture decisions and API contract | - | - | blocked | - |
| CHORE-004 | Bootstrap Next.js, Spring Boot, and PostgreSQL workspace | - | - | blocked | - |
| CHORE-005 | Configure repository guards and verify skeleton tests | - | - | ready | - |

## Blocked / open questions

- CHORE-002 is blocked until the project owner reviews and approves the requirements.
- CHORE-003 is blocked until booking allocation, onboarding, auth, and launch scope decisions are answered.
- CHORE-004 is blocked until the architecture and runtime versions are approved.

Completed work: `DONE.md` · Lessons: `LESSONS_LEARNED.md` · Workflow: `docs/WORKFLOW.md`.
