# TODO - Restaurant Booking Platform

> **Status:** Phases 0 and 1 complete; Phase 2 waiting for requirement approval (CHORE-002)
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
| CHORE-002 | Owner reviews and approves BRD/PRD/FRD and the decisions in `docs/PHASE-0-AUDIT.md` §4 | BR-001, PRD-001, FR-001 | project owner | blocked | - |
| CHORE-003 | Write SPECs and TCs per phase after approval (`/spec-to-tests`) | FR-001 | - | blocked | - |
| CHORE-006 | Phase 2: authentication and authorization | FR-001, FR-002, FR-019, FR-025, NFR-004 | - | blocked | - |
| CHORE-007 | Phase 3: restaurant management, menus, images, discovery | FR-003, FR-007, FR-018, FR-020 | - | blocked | - |
| CHORE-008 | Phase 4: tables and reservation engine with concurrency tests | FR-010, FR-011, NFR-002 | - | blocked | - |
| CHORE-009 | Phases 5–7: customer, owner, admin frontends | PRD-002, PRD-006, PRD-008 | - | blocked | - |
| CHORE-011 | Add CI workflow running the verified commands from `AGENTS.md` | - | - | ready | - |
| CHORE-010 | Phases 8–9: quality hardening and deployment preparation (no deploy without approval) | NFR-007 | - | blocked | - |

## Blocked / open questions

- CHORE-002: D-001, D-003, D-005, D-016 decided 2026-12-14. Still open: D-009 (email), D-012 (Khmer at launch), and approval of the Draft requirements. See `docs/PHASE-0-AUDIT.md`.
- CHORE-003 and CHORE-006 onward: blocked by CHORE-002. Roadmap and gates: `docs/PHASE-0-AUDIT.md` §6.

Completed work: `DONE.md` · Lessons: `LESSONS_LEARNED.md` · Workflow: `docs/WORKFLOW.md`.
