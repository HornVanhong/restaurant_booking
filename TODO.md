# TODO - Restaurant Booking Platform

> **Status:** Phase 2 verified; next: Phase 3 SPEC (CHORE-003) and CHORE-007
> **Last Updated:** 2026-12-14

## Critical rules

1. Do not implement Draft or `Approved-Unspecified` requirements. Code only against an Approved FR with a SPEC and TCs.
2. Reservation creation must be concurrency-safe; UI availability is not a guarantee.
3. Enforce restaurant tenant isolation in the backend on every private operation.
4. Use restaurant IANA time zones for booking rules and display.
5. No online payment features in the initial release.
6. Claim a task before implementation and cite a requirement/CHORE/BUG ID in commits.

## Task board

| ID | Task | Req IDs | Owner | Status | Claimed |
|---|---|---|---|---|---|
| CHORE-003 | Write SPECs and TCs per phase (`/spec-to-tests`); Phase 2 done (SPEC-001), Phase 3 next | FR-001 | - | ready | - |
| CHORE-007 | Phase 3: restaurant management, menus, images, discovery | FR-003, FR-007, FR-018, FR-020 | - | blocked | - |
| CHORE-008 | Phase 4: tables and reservation engine with concurrency tests | FR-010, FR-011, NFR-002 | - | blocked | - |
| CHORE-009 | Phases 5–7: customer, owner, admin frontends | PRD-002, PRD-006, PRD-008 | - | blocked | - |
| BUG-001 | Client IP behind the Next.js proxy is spoofable/shared, so per-IP rate limits are unreliable. Mitigated by the per-account login limit (TC-036); full fix needs an edge proxy (audit D-017) | FR-001, NFR-004 | - | blocked | - |
| CHORE-011 | Add CI workflow running the verified commands from `AGENTS.md` | - | - | ready | - |
| CHORE-010 | Phases 8–9: quality hardening and deployment preparation (no deploy without approval) | NFR-007 | - | blocked | - |

## Blocked / open questions

- CHORE-006 onward: each phase starts after its SPEC and TCs exist (CHORE-003).
- Open before Phase 8: numeric performance targets (BR-Q-009, FR-Q-008). Open before Phase 9: retention/privacy (BR-Q-010, FR-Q-009) and production image storage (D-008).

Completed work: `DONE.md` · Lessons: `LESSONS_LEARNED.md` · Workflow: `docs/WORKFLOW.md`.
