# TODO - Restaurant Booking Platform

> **Status:** Phases 2–3 verified; Phase 4 specified (SPEC-003); next: owner approval of SPEC-003 §9.1, then CHORE-008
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
| CHORE-003 | Write SPECs and TCs per phase (`/spec-to-tests`); Phases 2–4 done (SPEC-001, SPEC-002, SPEC-003), Phases 5–7 (frontends) next | PRD-002, PRD-006, PRD-008, FR-015, FR-023, FR-024, NFR-006, NFR-009 | - | ready | - |
| CHORE-008 | Phase 4: implement SPEC-003 (booking rules, tables, availability, reservations with exclusion constraint, cancellation, owner operations, time zones/DST, `partySize` filter). Files: SPEC-003 §8. Blocked until the owner approves SPEC-003 §9.1 | FR-004, FR-006, FR-008, FR-009, FR-010, FR-011, FR-012, FR-013, FR-014, NFR-001, NFR-002, NFR-003, NFR-005, NFR-008 | - | blocked | - |
| CHORE-009 | Phases 5–7: customer, owner, admin frontends | PRD-002, PRD-006, PRD-008 | - | blocked | - |
| BUG-001 | Client IP behind the Next.js proxy is spoofable/shared, so per-IP rate limits are unreliable. Mitigated by the per-account login limit (TC-036); fix: edge proxy (D-017, approved 2026-12-14) in Phase 9 | FR-001, NFR-004 | - | blocked | - |
| CHORE-011 | Add CI workflow running the verified commands from `AGENTS.md` | - | - | ready | - |
| CHORE-010 | Phases 8–9: quality hardening and deployment preparation (no deploy without approval) | NFR-007 | - | blocked | - |

## Blocked / open questions

- CHORE-006 onward: each phase starts after its SPEC and TCs exist (CHORE-003).
- Open before Phase 8: numeric performance targets (BR-Q-009, FR-Q-008). Open before Phase 9: retention/privacy (BR-Q-010, FR-Q-009) and production image storage (D-008).

Completed work: `DONE.md` · Lessons: `LESSONS_LEARNED.md` · Workflow: `docs/WORKFLOW.md`.
