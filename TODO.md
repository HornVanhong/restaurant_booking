# TODO - Restaurant Booking Platform

> **Status:** Phases 2–7 completed (SPEC-001 to SPEC-006); Phase 8 (quality hardening) in progress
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
| CHORE-003 | Write SPECs and TCs per phase (`/spec-to-tests`); Phases 2–8 specified (SPEC-001 to SPEC-007 approved); Phase 9 to be specified | PRD-008, FR-015, FR-024 | - | ready | - |
| CHORE-013 | Pre-launch gate: native-speaker review of the Khmer catalog `apps/web/src/lib/i18n/messages/km.ts` (D-012; owner approved 2026-12-14 as a launch gate), including the `owner` section added in Phase 6 and the `admin` and `reset` sections added in Phase 7; needs a reviewer named by the owner | NFR-009 | - | blocked | - |
| CHORE-014 | TC-120: manual VoiceOver review, `en` and `km` (TEST-PLAN §4.1); done by the owner or a tester they name. NFR-006 stays Approved until it is recorded | NFR-006 | - | blocked | - |
| BUG-001 | Client IP behind the Next.js proxy is spoofable/shared, so per-IP rate limits are unreliable. Mitigated by the per-account login limit (TC-036); fix: edge proxy (D-017, approved 2026-12-14) in Phase 9 | FR-001, NFR-004 | - | blocked | - |
| CHORE-011 | Add CI workflow running the verified commands from `AGENTS.md` | - | - | ready | - |
| CHORE-016 | Phase 8: implement SPEC-007 (quality hardening, includes CHORE-011). Files: SPEC-007 §8 | NFR-001, NFR-004, NFR-005, NFR-007, NFR-011 | - | ready | - |
| CHORE-010 | Phase 9: deployment preparation (no deploy without approval) | - | - | blocked | - |

## Blocked / open questions

- CHORE-006 onward: each phase starts after its SPEC and TCs exist (CHORE-003).
- Open before Phase 9: retention/privacy (BR-Q-010, FR-Q-009) and production image storage (D-008).

Completed work: `DONE.md` · Lessons: `LESSONS_LEARNED.md` · Workflow: `docs/WORKFLOW.md`.
