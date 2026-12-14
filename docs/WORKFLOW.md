# Workflow: Requirement → Spec → Test → Verify

```
BRD (BR-###)  why
  └─ PRD (PRD-###)  what the user gets
       └─ FRD (FR-### / NFR-###)  exact behaviour + acceptance criteria
            └─ SPEC (SPEC-###)  how we build it
                 └─ TEST-PLAN (TC-###)  how we prove it
                      └─ code + tests  (commits cite FR-###)
                           └─ VERIFY report  evidence it works
```

| Step | Role | Input | Output | Skill |
|------|------|-------|--------|-------|
| 1. Capture | analyst | stakeholder conversation | BRD, PRD, FRD rows (Draft) | `write-requirements` |
| 2. Approve | human product owner | BRD/PRD/FRD | Status → Approved | (none) |
| 3. Design | architect | approved FR | SPEC + TC rows + traceability row | `spec-to-tests` |
| 4. Build | developer | SPEC, TCs | code + automated tests, commits citing IDs | (none) |
| 5. Verify | tester / reviewer | code, TCs | verify report, status → Verified | `verify` |
| 6. Hand off | any | finished step | handoff note, TODO.md updated | `handoff` |

- Rules for IDs, links, status and change control are in [requirements/REQUIREMENT_RULES.md](requirements/REQUIREMENT_RULES.md).
- Roles and what each may edit are in [agents/ROLES.md](agents/ROLES.md).
- Small projects can collapse roles: one agent may play all of them, but must still produce each artifact.

## Fast lane (bugs and chores)

For a `BUG-###` or `CHORE-###`, you can skip BRD, PRD and SPEC:
1. Add a row to `TODO.md`.
2. Write a failing test for the bug.
3. Fix the bug.
4. Commit with the ID in the message.
5. Add a DONE.md entry.

If the fix changes approved behaviour, it is not a bug. Raise a change request instead.
