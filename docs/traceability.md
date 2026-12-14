# Traceability Matrix

> One row per FR/NFR. Keep the header and column order unchanged for `trace_check.py`. `Draft` and `Approved-Unspecified` rows do not need SPEC/TC yet (see `docs/requirements/REQUIREMENT_RULES.md` §4).

| Requirement | PRD | BR | SPEC | TC | Status |
|-------------|-----|----|------|----|--------|
| FR-001 | PRD-001 | BR-002, BR-005 | SPEC-001 | TC-001, TC-002, TC-003, TC-005, TC-006, TC-007, TC-008, TC-009, TC-010, TC-033, TC-034, TC-036 | Verified |
| FR-002 | PRD-001 | BR-005 | SPEC-001 | TC-021, TC-022, TC-023 | Verified |
| FR-003 | PRD-002 | BR-001 | SPEC-002 | TC-039, TC-050, TC-051 | Verified |
| FR-004 | PRD-002 | BR-001 | SPEC-002 | TC-049, TC-051, TC-052 | Approved |
| FR-005 | PRD-003 | BR-001 | SPEC-002 | TC-053, TC-054, TC-060 | Verified |
| FR-006 | PRD-006, PRD-007 | BR-003 | SPEC-002 | TC-045, TC-046 | Approved |
| FR-007 | PRD-006 | BR-003 | SPEC-002 | TC-043, TC-044, TC-058 | Verified |
| FR-008 | PRD-006 | BR-003 | SPEC-002 | TC-055, TC-056, TC-057 | Approved |
| FR-009 | PRD-006 | BR-003 | - | - | Approved-Unspecified |
| FR-010 | PRD-004 | BR-002 | - | - | Approved-Unspecified |
| FR-011 | PRD-005 | BR-002, BR-005 | - | - | Approved-Unspecified |
| FR-012 | PRD-005 | BR-002 | - | - | Approved-Unspecified |
| FR-013 | PRD-005 | BR-002 | - | - | Approved-Unspecified |
| FR-014 | PRD-007 | BR-003 | - | - | Approved-Unspecified |
| FR-015 | PRD-008 | BR-004, BR-005 | - | - | Approved-Unspecified |
| FR-016 | PRD-009 | BR-002 | - | - | Draft |
| FR-017 | PRD-010 | BR-001 | - | - | Draft |
| FR-018 | PRD-011 | BR-003, BR-001 | SPEC-002 | TC-059, TC-060, TC-061 | Verified |
| FR-019 | PRD-012, PRD-001 | BR-003, BR-004 | SPEC-001 | TC-011, TC-012, TC-013, TC-035 | Verified |
| FR-020 | PRD-012, PRD-008 | BR-003, BR-004 | SPEC-002 | TC-037, TC-038, TC-039, TC-040, TC-041, TC-042 | Verified |
| FR-021 | PRD-006, PRD-003 | BR-003, BR-001 | SPEC-002 | TC-063, TC-064, TC-065, TC-066, TC-067, TC-069 | Verified |
| FR-022 | PRD-002, PRD-006 | BR-001, BR-003 | SPEC-002 | TC-047, TC-048, TC-049 | Verified |
| FR-023 | PRD-013 | BR-003 | - | - | Approved-Unspecified |
| FR-024 | PRD-014 | BR-004 | - | - | Approved-Unspecified |
| FR-025 | PRD-001 | BR-002, BR-005 | SPEC-001 | TC-014, TC-015, TC-016, TC-017, TC-018, TC-020, TC-030, TC-031, TC-034 | Verified |
| NFR-001 | PRD-006, PRD-007, PRD-008 | BR-003, BR-004, BR-005 | SPEC-001, SPEC-002 | TC-024, TC-025, TC-032, TC-035, TC-041, TC-045, TC-046 | Approved |
| NFR-002 | PRD-004, PRD-005 | BR-002 | - | - | Approved-Unspecified |
| NFR-003 | PRD-004, PRD-005, PRD-006 | BR-002, BR-003 | - | - | Approved-Unspecified |
| NFR-004 | PRD-001 | BR-005 | SPEC-001 | TC-004, TC-014, TC-019, TC-026, TC-027, TC-028 | Verified |
| NFR-005 | PRD-001, PRD-002, PRD-005, PRD-006, PRD-007, PRD-008 | BR-005 | SPEC-001, SPEC-002 | TC-003, TC-029, TC-044, TC-051, TC-055 | Approved |
| NFR-006 | PRD-002, PRD-003, PRD-004, PRD-005 | BR-001, BR-002 | - | - | Approved-Unspecified |
| NFR-007 | PRD-002, PRD-004, PRD-005 | BR-001, BR-002 | - | - | Approved-Unspecified |
| NFR-008 | PRD-006, PRD-007, PRD-008 | BR-003, BR-004, BR-005 | SPEC-002 | TC-068 | Approved |
| NFR-009 | PRD-015 | BR-001, BR-002 | - | - | Approved-Unspecified |
| NFR-010 | PRD-011 | BR-003 | SPEC-002 | TC-061, TC-062 | Verified |

## Notes on partly specified rows

- FR-008: SPEC-002 covers opening hours and exceptions only. Booking rules (D-002) and evaluating hours for availability are added by the Phase 4 SPEC; do not mark FR-008 Verified before then.
- FR-004: SPEC-002 search and filters are verified (TC-049, TC-051, TC-052); the `partySize` filter of D-013 comes with the Phase 4 SPEC, so FR-004 stays Approved until then.
- FR-006, NFR-008: verified for restaurant, menu, image and hours endpoints (TC-045, TC-046, TC-068). Reservation endpoints (Phase 4) add owner-isolation and audit cases, so both stay Approved until then.
- NFR-001, NFR-005: cross-cutting. Each phase adds tenant-isolation and input-validation TCs for its new endpoints. Owner decision 2026-12-14: they stay Approved until the restaurant and reservation endpoints are verified (Phases 3–4).
