# Verify Report: SPEC-010 owner-entered bookings (2026-12-16)

> **Requirements covered:** FR-034 (with NFR-001, NFR-002, NFR-003, NFR-005, NFR-006, NFR-008, NFR-009 checks for the new path; NFR-007 re-measured)
> **Commit / branch:** `main`, the CHORE-040 commit (parent `590a83e`)
> **Verified by:** Claude (Opus 5.5)

---

## 1. Commands Run

```text
cd apps/api && ./mvnw verify -Dopenapi.update=true -Dit.test=OpenApiIT -Dtest=NoSuchTest -Dsurefire.failIfNoSpecifiedTests=false
    # regenerated docs/api/openapi.json; the run failed only on the operation count (76 → 77), then OpenApiIT was updated
cd apps/api && ./mvnw verify                                         # unit 101 passed, integration 156 passed, BUILD SUCCESS
cd apps/web && npx vitest run src/lib/i18n/format.test.ts            # 8 passed
cd apps/web && npx vitest run src/components/owner/OwnerBookingForm.test.tsx   # 5 passed
cd apps/web && npm test                                              # 40 files, 235 passed (includes contract.test.ts)
cd apps/web && npm run lint                                          # exit 0
cd apps/web && npm run typecheck                                     # exit 0
docker compose -p restaurant-booking-e2efresh -f compose.yaml -f compose.e2e.yaml up -d --build --wait db api
cd apps/web && npx playwright test -g "TC-234|TC-235" --repeat-each=3   # 18 passed (after the test fixes in §4)
cd apps/web && npm run test:e2e                                      # 178 passed, 2 skipped (4.5 min)
docker compose -p restaurant-booking-e2efresh -f compose.yaml -f compose.e2e.yaml down -v
./perf/run.sh                                                        # NFR-007, see §2
python .claude/hooks/trace_check.py                                  # [guard:trace_check] OK
python -m unittest discover -s .claude/hooks -p "test_*.py"          # Ran 22 tests, OK
```

The full e2e run builds the production web app through the Playwright web server, so the build passed too. The demo stack was stopped for the e2e and load runs and restarted afterwards.

## 2. Results

| TC ID | Requirement | Result | Evidence (log line, screenshot, test name) |
|-------|-------------|--------|---------------------------------------------|
| TC-221 | FR-034 | Pass | `OwnerBookingIT` in the full `./mvnw verify` (156 integration tests, 0 failures) |
| TC-222 | FR-034 | Pass | `OwnerBookingIT`: after the owner books the only 4-seat table, 19:00 is not offered and the online booking gets `409 SLOT_UNAVAILABLE` |
| TC-223 | FR-034, NFR-002 | Pass | `ConcurrentBookingIT` TC-223: 5 rounds of 3 online and 3 owner calls, exactly one `201` each round, no overlapping rows |
| TC-224 | FR-034, NFR-001 | Pass | `OwnerBookingIT` TC-224 and the new `POST …/reservations` row in `AuthorizationMatrixIT` (another owner `404`, customer `403`, no token `401`) |
| TC-225 | FR-034 | Pass | `OwnerBookingIT` TC-225 |
| TC-226 | FR-034, NFR-003 | Pass | `OwnerBookingRulesTest` (5 tests) and `OwnerBookingIT` TC-226 |
| TC-227 | FR-034, NFR-005 | Pass | `OwnerBookingIT` TC-227 |
| TC-228 | FR-034 | Pass | `OwnerBookingIT` TC-228: replay returns the first booking (`200`); different body `422 IDEMPOTENCY_KEY_REUSED` |
| TC-229 | FR-034 | Pass | `OwnerBookingIT` TC-229: `409 RESTAURANT_NOT_PUBLISHED` |
| TC-230 | FR-034, NFR-008 | Pass | `OwnerBookingIT` TC-230: `RESERVATION_CREATED` with details `{source, partySize}` only |
| TC-231 | FR-034, FR-031 | Pass | `OwnerBookingIT` TC-231 |
| TC-232 | FR-034 | Pass | `MigrationIT` V6 → V7: existing rows `ONLINE`; an `ONLINE` row without a customer and a `PHONE` row with one are refused by `reservations_source_*` |
| TC-233 | FR-034 | Pass | `src/components/owner/OwnerBookingForm.test.tsx`, 5 tests: fitting active tables only, a table that no longer fits is cleared, Walk-in fills 2027-01-16 18:42 for Phnom Penh, the body matches SPEC-010 §3 (`startsAt` `2027-01-20T12:07:00.000Z`), the same key on a repeated save, API field errors on fields, `SLOT_UNAVAILABLE` as a notice |
| TC-234 | FR-034 | Pass | `✓ … TC-234: the owner records a walk-in, it is labelled, and customers are no longer offered that time`, desktop and mobile; 19:00 offered for 3 before, not after |
| TC-235 | FR-034, NFR-006, NFR-009 | Pass | `✓ … TC-235: the owner booking form has no detectable WCAG violations, reflows and links its errors (en)` and `(km)`, desktop and mobile |

NFR-007 on the throwaway stack (same machine as the 2026-12-14 report; 50 users, 1 minute warm-up, 5 minutes measured, then the booking scenario):

| Requests | Count | p50 | p95 | p99 | Failed | Target |
|---|---|---|---|---|---|---|
| Search | 7427 | 7.28 ms | 23 ms | 59.82 ms | 0 | p95 < 300 ms |
| Availability | 7425 | 7.2 ms | 24.99 ms | 70.29 ms | 0 | p95 < 300 ms |

`checks_succeeded 100.00% 18596 out of 18596`, including `✓ booked`. The figures match the earlier run (22.64 ms and 24.78 ms p95), so the shared booking helper did not slow the customer path.

## 3. Traceability Check

```text
[guard:trace_check] OK
```

## 4. Issues Found

- **Fixed during the work:** an owner of another restaurant who sent an invalid body got `400` instead of `404` (`AuthorizationMatrixIT`). The tenant check now runs before validation; SPEC-010 §2.2 was reordered to match.
- **Test fixes:**
  - TC-234 first used `page.getByRole("status")`, which matched two regions while the form was open. It now waits for the form to close and looks in `main`.
  - In the first two TC-234 runs the form was still busy 5 s after Save. Traced runs afterwards showed the request finishing in about 30 to 60 ms, and 18 repeated runs plus the full run passed. The first slow runs were not reproduced; the cause is not known.
  - TC-235's second axe scan flagged `target-size` on the "back" link, which focus scrolling had put under the sticky header. The test now scrolls to the top before that scan. The focused field itself stays clear of the header because of `scroll-padding-top`.
- The new Khmer text joins the native-speaker review (CHORE-013).

## 5. Verdict

- [x] **Verified:** TC-221 to TC-235 pass; the matrix row for FR-034 is `Verified`. The FRD status is for the owner to set.
- [ ] **Not verified**
