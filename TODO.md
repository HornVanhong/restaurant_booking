# TODO - Restaurant Booking Platform

> **Status:** Phases 2–9 implemented (SPEC-001 to SPEC-008); nothing is deployed; open launch gates: CHORE-011, CHORE-013, CHORE-014, CHORE-017
> **Last Updated:** 2026-12-16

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
| CHORE-042 | TC-257: manual test of Telegram alerts with a real bot (TEST-PLAN TC-257; RUNBOOK §8.1): link a private chat and a group, book in `en` and `km`, remove a chat. Needs the owner's BotFather token in the local `.env`. FR-016 and FR-035 stay Approved until it is recorded | FR-016, FR-035 | - | blocked | - |
| CHORE-013 | Pre-launch gate: native-speaker review of the Khmer catalog `apps/web/src/lib/i18n/messages/km.ts` (D-012; owner approved 2026-12-14 as a launch gate), including the `owner` section added in Phase 6 and the `admin` and `reset` sections added in Phase 7; needs a reviewer named by the owner | NFR-009 | - | blocked | - |
| CHORE-014 | TC-120: manual VoiceOver review, `en` and `km` (TEST-PLAN §4.1); done by the owner or a tester they name. NFR-006 stays Approved until it is recorded | NFR-006 | - | blocked | - |
| CHORE-017 | Before launch, on the real server with the owner's approval to deploy: TC-210, TC-211, journal retention (NFR-015), the runbook's first-deployment checks, and the owner's legal review | NFR-013, NFR-014, NFR-015 | - | blocked | - |
| BUG-005 | A click on a language link just after an owner page loads is sometimes ignored (TC-144, last step). Seen 1 in 30 and 1 in 80 runs, and 1 in 60 on `944ef60`. Still happens with the switcher fixed in place (CHORE-022), so header movement is not the only cause. Also seen on an admin page (TC-178) twice in about 42 runs during CHORE-025, which did not touch the header. Seen again twice in 9 runs of TC-144 during CHORE-029 (a customer-page change; owner pages untouched). Seen twice more in one full run during CHORE-030 (TC-178 admin and TC-144 owner); both passed on 6 re-runs. Untested idea: the click lands while the Suspense fallback is being replaced. CHORE-041 measured it on mobile: committed `67f29b1` failed 0 of 60 runs, the CHORE-041 tree 11 of 166 (3 of those in 40 runs where the test skipped `/alerts`; 0 of 20 with tracing on), and 1 of 40 with the new section link taken out. In failed runs the click sends no `PATCH /api/v1/me` and loads no page (request log in `docs/verify/VERIFY-2026-12-16-spec-011-telegram-alerts.md`) | NFR-009 | - | ready | - |
| CHORE-011 | CI workflow `.github/workflows/ci.yml` is written (SPEC-007 §2.8) and has never run: there is no Git remote. Close after a run passes on one | - | - | blocked | - |

## Blocked / open questions

- CHORE-006 onward: each phase starts after its SPEC and TCs exist (CHORE-003).
- Deploying needs the owner's explicit approval (`docs/ops/RUNBOOK.md`).

Completed work: `DONE.md` · Lessons: `LESSONS_LEARNED.md` · Workflow: `docs/WORKFLOW.md`.
