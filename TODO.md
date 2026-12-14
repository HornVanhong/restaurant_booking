# TODO - Restaurant Booking Platform

> **Status:** Phases 2–4 verified (SPEC-001 to SPEC-003); Phase 5 specified (SPEC-004), awaiting §9.1 approval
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
| CHORE-003 | Write SPECs and TCs per phase (`/spec-to-tests`); Phases 2–5 done (SPEC-001 to SPEC-004), Phases 6–7 (owner, admin frontends) next | PRD-002, PRD-006, PRD-008, FR-015, FR-023, FR-024, NFR-006, NFR-009 | - | ready | - |
| CHORE-009 | Phase 5: implement SPEC-004 (customer frontend: home, discovery, detail and menu, booking flow, reservations, profile, `en`/`km`, accessibility). Files: SPEC-004 §8. Waits for owner approval of SPEC-004 §9.1 | FR-001, FR-002, FR-003, FR-004, FR-005, FR-010, FR-011, FR-012, FR-013, FR-018, FR-025, NFR-002, NFR-006, NFR-009 | - | blocked | - |
| CHORE-012 | Phases 6–7: owner and admin frontends (SPECs first, CHORE-003) | PRD-006, PRD-007, PRD-008, PRD-011, PRD-013, PRD-014, FR-015, FR-023, FR-024 | - | blocked | - |
| CHORE-013 | Native-speaker review of the Khmer catalog `apps/web/src/lib/i18n/messages/km.ts` before launch (D-012); needs a reviewer named by the owner | NFR-009 | - | blocked | - |
| BUG-001 | Client IP behind the Next.js proxy is spoofable/shared, so per-IP rate limits are unreliable. Mitigated by the per-account login limit (TC-036); fix: edge proxy (D-017, approved 2026-12-14) in Phase 9 | FR-001, NFR-004 | - | blocked | - |
| CHORE-011 | Add CI workflow running the verified commands from `AGENTS.md` | - | - | ready | - |
| CHORE-010 | Phases 8–9: quality hardening and deployment preparation (no deploy without approval) | NFR-007 | - | blocked | - |

## Blocked / open questions

- CHORE-006 onward: each phase starts after its SPEC and TCs exist (CHORE-003).
- Open before Phase 8: numeric performance targets (BR-Q-009, FR-Q-008). Open before Phase 9: retention/privacy (BR-Q-010, FR-Q-009) and production image storage (D-008).

Completed work: `DONE.md` · Lessons: `LESSONS_LEARNED.md` · Workflow: `docs/WORKFLOW.md`.
