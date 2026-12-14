# Verify Report: SPEC-001 authentication, sessions, profile, roles (2026-12-14)

> **Requirements covered:** FR-001, FR-002, FR-019, FR-025, NFR-001 (role level), NFR-004, NFR-005 — TC-001 to TC-036
> **Commit / branch:** `main`, working tree on top of `1f54575`; committed as the CHORE-006 implementation commit
> **Verified by:** Claude (Opus 5.5), tester role

---

## 1. Commands Run

```text
python3 -m unittest discover -s .claude/hooks -p "test_*.py"
python3 -m unittest discover -s .codex/hooks -p "test_*.py"
python3 .claude/hooks/trace_check.py
cd apps/api && ./mvnw -B clean verify
cd apps/web && npm run lint && npm run typecheck && npx vitest run --reporter=verbose
docker compose up -d --build api web        # containers rebuilt from the verified code
cd apps/web && npm run test:e2e             # standalone web build -> API container on :8080
```

## 2. Results

API totals: `Tests run: 25, Failures: 0, Errors: 0` (unit) and `Tests run: 41, Failures: 0, Errors: 0` (integration), `BUILD SUCCESS`. Web unit: `Test Files 9 passed (9)`, `Tests 40 passed (40)`. E2E: `10 passed (15.2s)` (desktop and mobile Chromium). Lint and typecheck exit 0.

| TC ID | Requirement | Result | Evidence (test) |
|---|---|---|---|
| TC-001 | FR-001 | Pass | `RegistrationIT.registersCustomerAndSignsIn` |
| TC-002 | FR-001 | Pass | `RegistrationIT.rejectsDuplicateEmailIgnoringCaseAndSpaces` |
| TC-003 | FR-001, NFR-005 | Pass | `RegistrationIT.rejectsInvalidFieldsWithFieldErrors`, `rejectsPasswordOverSeventyTwoBytes` |
| TC-004 | NFR-004 | Pass | `RegistrationIT.storesOnlyBcryptHash` (hash prefix `$2a$12$`) |
| TC-005 | FR-001, NFR-004 | Pass | `LoginIT.signsInWithEmailInAnyCase` |
| TC-006 | FR-001 | Pass | `LoginIT.wrongPasswordAndUnknownEmailAreIndistinguishable` |
| TC-007 | FR-001 | Pass | `LoginIT.suspendedAccountIsDeniedOnlyAfterCorrectPassword` |
| TC-008 | FR-001 | Pass | `LoginIT.sixthAttemptInWindowIsRateLimited`; `FixedWindowRateLimiterTest` (2 tests) |
| TC-009 | FR-001 | Pass | `PasswordPolicyTest` (8 tests) |
| TC-010 | FR-001 | Pass | `EmailAddressTest` (13 tests) |
| TC-011 | FR-019 | Pass | `RegistrationIT.registersRestaurantOwner` |
| TC-012 | FR-019 | Pass | `RegistrationIT.cannotSelfRegisterAsAdmin` |
| TC-013 | FR-019 | Pass | `AdminBootstrapIT.createsOneAdministratorFromConfigurationAndIsIdempotent` |
| TC-014 | FR-025, NFR-004 | Pass | `RefreshTokenIT.refreshIssuesNewAccessTokenAndRotatesCookie` |
| TC-015 | FR-025 | Pass | `RefreshTokenIT.reusingRotatedTokenRevokesWholeSession` |
| TC-016 | FR-025 | Pass | `ConcurrentRefreshIT.sameTokenRefreshedConcurrentlySucceedsExactlyOnce` (8 parallel requests, one 200) |
| TC-017 | FR-025 | Pass | `RefreshTokenIT.missingUnknownOrExpiredTokenIsRejected` |
| TC-018 | FR-025 | Pass | `RefreshTokenIT.logoutClearsCookieAndRevokesSession` |
| TC-019 | NFR-004 | Pass | `RefreshTokenIT.cookieEndpointsRequireCsrfHeader` |
| TC-020 | FR-025 | Pass | `RefreshTokenIT.suspendedUserCannotRefresh` |
| TC-021 | FR-002 | Pass | `ProfileIT.returnsOwnProfileAndRequiresAuthentication` |
| TC-022 | FR-002 | Pass | `ProfileIT.updatesPermittedFields` |
| TC-023 | FR-002 | Pass | `ProfileIT.privilegedFieldsAndOtherUsersCannotBeChanged` |
| TC-024 | NFR-001 | Pass | `AuthorizationIT.onlyAdminsPassAdminRoutes` |
| TC-025 | NFR-001 | Pass | `AuthorizationIT.onlyOwnersPassOwnerRoutes` |
| TC-026 | NFR-004 | Pass | `AuthorizationIT.forgedWrongIssuerAndExpiredTokensAreRejected` (tampered, wrong issuer, expired, other key) |
| TC-027 | NFR-004 | Pass | `AccessTokenServiceTest` (2 tests) |
| TC-028 | NFR-004 | Pass | `RefreshTokenIT.storesOnlySha256OfRefreshToken` |
| TC-029 | NFR-005 | Pass | `ErrorFormatIT` (5 tests: 404, malformed JSON, 405, forced 500, validation) |
| TC-030 | FR-025 | Pass | `session.test.ts > refreshSession (TC-030)` (4 tests) |
| TC-031 | FR-025 | Pass | `client.test.ts > apiFetch (TC-031)` (5 tests) |
| TC-032 | NFR-001 | Pass | `RequireRole.test.tsx > RequireRole (TC-032)` (5 tests) |
| TC-033 | FR-001, NFR-006 | Pass | `LoginForm.test.tsx` (3 tests); e2e `TC-033: wrong password shows an accessible error` (desktop, mobile) |
| TC-034 | FR-001, FR-025 | Pass | e2e `TC-034: customer registers, stays signed in after reload, and signs out` (desktop, mobile) |
| TC-035 | FR-019, NFR-001 | Pass | e2e `TC-035: owner reaches the owner area but not the admin area` (desktop, mobile) |
| TC-036 | FR-001 | Pass | `LoginIT.perAccountLimitCannotBeBypassedByRotatingForwardedFor` |

Additional checks run this session against the Compose containers (`curl` through `http://localhost:3000`): register `201` with `rb_refresh` cookie set through the Next.js proxy; refresh `200`. Not run: manual screen-reader review (NFR-006 is not in this SPEC's scope beyond TC-033).

## 3. Traceability Check

```text
[guard:trace_check] OK
```

Guard self-tests: `Ran 22 tests` / `OK` in both `.claude/hooks` and `.codex/hooks`.

## 4. Issues Found

- **BUG-001 (open, blocked on audit D-017):** the Next.js rewrite proxy forwards a client-supplied `X-Forwarded-For` unchanged and adds none otherwise. Observed: API log `Login failed ip=203.0.113.9` for a request to `:3000` carrying that header, and `ip=172.25.0.4` (the web container) without it. Per-IP limits are therefore spoofable or shared. Mitigation implemented and tested: per-account login limit (TC-036). Full fix needs an edge proxy (Phase 9).
- Found and fixed during implementation, covered by tests above: sign-out from a protected page redirected to `/login?next=…` instead of `/` (race between guard and header; fixed with `signingOut` state, tested by TC-032 and TC-034).
- One API test run failed at startup with `Could not connect to Ryuk` (Testcontainers reaper, Docker socket broken pipe); the identical rerun passed. Not a product defect.

## 5. Verdict

- [x] **Verified:** all 36 linked TCs pass and trace_check is green. Matrix rows for FR-001, FR-002, FR-019, FR-025, NFR-001, NFR-004, NFR-005 set to `Verified`. FRD statuses stay `Approved` until the project owner sets them to `Verified`. NFR-001's restaurant-level part is specified in a later SPEC.
- [ ] **Not verified**
