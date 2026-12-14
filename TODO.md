# TODO - Restaurant Booking Platform

> **Status:** Phases 2–8 completed (SPEC-001 to SPEC-007); CI not yet run (CHORE-011); Phase 9 (deployment preparation, SPEC-008) in progress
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
| CHORE-003 | Write SPECs and TCs per phase (`/spec-to-tests`): done, SPEC-001 to SPEC-008 approved | PRD-008, FR-030, FR-031, FR-032 | Claude | done | 2026-12-14 |
| CHORE-013 | Pre-launch gate: native-speaker review of the Khmer catalog `apps/web/src/lib/i18n/messages/km.ts` (D-012; owner approved 2026-12-14 as a launch gate), including the `owner` section added in Phase 6 and the `admin` and `reset` sections added in Phase 7; needs a reviewer named by the owner | NFR-009 | - | blocked | - |
| CHORE-014 | TC-120: manual VoiceOver review, `en` and `km` (TEST-PLAN §4.1); done by the owner or a tester they name. NFR-006 stays Approved until it is recorded | NFR-006 | - | blocked | - |
| BUG-001 | Client IP behind the Next.js proxy is spoofable/shared, so per-IP rate limits are unreliable. Mitigated by the per-account login limit (TC-036); fix: edge proxy (D-017, approved 2026-12-14) in Phase 9 | FR-001, NFR-004 | - | blocked | - |
| CHORE-011 | CI workflow `.github/workflows/ci.yml` is written (SPEC-007 §2.8) and has never run: there is no Git remote. Close after a run passes on one | - | - | blocked | - |
| CHORE-010 | Phase 9: implement SPEC-008 (no deploy without approval). Files: SPEC-008 §8 | FR-030, FR-031, FR-032, NFR-012, NFR-013, NFR-014, NFR-015 | Claude | in-progress | 2026-12-14 |

## Blocked / open questions

- CHORE-006 onward: each phase starts after its SPEC and TCs exist (CHORE-003).
- Phase 9: SPEC-008 is approved. Deploying needs a separate, explicit approval.

Completed work: `DONE.md` · Lessons: `LESSONS_LEARNED.md` · Workflow: `docs/WORKFLOW.md`.
