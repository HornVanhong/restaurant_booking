# Test Plan

> **Last Updated:** 2026-12-14
> Test cases will be added after requirements are approved and SPEC documents are written.

## 1. Strategy

| Level | Tool / framework | Command | Runs in CI |
|---|---|---|---|
| Frontend unit/component | Vitest + React Testing Library | `cd apps/web && npm test` | Yes |
| Backend unit (`*Test`) | JUnit 5 | `cd apps/api && ./mvnw test` | Yes |
| Backend integration (`*IT`) | JUnit 5 + Testcontainers (`postgres:18-alpine`) | `cd apps/api && ./mvnw verify` | Yes |
| API contract | OpenAPI validation / integration tests | TBD after API contract | Yes |
| End-to-end | Playwright (desktop + mobile Chromium, standalone production build) | `cd apps/web && npm run test:e2e` | Yes |
| Security | Dependency scanning + targeted authorization tests | TBD | Yes, where configured |
| Manual | Accessibility, responsive layout, booking operations checklist | See §4 | No |

## 2. Test Cases

Add a TC row only when its linked SPEC is created; keep `docs/traceability.md` in sync. Prioritize: tenant isolation, concurrent reservation creation, cancellation state transitions, time-zone boundaries, and role authorization.

| TC ID | Verifies (FR/NFR) | SPEC | Type | Steps / scenario | Expected | Automated at | Status |
|---|---|---|---|---|---|---|---|
| TC-001 | FR-001 | SPEC-001 | integration | Register a customer with valid data | 201; role CUSTOMER; access token; `rb_refresh` cookie HttpOnly, Secure, SameSite=Strict, Path=/api/v1/auth | `apps/api/src/test/java/com/restaurantbooking/api/identity/RegistrationIT` | Pass (2026-12-14) |
| TC-002 | FR-001 | SPEC-001 | integration | Register again with the same email in different case/with spaces | 409 EMAIL_ALREADY_REGISTERED; exactly one user row | `apps/api/src/test/java/com/restaurantbooking/api/identity/RegistrationIT` | Pass (2026-12-14) |
| TC-003 | FR-001, NFR-005 | SPEC-001 | integration | Register with bad email, 9-char password, 73-byte password, blank name | 400 VALIDATION_FAILED with `errors[].field` for each | `apps/api/src/test/java/com/restaurantbooking/api/identity/RegistrationIT` | Pass (2026-12-14) |
| TC-004 | NFR-004 | SPEC-001 | integration | Inspect stored user after registration | `password_hash` is BCrypt (`$2`, cost 12); response has no hash | `apps/api/src/test/java/com/restaurantbooking/api/identity/RegistrationIT` | Pass (2026-12-14) |
| TC-005 | FR-001, NFR-004 | SPEC-001 | integration | Log in with valid credentials (email in other case) | 200 AuthResponse + refresh cookie | `apps/api/src/test/java/com/restaurantbooking/api/identity/LoginIT` | Pass (2026-12-14) |
| TC-006 | FR-001 | SPEC-001 | integration | Log in with wrong password; log in with unknown email | Both 401 INVALID_CREDENTIALS with identical bodies | `apps/api/src/test/java/com/restaurantbooking/api/identity/LoginIT` | Pass (2026-12-14) |
| TC-007 | FR-001 | SPEC-001 | integration | Suspended user logs in with correct, then wrong password | 403 ACCOUNT_SUSPENDED; then 401 INVALID_CREDENTIALS | `apps/api/src/test/java/com/restaurantbooking/api/identity/LoginIT` | Pass (2026-12-14) |
| TC-008 | FR-001 | SPEC-001 | integration + unit | 6 login attempts in 60 s for one IP+email; window reset with clock | 6th → 429 RATE_LIMITED + Retry-After; allowed after window | `apps/api/src/test/java/com/restaurantbooking/api/identity/LoginIT`, `…/identity/application/FixedWindowRateLimiterTest` | Pass (2026-12-14) |
| TC-009 | FR-001 | SPEC-001 | unit | Password policy boundaries (9/10/72 chars, 72/73 bytes, whitespace-only) | Accepts 10–72 chars ≤ 72 bytes only | `apps/api/src/test/java/com/restaurantbooking/api/identity/domain/PasswordPolicyTest` | Pass (2026-12-14) |
| TC-010 | FR-001 | SPEC-001 | unit | Email normalisation and validation | Trimmed, lower-cased; invalid forms rejected | `apps/api/src/test/java/com/restaurantbooking/api/identity/domain/EmailAddressTest` | Pass (2026-12-14) |
| TC-011 | FR-019 | SPEC-001 | integration | Register with accountType RESTAURANT_OWNER | 201; role RESTAURANT_OWNER | `apps/api/src/test/java/com/restaurantbooking/api/identity/RegistrationIT` | Pass (2026-12-14) |
| TC-012 | FR-019 | SPEC-001 | integration | Register with accountType ADMIN; register with extra `role: ADMIN` | 400 for both; no user created | `apps/api/src/test/java/com/restaurantbooking/api/identity/RegistrationIT` | Pass (2026-12-14) |
| TC-013 | FR-019 | SPEC-001 | integration | Start with bootstrap admin env; restart | One ADMIN user; can log in; second start changes nothing | `apps/api/src/test/java/com/restaurantbooking/api/identity/AdminBootstrapIT` | Pass (2026-12-14) |
| TC-014 | FR-025, NFR-004 | SPEC-001 | integration | Refresh with valid cookie + X-CSRF-Guard | 200; new access token; new cookie value ≠ old | `apps/api/src/test/java/com/restaurantbooking/api/identity/RefreshTokenIT` | Pass (2026-12-14) |
| TC-015 | FR-025 | SPEC-001 | integration | Present the rotated (old) token again, then the newer token | Old → 401 REFRESH_TOKEN_REUSED; newer → 401 (family revoked) | `apps/api/src/test/java/com/restaurantbooking/api/identity/RefreshTokenIT` | Pass (2026-12-14) |
| TC-016 | FR-025 | SPEC-001 | integration | Send the same refresh token in 8 parallel requests | Exactly one 200 | `apps/api/src/test/java/com/restaurantbooking/api/identity/ConcurrentRefreshIT` | Pass (2026-12-14) |
| TC-017 | FR-025 | SPEC-001 | integration | Refresh with no cookie, unknown token, expired token | 401 REFRESH_TOKEN_INVALID | `apps/api/src/test/java/com/restaurantbooking/api/identity/RefreshTokenIT` | Pass (2026-12-14) |
| TC-018 | FR-025 | SPEC-001 | integration | Logout then refresh with the same cookie | 204 with Max-Age=0 cookie; refresh → 401 | `apps/api/src/test/java/com/restaurantbooking/api/identity/RefreshTokenIT` | Pass (2026-12-14) |
| TC-019 | NFR-004 | SPEC-001 | integration | Refresh and logout without X-CSRF-Guard | 403 CSRF_HEADER_MISSING; token still usable | `apps/api/src/test/java/com/restaurantbooking/api/identity/RefreshTokenIT` | Pass (2026-12-14) |
| TC-020 | FR-025 | SPEC-001 | integration | Suspend user, then refresh | 401; family revoked | `apps/api/src/test/java/com/restaurantbooking/api/identity/RefreshTokenIT` | Pass (2026-12-14) |
| TC-021 | FR-002 | SPEC-001 | integration | GET /me with and without token | 200 own profile; 401 UNAUTHENTICATED | `apps/api/src/test/java/com/restaurantbooking/api/identity/ProfileIT` | Pass (2026-12-14) |
| TC-022 | FR-002 | SPEC-001 | integration | PATCH /me displayName, phone, preferredLocale; then a PATCH without `phone` (BUG-002); then `phone: null` | 200 with updated fields; persisted; absent phone unchanged; null clears it | `apps/api/src/test/java/com/restaurantbooking/api/identity/ProfileIT` | Pass (2026-12-14) |
| TC-023 | FR-002 | SPEC-001 | integration | Customer A PATCHes /me with role, status, email, or B's id | 400 MALFORMED_REQUEST; A and B unchanged | `apps/api/src/test/java/com/restaurantbooking/api/identity/ProfileIT` | Pass (2026-12-14) |
| TC-024 | NFR-001 | SPEC-001 | integration | Customer, owner, admin call /api/v1/admin/** | Customer 403, owner 403, admin passes authorization (404, no route yet) | `apps/api/src/test/java/com/restaurantbooking/api/identity/AuthorizationIT` | Pass (2026-12-14) |
| TC-025 | NFR-001 | SPEC-001 | integration | Customer and owner call /api/v1/owner/** | Customer 403; owner passes authorization | `apps/api/src/test/java/com/restaurantbooking/api/identity/AuthorizationIT` | Pass (2026-12-14) |
| TC-026 | NFR-004 | SPEC-001 | integration | Call /me with tampered signature, wrong issuer, expired JWT | 401 UNAUTHENTICATED each | `apps/api/src/test/java/com/restaurantbooking/api/identity/AuthorizationIT` | Pass (2026-12-14) |
| TC-027 | NFR-004 | SPEC-001 | unit | Issue access token | HS256; sub, role, iss; exp = iat + 15 min; short secret rejected | `apps/api/src/test/java/com/restaurantbooking/api/identity/application/AccessTokenServiceTest` | Pass (2026-12-14) |
| TC-028 | NFR-004 | SPEC-001 | integration | Read refresh_tokens after login | Only SHA-256 hex stored; raw cookie value absent | `apps/api/src/test/java/com/restaurantbooking/api/identity/RefreshTokenIT` | Pass (2026-12-14) |
| TC-029 | NFR-005 | SPEC-001 | integration | Unknown path, malformed JSON, wrong method, forced 500 | application/problem+json with `code`; no stack trace, class names, or SQL | `apps/api/src/test/java/com/restaurantbooking/api/common/ErrorFormatIT` | Pass (2026-12-14) |
| TC-030 | FR-025 | SPEC-001 | unit | Call refreshSession() 3 times concurrently | One network request; all get the same result | `apps/web/src/lib/auth/session.test.ts` | Pass (2026-12-14) |
| TC-031 | FR-025 | SPEC-001 | unit | apiFetch gets 401, refresh succeeds; refresh fails | Retries once with new token; on refresh failure session cleared and ApiError thrown | `apps/web/src/lib/api/client.test.ts` | Pass (2026-12-14) |
| TC-032 | NFR-001 | SPEC-001 | unit | Render RequireRole anonymous; as wrong role; as right role | Redirect to /login?next=…; 'not allowed' message; children | `apps/web/src/components/auth/RequireRole.test.tsx` | Pass (2026-12-14) |
| TC-033 | FR-001, NFR-006 | SPEC-001 | unit + e2e | Submit login form empty, then with server 401 | Field errors with aria-invalid; role=alert summary with server message | `apps/web/src/components/auth/LoginForm.test.tsx`, `apps/web/e2e/auth.spec.ts` | Pass (2026-12-14) |
| TC-034 | FR-001, FR-025 | SPEC-001 | e2e | Register customer → /account → reload → sign out → open /account | Signed in after reload; after sign-out redirected to /login | `apps/web/e2e/auth.spec.ts` | Pass (2026-12-14) |
| TC-036 | FR-001 | SPEC-001 | integration | 20 failed logins for one email, each with a different X-Forwarded-For, then a correct one | 21st → 429 RATE_LIMITED | `apps/api/src/test/java/com/restaurantbooking/api/identity/LoginIT` | Pass (2026-12-14) |
| TC-035 | FR-019, NFR-001 | SPEC-001 | e2e | Register owner → /owner → /admin | Owner page shown; admin page shows not-allowed | `apps/web/e2e/auth.spec.ts` | Pass (2026-12-14) |
| TC-037 | FR-020 | SPEC-002 | integration | Owner creates a restaurant (with and without slug) | 201 DRAFT; membership row for the owner; slug generated; audit RESTAURANT_CREATED | `apps/api/src/test/java/com/restaurantbooking/api/restaurant/OwnerRestaurantIT` | Pass (2026-12-14) |
| TC-038 | FR-020 | SPEC-002 | integration | Submit a restaurant missing cuisine and hours | 422 PROFILE_INCOMPLETE listing `cuisineIds`, `hours`; status still DRAFT | `apps/api/src/test/java/com/restaurantbooking/api/restaurant/ModerationIT` | Pass (2026-12-14) |
| TC-039 | FR-020, FR-003 | SPEC-002 | integration | Submit → public list → approve → public list → suspend → public list → reinstate | Absent while PENDING_REVIEW; present after approve; absent while SUSPENDED; present after reinstate; each step audited | `apps/api/src/test/java/com/restaurantbooking/api/restaurant/ModerationIT` | Pass (2026-12-14) |
| TC-040 | FR-020 | SPEC-002 | integration | Approve DRAFT; suspend PENDING_REVIEW; submit APPROVED; reject without reason; reject then owner reads and resubmits | 409 INVALID_STATUS_TRANSITION ×3; 400 for missing reason; owner sees `statusReason`; resubmit → PENDING_REVIEW with reason cleared | `apps/api/src/test/java/com/restaurantbooking/api/restaurant/ModerationIT` | Pass (2026-12-14) |
| TC-041 | FR-020, NFR-001 | SPEC-002 | integration | Customer and owner call admin moderation; admin calls owner endpoints | 403 FORBIDDEN in both directions; no change | `apps/api/src/test/java/com/restaurantbooking/api/restaurant/ModerationIT` | Pass (2026-12-14) |
| TC-042 | FR-020 | SPEC-002 | integration | Approve and reject the same PENDING_REVIEW restaurant concurrently | Exactly one 200; the other 409 (INVALID_STATUS_TRANSITION or CONCURRENT_MODIFICATION); one final status | `apps/api/src/test/java/com/restaurantbooking/api/restaurant/ConcurrentModerationIT` | Pass (2026-12-14) |
| TC-043 | FR-007 | SPEC-002 | integration | Owner edits name, description, address, price level of an APPROVED restaurant | 200; public detail shows new values; audit RESTAURANT_UPDATED lists field names only | `apps/api/src/test/java/com/restaurantbooking/api/restaurant/OwnerRestaurantIT` | Pass (2026-12-14) |
| TC-044 | FR-007, NFR-005 | SPEC-002 | integration | Profile with bad timeZone, province, website scheme, lone latitude, price level 0/5, long name; duplicate slug in other case; body with `status` | 400 with field errors; 409 SLUG_TAKEN; 400 MALFORMED_REQUEST; nothing changed | `apps/api/src/test/java/com/restaurantbooking/api/restaurant/OwnerRestaurantIT` | Pass (2026-12-14) |
| TC-045 | FR-006, NFR-001 | SPEC-002 | integration | Owner B calls every owner endpoint (profile, submit, hours, exceptions, images, menu) for owner A's restaurant; owner A uses B's child ids under A's path | 404 everywhere; A's data and audit log unchanged | `apps/api/src/test/java/com/restaurantbooking/api/restaurant/TenantIsolationIT` | Pass (2026-12-14) |
| TC-046 | FR-006, NFR-001 | SPEC-002 | integration | Two owners each create restaurants and list `/owner/restaurants` | Each sees only their own | `apps/api/src/test/java/com/restaurantbooking/api/restaurant/TenantIsolationIT` | Pass (2026-12-14) |
| TC-047 | FR-022 | SPEC-002 | integration | Admin creates, renames, deletes cuisines; duplicate name in other case; delete in-use; customer/owner call admin cuisine API; public GET /cuisines | 201/200/204; 409 CUISINE_NAME_TAKEN; 409 CUISINE_IN_USE; 403; public list sorted by nameEn | `apps/api/src/test/java/com/restaurantbooking/api/restaurant/CuisineIT` | Pass (2026-12-14) |
| TC-048 | FR-022 | SPEC-002 | integration | Owner assigns unknown cuisine id; 6 cuisines; duplicate ids | 400 on `cuisineIds`; assignments unchanged | `apps/api/src/test/java/com/restaurantbooking/api/restaurant/CuisineIT` | Pass (2026-12-14) |
| TC-049 | FR-022, FR-004 | SPEC-002 | integration | Approved restaurants tagged Khmer and Italian, plus a DRAFT tagged Khmer; filter `cuisine=khmer` | Only the approved Khmer restaurant | `apps/api/src/test/java/com/restaurantbooking/api/restaurant/PublicDiscoveryIT` | Pass (2026-12-14) |
| TC-050 | FR-003 | SPEC-002 | integration | Restaurants in all 5 statuses; anonymous list with page/size; sort name and newest | Only APPROVED; correct totals and order; summary has exact public key set | `apps/api/src/test/java/com/restaurantbooking/api/restaurant/PublicDiscoveryIT` | Pass (2026-12-14) |
| TC-051 | FR-003, FR-004, NFR-005 | SPEC-002 | integration | `size=0`, `size=101`, `page=-1`, `page=abc`, `sort=rating`, `priceLevel=5`, `province=KH-26`, `foo=1`, `q` 101 chars | 400 VALIDATION_FAILED Problem Details | `apps/api/src/test/java/com/restaurantbooking/api/restaurant/PublicDiscoveryIT` | Pass (2026-12-14) |
| TC-052 | FR-004 | SPEC-002 | integration | Search `q` matching name vs description, different case, Khmer text, `50%` literal; province and priceLevel filters combined | Only matching approved restaurants; filters AND-ed; `%` literal | `apps/api/src/test/java/com/restaurantbooking/api/restaurant/PublicDiscoveryIT` | Pass (2026-12-14) |
| TC-053 | FR-005 | SPEC-002 | integration | Public detail of an approved restaurant with hours, exceptions, images, cuisines | 200; exact key set of §3.4; no status, reason, owner, version | `apps/api/src/test/java/com/restaurantbooking/api/restaurant/PublicDetailIT` | Pass (2026-12-14) |
| TC-054 | FR-005 | SPEC-002 | integration | Detail and menu for DRAFT, PENDING_REVIEW, REJECTED, SUSPENDED and unknown slugs | Identical 404 NOT_FOUND bodies (apart from `instance`) | `apps/api/src/test/java/com/restaurantbooking/api/restaurant/PublicDetailIT` | Pass (2026-12-14) |
| TC-055 | FR-008, NFR-005 | SPEC-002 | integration | PUT weekly hours: valid incl. 22:00–02:00; then opens==closes, same-day overlap, overnight overlap into next day and Sunday→Monday, 4 intervals/day, day 8 | Valid set stored and returned; each invalid set 400 and previous hours kept | `apps/api/src/test/java/com/restaurantbooking/api/restaurant/OpeningHoursIT` | Pass (2026-12-14) |
| TC-056 | FR-008 | SPEC-002 | integration | PUT exception closed; PUT special hours; PUT yesterday (restaurant zone); DELETE; public detail | Stored; past date 400; deleted; public detail lists exceptions for next 60 days only | `apps/api/src/test/java/com/restaurantbooking/api/restaurant/OpeningHoursIT` | Pass (2026-12-14) |
| TC-057 | FR-008 | SPEC-002 | unit | Weekly interval validator cases incl. week wrap | Overlaps detected; adjacent intervals (14:00–17:00, 17:00–22:00) allowed | `apps/api/src/test/java/com/restaurantbooking/api/restaurant/domain/WeeklyHoursTest` | Pass (2026-12-14) |
| TC-058 | FR-007 | SPEC-002 | unit | Slug generation (ASCII, punctuation, Khmer-only, collisions) and time-zone validation | Expected slugs; region ids accepted, offsets and unknown ids rejected | `apps/api/src/test/java/com/restaurantbooking/api/restaurant/domain/SlugsAndTimeZonesTest` | Pass (2026-12-14) |
| TC-059 | FR-018 | SPEC-002 | integration | Create sections and items; update; reorder (valid, missing id, foreign id); move item; delete section | 200/201/204; invalid reorder 400; moved item at end; section delete removes items; audited | `apps/api/src/test/java/com/restaurantbooking/api/menu/OwnerMenuIT` | Pass (2026-12-14) |
| TC-060 | FR-018 | SPEC-002 | integration | Hide an item; hide a section with visible items; public menu | Hidden item and whole hidden section absent; owner menu still shows them | `apps/api/src/test/java/com/restaurantbooking/api/menu/OwnerMenuIT` | Pass (2026-12-14) |
| TC-061 | NFR-010, FR-018 | SPEC-002 | integration | Item price `"12.5"`, `"0"`, `"99999999.99"`; then `12.5` (number), `"-1"`, `"1.005"`, `"1e3"`, currency `usd`/`KHR` | Returned `"12.50"`, `"0.00"`, exact max; DB `numeric` equals input; invalid → 400 on `price` | `apps/api/src/test/java/com/restaurantbooking/api/menu/MenuPriceIT` | Pass (2026-12-14) |
| TC-062 | NFR-010 | SPEC-002 | unit | Money parse/format | Exact scale 2; rejects invalid strings and currencies | `apps/api/src/test/java/com/restaurantbooking/api/menu/MoneyTest` | Pass (2026-12-14) |
| TC-063 | FR-021 | SPEC-002 | integration | Upload JPEG, PNG, WebP with alt text; GET media URL | 201; first is cover; identical bytes; correct Content-Type; `nosniff`; immutable cache | `apps/api/src/test/java/com/restaurantbooking/api/media/ImageUploadIT` | Pass (2026-12-14) |
| TC-064 | FR-021 | SPEC-002 | integration | Upload HTML, SVG and PDF bytes named `photo.jpg` with `image/jpeg` | 415 UNSUPPORTED_MEDIA_TYPE; no row; media directory unchanged | `apps/api/src/test/java/com/restaurantbooking/api/media/ImageUploadIT` | Pass (2026-12-14) |
| TC-065 | FR-021 | SPEC-002 | integration | Upload 5 MB + 1 byte; 21st image; missing alt text | 413 PAYLOAD_TOO_LARGE; 409 IMAGE_LIMIT_REACHED; 400 | `apps/api/src/test/java/com/restaurantbooking/api/media/ImageUploadIT` | Pass (2026-12-14) |
| TC-066 | FR-021 | SPEC-002 | integration | Reorder images; set cover; delete cover; GET removed media URL; GET `/media/../x` | New order; one cover; next image becomes cover; file gone → 404; traversal 404 | `apps/api/src/test/java/com/restaurantbooking/api/media/ImageManagementIT` | Pass (2026-12-14) |
| TC-067 | FR-021 | SPEC-002 | unit | Detector on JPEG/PNG/WebP headers, truncated files, GIF, SVG, HTML | Correct type or unsupported | `apps/api/src/test/java/com/restaurantbooking/api/media/ImageTypeDetectorTest` | Pass (2026-12-14) |
| TC-068 | NFR-008 | SPEC-002 | integration | Moderation and owner changes; read `/admin/audit-events`; UPDATE/DELETE audit row via JDBC; owner calls audit API | Events with actor id, role, action, target, time; no phone/email/description values; SQL update/delete raises; 403 | `apps/api/src/test/java/com/restaurantbooking/api/audit/AuditLogIT` | Pass (2026-12-14) |
| TC-069 | FR-021 | SPEC-002 | integration | Restaurant at 18 images; 4 parallel uploads | Exactly 2 succeed; 20 rows; others 409 | `apps/api/src/test/java/com/restaurantbooking/api/media/ConcurrentImageUploadIT` | Pass (2026-12-14) |

## 3. Test Data & Environments

- Use synthetic users, restaurants, tables, and reservations only.
- Integration tests must use PostgreSQL through Testcontainers rather than substituting a different database engine for concurrency-sensitive behaviour.
- Include at least two restaurant tenants, two owners, customers, staff, and an administrator in authorization fixtures.
- Include time-zone and daylight-saving boundary fixtures for supported launch regions.
- Never use production customer data in development or test environments.

## 4. Manual Test Checklist

- [ ] Customer can discover a published restaurant and cannot see a suspended one.
- [ ] Customer can complete a reservation and see its confirmation.
- [ ] A conflicting last-seat/last-table booking is handled without overbooking.
- [ ] Customer cannot view or cancel another customer's reservation.
- [ ] Owner cannot view or modify a restaurant outside their assignment.
- [ ] Staff can perform only permitted reservation status changes.
- [ ] Administrator-only actions are unavailable to customers and owners.
- [ ] Reservation date/time is displayed correctly in the restaurant's time zone.
- [ ] Booking forms are keyboard accessible and validation errors are announced clearly.
