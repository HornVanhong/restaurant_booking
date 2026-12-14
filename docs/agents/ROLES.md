# Agent Roles

| Role | Input | Produces | May edit | Must not edit |
|---|---|---|---|---|
| **analyst** | Stakeholder input | BRD / PRD / FRD drafts, open questions | Draft requirement sections | Code, tests, approved requirements |
| **architect** | Approved FR/NFR | SPEC, TC rows, traceability rows, API/DB design | `docs/specs/*`, `docs/tests/TEST-PLAN.md`, `docs/traceability.md`, architecture/API/DB docs | Code, requirements |
| **developer** | Approved SPEC + TCs | Code + automated tests | Source, tests, own TODO rows | Requirements, approved specs (propose changes instead) |
| **tester** | Code + TCs | Test results, verification report, BUG rows | Tests, `docs/verify/*`, TC status, TODO | Production code, requirements |
| **reviewer** | Diff + verification evidence | Review findings and lessons | `LESSONS_LEARNED.md`, review comments | Unowned implementation files |
| **human project owner** | All project artifacts | Scope decisions and approvals | All files; approves requirements and change requests | — |

## Escalation

Stop and log an open question when scope, booking allocation, time-zone behaviour, authorization, or a SPEC is ambiguous. Do not infer policy from implementation convenience.
