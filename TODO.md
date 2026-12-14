# TODO - Restaurant Booking Platform

> **Status:** Phases 2–6 implemented (SPEC-001 to SPEC-005); Phase 7 (admin frontend) next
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
| CHORE-003 | Write SPECs and TCs per phase (`/spec-to-tests`); Phases 2–7 specified (SPEC-001 to SPEC-006, all approved); Phases 8–9 to be specified | PRD-008, FR-015, FR-024 | - | ready | - |
| CHORE-012 | Phase 7: implement SPEC-006 (admin dashboard), after BUG-004. Files: SPEC-006 §8 | PRD-008, PRD-014, FR-015, FR-024, FR-026, FR-027, FR-028, FR-029 | - | ready | - |
| CHORE-013 | Pre-launch gate: native-speaker review of the Khmer catalog `apps/web/src/lib/i18n/messages/km.ts` (D-012; owner approved 2026-12-14 as a launch gate), including the `owner` section added in Phase 6; needs a reviewer named by the owner | NFR-009 | - | blocked | - |
| CHORE-014 | TC-120: manual VoiceOver review, `en` and `km` (TEST-PLAN §4.1); done by the owner or a tester they name. NFR-006 stays Approved until it is recorded | NFR-006 | - | blocked | - |
| BUG-001 | Client IP behind the Next.js proxy is spoofable/shared, so per-IP rate limits are unreliable. Mitigated by the per-account login limit (TC-036); fix: edge proxy (D-017, approved 2026-12-14) in Phase 9 | FR-001, NFR-004 | - | blocked | - |
| BUG-004 | Before a page is interactive (or without JavaScript) the language links point at the home page, not the same page in the other language (`LanguageSwitcher` Suspense fallback, since Phase 5). Fix in Phase 7 as its own commit, before the admin screens (owner, 2026-12-14) | NFR-009 | - | ready | - |
| CHORE-011 | Add CI workflow running the verified commands from `AGENTS.md` | - | - | ready | - |
| CHORE-010 | Phases 8–9: quality hardening and deployment preparation (no deploy without approval) | NFR-007 | - | blocked | - |

## Blocked / open questions

- CHORE-006 onward: each phase starts after its SPEC and TCs exist (CHORE-003).
- Open before Phase 8: numeric performance targets (BR-Q-009, FR-Q-008). Open before Phase 9: retention/privacy (BR-Q-010, FR-Q-009) and production image storage (D-008).

Completed work: `DONE.md` · Lessons: `LESSONS_LEARNED.md` · Workflow: `docs/WORKFLOW.md`.
