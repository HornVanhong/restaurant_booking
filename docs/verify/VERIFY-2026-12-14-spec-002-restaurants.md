# Verify Report: SPEC-002 restaurant management and discovery (2026-12-14)

> **Requirements covered:** FR-003, FR-004, FR-005, FR-006, FR-007, FR-008 (weekly hours and exceptions), FR-018, FR-020, FR-021, FR-022, NFR-001, NFR-005, NFR-008, NFR-010; BUG-002
> **Commit / branch:** `main`, CHORE-007 commit (parent `34c51ef`)
> **Verified by:** Claude (Opus 5.5)

---

## 1. Commands Run

All commands were run from the repository root on macOS with Docker running, unless a `cd` is shown.

```text
cd apps/api && ./mvnw -B verify
python3 -m unittest discover -s .claude/hooks -p "test_*.py"
python3 -m unittest discover -s .codex/hooks -p "test_*.py"
python3 .claude/hooks/trace_check.py
docker compose config --quiet
docker compose up -d --build api web
cd apps/web && npm run lint && npm run typecheck && npm test
cd apps/web && npm run test:e2e        # against the rebuilt compose db + api
```

Output observed:

```text
./mvnw -B verify
[INFO] Tests run: 79, Failures: 0, Errors: 0, Skipped: 0      (surefire, unit)
[INFO] Tests run: 70, Failures: 0, Errors: 0, Skipped: 0      (failsafe, integration, PostgreSQL 18 Testcontainers)
[INFO] BUILD SUCCESS

guard tests (.claude/hooks): Ran 22 tests ... OK
guard tests (.codex/hooks):  OK
trace_check:                 [guard:trace_check] OK
compose:                     api=healthy db=healthy web=healthy
web lint: exit 0   typecheck: exit 0   vitest: Tests 40 passed (40)   playwright: 10 passed (22.3s)
```

The first full run did not pass. Earlier runs failed in three ways:
- Test helpers did not compile (generic types).
- Every restaurant create returned 400 (see §4, BUG-002).
- `MultipartBodyBuilder` raised `NoClassDefFoundError: org/reactivestreams/Publisher` in the test client.

Also, `AuthorizationIT.onlyOwnersPassOwnerRoutes` expected 404 for `GET /api/v1/owner/restaurants`. That expectation is now wrong because the route exists, and the test now expects 200. The results above come from the final run after these fixes.

### Smoke test of the rebuilt Compose stack (through the web proxy at :3000)

```text
admin login 200 · cuisine 201 · owner register 201 · create restaurant 201 · hours 200
upload 201 · upload html-as-jpg 415 (UNSUPPORTED_MEDIA_TYPE) · submit 200
public detail before approval 404 · approve 200 · public list 200 (totalElements 1, cover "Front door") · public detail 200
media via :3000 200, bytes identical; content-type: image/png; x-content-type-options: nosniff;
cache-control: max-age=31536000, public, immutable
stored file in the media-data volume, owned by the non-root user: -rw-r--r-- 1 app app 72 ... <uuid>.png
```

## 2. Results

| TC ID | Requirement | Result | Evidence (log line, screenshot, test name) |
|-------|-------------|--------|---------------------------------------------|
| TC-037 | FR-020 | Pass | `OwnerRestaurantIT.ownerCreatesDraftRestaurantThatTheyOwn` |
| TC-038 | FR-020 | Pass | `ModerationIT.onlyApprovedRestaurantsArePublicThroughTheLifecycle` |
| TC-039 | FR-020, FR-003 | Pass | `ModerationIT.invalidTransitionsAreRefusedAndRejectedRestaurantsCanBeResubmitted` |
| TC-040 | FR-020 | Pass | `ModerationIT.incompleteRestaurantCannotBeSubmitted` |
| TC-041 | FR-020, NFR-001 | Pass | `ModerationIT.onlyAdministratorsModerateAndAdministratorsHaveNoOwnerAccess` |
| TC-042 | FR-020 | Pass | `ConcurrentModerationIT.concurrentApproveAndRejectHaveExactlyOneWinner` |
| TC-043 | FR-007 | Pass | `OwnerRestaurantIT.ownerEditsAnApprovedRestaurantAndThePublicProfileShowsIt` |
| TC-044 | FR-007, NFR-005 | Pass | `OwnerRestaurantIT.invalidProfileInputIsRejectedAndNothingChanges` |
| TC-045 | FR-006, NFR-001 | Pass | `TenantIsolationIT.ownerCannotReadOrChangeAnotherOwnersRestaurant` |
| TC-046 | FR-006, NFR-001 | Pass | `TenantIsolationIT.ownersListOnlyTheirOwnRestaurants` |
| TC-047 | FR-022 | Pass | `CuisineIT.administratorsManageCuisines` |
| TC-048 | FR-022 | Pass | `CuisineIT.ownersAssignOnlyExistingCuisinesAndAtMostFive` |
| TC-049 | FR-022, FR-004 | Pass | `PublicDiscoveryIT.onlyApprovedRestaurantsAreListedWithPaginationAndSorting` |
| TC-050 | FR-003 | Pass | `PublicDiscoveryIT.cuisineFilterReturnsOnlyPublicRestaurantsWithThatCuisine` |
| TC-051 | FR-003, FR-004, NFR-005 | Pass | `PublicDiscoveryIT.searchAndFiltersReturnOnlyMatchingPublicRestaurants` |
| TC-052 | FR-004 | Pass | `PublicDiscoveryIT.invalidPaginationSortFilterOrUnknownParametersAreRejected` |
| TC-053 | FR-005 | Pass | `PublicDetailIT.publicDetailContainsProfileLocationHoursImagesAndNoPrivateData` |
| TC-054 | FR-005 | Pass | `PublicDetailIT.nonPublicAndUnknownRestaurantsGetTheSameNotFound` |
| TC-055 | FR-008, NFR-005 | Pass | `OpeningHoursIT.weeklyHoursAreValidatedIncludingOvernightAndWeekWrap` |
| TC-056 | FR-008 | Pass | `OpeningHoursIT.dateExceptionsCloseOrOverrideHoursAndUpcomingOnesArePublic` |
| TC-057 | FR-008 | Pass | `WeeklyHoursTest (6 tests)` |
| TC-058 | FR-007 | Pass | `SlugsAndTimeZonesTest (28 tests)` |
| TC-059 | FR-018 | Pass | `OwnerMenuIT.sectionsAndItemsAreCreatedUpdatedReorderedMovedAndDeleted` |
| TC-060 | FR-018 | Pass | `OwnerMenuIT.hiddenItemsAndSectionsAreNotPublic` |
| TC-061 | NFR-010, FR-018 | Pass | `MenuPriceIT.pricesAreExactDecimalsInUsdAndInvalidAmountsAreRejected` |
| TC-062 | NFR-010 | Pass | `MoneyTest (18 tests)` |
| TC-063 | FR-021 | Pass | `ImageUploadIT.jpegPngAndWebpAreStoredAndServedWithSafeHeaders` |
| TC-064 | FR-021 | Pass | `ImageUploadIT.filesThatAreNotSupportedImagesAreRejectedAndNothingIsStored` |
| TC-065 | FR-021 | Pass | `ImageUploadIT.sizeAndCountLimitsAndAltTextAreEnforced` |
| TC-066 | FR-021 | Pass | `ImageManagementIT.imagesAreReorderedCoverIsMaintainedAndRemovedFilesAreGone` |
| TC-067 | FR-021 | Pass | `ImageTypeDetectorTest (2 tests)` |
| TC-068 | NFR-008 | Pass | `AuditLogIT.sensitiveChangesAreAuditedWithoutPersonalDataInAnAppendOnlyLog` |
| TC-069 | FR-021 | Pass | `ConcurrentImageUploadIT.concurrentUploadsCannotExceedTheImageLimit` |

Regression: the Phase 1–2 tests TC-001..TC-036 all ran in the same suites and passed. TC-022 was extended for BUG-002.

## 3. Traceability Check

```text
[guard:trace_check] OK
```

Traceability status changes:
- Set to **Verified**: FR-003, FR-005, FR-007, FR-018, FR-020, FR-021, FR-022, NFR-010.
- Left **Approved**:
  - FR-004: the `partySize` filter (D-013) belongs to Phase 4.
  - FR-006 and NFR-008: reservation endpoints still need isolation and audit cases.
  - FR-008: table and reservation parts remain.
  - NFR-001 and NFR-005: the owner chose to keep these Approved until Phase 4.
- The FRD statuses are owner-controlled and were not changed.

## 4. Issues Found

- **BUG-002 (fixed in this change):** `PATCH /api/v1/me` without a `phone` property cleared the stored phone.
  - **Cause:** Jackson 3 fills an absent `Optional` record component with `Optional.empty()`, the same as JSON `null`.
  - **How it showed up:** the same record pattern in the new `RestaurantInput` turned every absent field into "clear". This made `name` look like an explicit null, so every create returned 400.
  - **Not caught earlier:** TC-022 always sent `phone` in its request.
  - **Fix:** `UpdateProfileRequest`, `RestaurantInput`, `SectionInput` and `ItemInput` are now classes with setters, which Jackson calls only for present properties.
  - **Regression test:** TC-022 now sends a PATCH without `phone` and checks that the phone is unchanged.
- **Not verified against the official source:** the 25 province codes and English names (`Province`) were written from knowledge of ISO 3166-2:KH and not checked against the ISO publication. This should be reviewed before launch.
- **Not tested here:** multi-instance deployment. Images are stored on one local disk volume (D-008, dev/test). A shared object store is needed before running more than one API instance (Phase 9).

## 5. Verdict

- [x] **Verified:** all linked TCs (TC-037..TC-069) pass; traceability statuses set as in §3
- [ ] **Not verified:** reasons above
