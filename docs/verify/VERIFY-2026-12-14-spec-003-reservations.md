# Verify Report: SPEC-003 tables, availability and reservations (2026-12-14)

> **Requirements covered:** FR-004 (`partySize` filter), FR-005 (`booking` block), FR-006, FR-007 (time-zone lock), FR-008, FR-009, FR-010, FR-011, FR-012, FR-013, FR-014, NFR-001, NFR-002, NFR-003, NFR-005, NFR-008
> **Commit / branch:** `main`, CHORE-008 commit (parent `c67d8d9`)
> **Verified by:** Claude (Opus 5.5)

---

## 1. Commands Run

All commands were run from the repository root on macOS with Docker running, unless a `cd` is shown.

```text
cd apps/api && ./mvnw -B verify
cd apps/api && ./mvnw -B verify -Dtest=NoSuchTest -Dsurefire.failIfNoSpecifiedTests=false \
    -Dit.test='ConcurrentBookingIT,IdempotentBookingIT,ConcurrentTransitionIT'      # repeated, see §4
python3 -m unittest discover -s .claude/hooks -p "test_*.py"
python3 -m unittest discover -s .codex/hooks -p "test_*.py"
python3 .claude/hooks/trace_check.py
docker compose up -d --build api web
cd apps/web && npm run lint && npm run typecheck && npm test
cd apps/web && npm run test:e2e        # against the rebuilt compose db + api
python3 -I <scratchpad>/smoke.py .env  # HTTP smoke test of the booking flow on :8080, §2.2
```

Output observed (final runs, after the fixes in §4):

```text
./mvnw -B verify
[INFO] Tests run: 93, Failures: 0, Errors: 0, Skipped: 0      (surefire, unit; was 79, +14 SlotCalculatorTest/TableAllocatorTest)
[INFO] Tests run: 96, Failures: 0, Errors: 0, Skipped: 0      (failsafe, integration, PostgreSQL 18 Testcontainers; was 70, +26 booking ITs)
[INFO] BUILD SUCCESS
[INFO] Total time:  01:35 min

guard tests (.claude/hooks): Ran 22 tests ... OK
guard tests (.codex/hooks):  Ran 22 tests ... OK
trace_check:                 [guard:trace_check] OK
compose:                     api=healthy db=healthy web=healthy; flyway_schema_history 1..4 success=t
web lint: exit 0   typecheck: exit 0   vitest: Test Files 9 passed (9), Tests 40 passed (40)   playwright: 10 passed (22.5s)
```

## 2. Results

### 2.1 Test cases

Evidence comes from the surefire/failsafe XML reports of the final full `./mvnw -B verify` run.

| TC ID | Requirement | Result | Evidence (test, time in s) |
|-------|-------------|--------|------|
| TC-053 | FR-005 | Pass | `PublicDetailIT.publicDetailContainsProfileLocationHoursImagesAndNoPrivateData` pass (0.559) |
| TC-070 | FR-008, NFR-005 | Pass | `BookingSettingsIT.ownerReadsDefaultsAndReplacesSettingsWithValidation` pass (1.438) |
| TC-071 | FR-009, NFR-005 | Pass | `TableIT.ownerManagesTablesWithValidation` pass (1.331) |
| TC-072 | FR-009 | Pass | `TableIT.deactivatingKeepsReservationsAndUsedTablesCannotBeDeleted` pass (0.774) |
| TC-073 | FR-008, FR-010 | Pass | `SlotCalculatorTest`: 9/9 pass |
| TC-074 | NFR-003 | Pass | `SlotCalculatorTest`: 9/9 pass |
| TC-075 | FR-010 | Pass | `TableAllocatorTest`: 5/5 pass |
| TC-076 | FR-010 | Pass | `AvailabilityIT.fullyReservedSlotsAreNotOfferedAndCancellationFreesThem` pass (1.084) |
| TC-077 | FR-010, NFR-005 | Pass | `AvailabilityIT.invalidQueriesAreRejectedAndNonPublicRestaurantsAreNotFound` pass (0.751) |
| TC-078 | FR-011 | Pass | `ReservationCreateIT.customerBooksAnOfferedSlotAndGetsTheSmallestFittingTable` pass (1.274) |
| TC-079 | FR-011, NFR-005 | Pass | `ReservationCreateIT.slotsThatAreNotOfferedInvalidInputAndWrongRolesAreRejected` pass (1.123) |
| TC-080 | FR-011, NFR-002 | Pass | `ConcurrentBookingIT.simultaneousRequestsForTheLastTableHaveExactlyOneWinner` pass (2.627) |
| TC-081 | NFR-002 | Pass | `ConcurrentBookingIT.concurrentBookingsAcrossTablesAndOverlappingStartsNeverOverbook` pass (3.165) |
| TC-082 | NFR-002 | Pass | `ReservationConstraintIT.theDatabaseRejectsOverlappingAllocationOnItsOwn` pass (0.91) |
| TC-083 | FR-011 | Pass | `IdempotentBookingIT.idempotencyKeyReplaysTheOriginalReservation` pass (1.486) |
| TC-084 | FR-011 | Pass | `ReservationCreateIT.overlappingOwnReservationsAndTheUpcomingLimitAreEnforced` pass (1.33) |
| TC-085 | FR-012 | Pass | `CustomerReservationIT.customerListsUpcomingAndPastReservations` pass (0.82) |
| TC-086 | FR-012, NFR-001 | Pass | `CustomerReservationIT.customersCannotSeeOrCancelEachOthersReservations` pass (1.101) |
| TC-087 | FR-013 | Pass | `CancellationIT.customerCancelsBeforeTheCutoffAndRepeatIsANoOp` pass (0.724) |
| TC-088 | FR-013 | Pass | `CancellationIT.cancellationInsideTheCutoffOrFromAFinalStateIsRefused` pass (0.621) |
| TC-089 | FR-014 | Pass | `OwnerReservationIT.ownerListsReservationsByLocalDateAndStatus` pass (1.139) |
| TC-090 | FR-014, FR-006, NFR-001 | Pass | `OwnerReservationIT.ownersSeeAndChangeOnlyTheirOwnRestaurantsReservations` pass (1.841) |
| TC-091 | FR-014 | Pass | `OwnerReservationIT.ownerTransitionsFollowTheLifecycle` pass (1.225) |
| TC-092 | FR-014, NFR-005 | Pass | `OwnerReservationIT.invalidListParametersAreRejected` pass (0.419) |
| TC-093 | NFR-003 | Pass | `TimeZoneIT.instantsAreUtcAndLocalDatesFollowTheRestaurantZone` pass (0.75) |
| TC-094 | NFR-003 | Pass | `TimeZoneIT.availabilityOnADaylightSavingTransitionDateIsConsistent` pass (0.857) |
| TC-095 | FR-007, NFR-003 | Pass | `TimeZoneIT.timeZoneCannotChangeWhileUpcomingReservationsExist` pass (0.836) |
| TC-096 | FR-004 | Pass | `PartySizeFilterIT.partySizeFilterAndPublicBookingInfo` pass (1.644) |
| TC-097 | FR-005 | Pass | `PartySizeFilterIT.partySizeFilterAndPublicBookingInfo` pass (1.644) |
| TC-098 | NFR-008 | Pass | `BookingAuditIT.operatorActionsAreAuditedWithoutGuestData` pass (0.799) |
| TC-099 | FR-014, NFR-002 | Pass | `ConcurrentTransitionIT.concurrentConflictingTransitionsHaveOneWinner` pass (0.778) |

Notes:
- TC-053 was updated as SPEC-003 §2.10 requires: the exact key set of public detail now includes `booking`.
- TC-094 picks the next America/New_York transition after today. In this run that was 2027-03-14 (spring forward, a gap). The fall-back branch of the test was not exercised on this date. TC-074 (unit) covers both the gap and the overlap with fixed dates.
- All other Phase 1–3 tests (TC-001–TC-069) ran in the same suite and passed.

### 2.2 Smoke test against the running stack

A script drove the API on `:8080` of the rebuilt compose stack. It used the bootstrap admin from `.env`, which is not printed, and new `@example.com` users. Output, trimmed:

```text
submit 200 approve 200
GET booking-settings 200 {'slotIntervalMinutes': 15, 'durationMinutes': 90, 'bufferMinutes': 0, 'horizonDays': 60, 'minLeadMinutes': 60, 'partySizeMin': 1, 'partySizeMax': 20, 'customerCancelCutoffMinutes': 120}
POST table 201 {... 'label': 'T1', 'minCapacity': 1, 'capacity': 4, 'area': None, 'active': True ...}
public detail booking 200 {'partySizeMin': 1, 'partySizeMax': 20, 'horizonDays': 60, 'slotIntervalMinutes': 15, 'durationMinutes': 90, 'customerCancelCutoffMinutes': 120, 'bookable': True}
availability 200 Asia/Phnom_Penh 43 slots, first {'time': '10:00', 'startsAt': '2026-12-16T03:00:00Z'} last 20:30
book 201 {... 'reference': 'KRV77HWV', 'status': 'CONFIRMED', 'startsAt': '2026-12-16T12:00:00Z', 'endsAt': '2026-12-16T13:30:00Z', 'localDate': '2026-12-16', 'localTime': '19:00', ... 'cancellationDeadline': '2026-12-16T10:00:00Z' ...}
replay 200
second booking same slot SLOT_UNAVAILABLE
owner list 200 1 {'name': 'Smoke Customer', 'phone': None} T1
tz change locked TIME_ZONE_LOCKED
cancel 200 CANCELLED CUSTOMER
my past 200 ['CANCELLED']
filter partySize=4 ['Smoke Bistro e1dfe6'] partySize=5 []
```

The web UI has no booking screens yet; they come in Phases 5–7 (CHORE-009). The e2e suite covers the existing auth pages only.

## 3. Traceability Check

```text
$ python3 .claude/hooks/trace_check.py
[guard:trace_check] OK
```

Traceability rows set to `Verified`: every TC linked to each of these rows is `Pass` in TEST-PLAN.
- FR-004, FR-006, FR-008, FR-009, FR-010, FR-011, FR-012, FR-013, FR-014
- NFR-001, NFR-002, NFR-003, NFR-005, NFR-008

The FRD statuses are protected, so the owner sets them.

## 4. Issues Found

The first runs did not pass. Each problem was fixed and the affected tests were run again:

1. **Test compile errors.** `Map<?, ?>` response maps did not accept `String` keys in `containsEntry`. Fixed by typing them `Map<String, Object>`.
2. **V4 migration failed to apply.** The output was `ERROR: check constraint "reservations_cancelled_by_check" already exists` (SQLState 42710). The explicit table check had the same name that PostgreSQL generates for the column-level `CHECK` on `cancelled_by`, so every IT context failed to start. The explicit check was renamed to `reservations_cancellation_consistency`. V4 had not been applied anywhere: the local database was at version 3.
3. **Deadlock returned 500 (product defect, found by TC-081).** Three repeated runs of the concurrency tests gave 1 pass and 2 failures. In the failures, losing requests returned `500 INTERNAL_ERROR` instead of `409`. The server log showed `PessimisticLockingFailureException ... ERROR: deadlock detected` from `ReservationRepository.insert`. Two concurrent inserts that conflict under the exclusion constraint can deadlock (`40P01`). Even in the failing runs, no table was overbooked: the duplicate-allocation query returned 0, and only the status code was wrong.
   - **Fix:** `ReservationService` retries `40P01` within the existing 5-attempt limit, after a random 5–50 ms pause. Each retry is logged at INFO.
   - **Result:** after the fix, the concurrency classes passed 5 of 5 and then 3 of 3 runs. The logs showed 4–8 `23P01` retries and 0–39 `40P01` retries per run, so both paths were exercised. The final full run passed.
   - **Docs:** SPEC-003 §2.6 and §10 record the fix.

No open bugs remain from this verification, so no BUG rows were added.

## 5. Verdict

- [x] **Verified:** TC-053 and TC-070–TC-099 pass; the API, web, e2e, guard and trace checks pass; the traceability rows listed in §3 are set to `Verified`. Nothing was deployed.
- [ ] **Not verified**
