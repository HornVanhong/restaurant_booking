# SPEC-006: Administrator dashboard

> **Implements:** FR-015, FR-024, FR-026, FR-027, FR-028, FR-029; the administrator interface of FR-020 and FR-022; NFR-001, NFR-005, NFR-008 and NFR-009 on the new endpoints and screens (PRD-008, PRD-014, PRD-015)
> **Decisions:** D-005, D-007, D-009, D-010, D-012; SPEC-001 (sessions), SPEC-002 (moderation, cuisines, audit), SPEC-003 (reservations), SPEC-005 §2 (screen behaviour)
> **Author / role:** Claude (Sonnet 5.5) / architect
> **Status:** Approved (2026-12-14) by the project owner, with all choices in §9.1 as proposed.
> **Last Updated:** 2026-12-14

---

## 1. Summary

An administrator runs the platform in the browser, in English or Khmer: review and suspend restaurants, manage accounts, watch and cancel reservations, read the audit log, see platform counts and maintain cuisines. Moderation, cuisine and basic audit endpoints exist. Accounts, password reset, reservation monitoring and statistics are new.

## 2. Design

### 2.1 Routes

Under `/en` and `/km`, rendered in the browser and guarded by `RequireRole(["ADMIN"])`. The API is the only authorization check.

| Path | Page |
|---|---|
| `/admin` | Overview: platform counts, restaurants waiting for review |
| `/admin/restaurants` | Restaurants by status (default: waiting for review), name search |
| `/admin/restaurants/{id}` | Review one restaurant and act on it |
| `/admin/users` | Accounts: search, role and status filters |
| `/admin/users/new` | Create an administrator |
| `/admin/users/{id}` | One account: suspend, reactivate, password link |
| `/admin/reservations` | Reservations of all restaurants |
| `/admin/audit` | Audit log |
| `/admin/cuisines` | Cuisine categories |
| `/reset-password` | Public: set a password with a one-time link |

Admin pages share a section navigation with `aria-current`. They reuse the Phase 6 behaviour for loading, kept pages, field errors, focus and confirmation dialogs (SPEC-005 §2.10).

### 2.2 Acting administrator must still be active

Access tokens stay valid up to 15 minutes after an account is suspended (SPEC-001 §2.4). For `/api/v1/admin/**` this is closed: each request checks that the acting account is still an `ACTIVE` `ADMIN` and answers `403 ACCOUNT_SUSPENDED` otherwise.

### 2.3 Accounts (FR-015)

- List: email, name, role, status, registration date; `q` matches email or name.
- Detail: also phone and language; for an owner, their restaurants with status; for a customer, the number of upcoming reservations.
- **Suspend** (reason required) ends every session of the account and blocks sign-in. **Reactivate** restores sign-in. Restaurants and reservations are not changed; the screen says so and links to the restaurants (§9.1 #2).
- An administrator cannot suspend their own account. Suspending an administrator locks the administrator rows and checks again that the acting one is still active, so two administrators suspending each other cannot leave none.
- **Create an administrator** (D-007): email and name. The response carries a password link (§2.4); nobody chooses a password for them.
- Roles of existing accounts are not changed, and accounts are not deleted (§9.2).

### 2.4 Password reset link (FR-029)

1. The administrator issues a link for an account. The API returns a 256-bit random token once and stores its SHA-256 hash, an expiry of 24 hours and who issued it. Earlier unused links of that account stop working.
2. The screen shows `<origin>/<locale>/reset-password#token=…` with a "Copy" button. The administrator sends it outside the platform (no email, D-009). The token is in the URL fragment, which browsers do not send to servers, so it is not logged.
3. The page reads the token, removes it from the address bar, and asks for the new password twice.
4. `POST /api/v1/auth/password-reset` checks the token and the password policy, stores the new hash, marks the token used and ends every session.

Unknown, used, expired and replaced tokens, and suspended accounts, all get the same `400 RESET_LINK_INVALID`. The old password keeps working until the link is used.

### 2.5 Restaurants (FR-020, FR-015)

- The review page shows the profile, owners, photos, weekly hours, date exceptions and menu (including hidden items), then the actions allowed by the status: approve or reject (`PENDING_REVIEW`), suspend (`APPROVED`), reinstate (`SUSPENDED`). Reject and suspend need a reason, which the owner sees. Each action is confirmed.
- `409` shows a message and reloads.

### 2.6 Reservations (FR-026, FR-027)

- Filters: date range (default today, at most 31 days), status, restaurant, reference. Dates are each restaurant's local dates; times are shown in the restaurant's zone. 20 per page, by start time.
- Rows show restaurant, time, party, guest name, reference and status. No phone or notes (§9.1 #3).
- A confirmed reservation that has not started can be cancelled with a reason. The dialog says the customer and the restaurant see it.

### 2.7 Audit log (FR-028)

- Filters: action, restaurant, actor, date range. Newest first, 50 per page. Read-only.
- Each row: time, actor name and role, action in words, target and restaurant name, and details (for example the reason, or which fields changed). Names are looked up when the log is read; the stored events do not change.
- The user and restaurant pages link to their filtered log.

### 2.8 Overview and statistics (FR-024)

- Counts of accounts by role, restaurants by listing status, reservations by status, each with a total.
- Deleted accounts are not counted (CR-002, 2026-12-15).
- No range: everything. With `from` and `to`: accounts registered and restaurants created on those days, and reservations starting on those days.
- Stat tiles with a table of the same numbers; no chart (the counts are categories with no time series).
- A link to the restaurants waiting for review with their number.

### 2.9 Dates

Platform-wide filters (audit, statistics for accounts and restaurants) use `Asia/Phnom_Penh` days (§9.1 #4). Reservation dates use the reservation's stored restaurant zone.

### 2.10 Localization and accessibility

All interface text is in `en` and `km`, including a name for every audit action. Same bar as SPEC-005: keyboard use, visible focus, labelled controls, announced results, 320 px without sideways page scrolling, automated WCAG 2.2 A and AA rules.

## 3. Interfaces

All under `/api/v1`. `page`/`size` as in D-010 (size ≤ 100). Unknown or invalid parameters → `400 VALIDATION_FAILED`.

| Method | Path | Result |
|---|---|---|
| GET | `/admin/users?q=&role=&status=&page=&size=` | page of `{id, email, displayName, role, status, createdAt}` |
| GET | `/admin/users/{id}` | the above plus `phone, preferredLocale, restaurants[{id, name, status}], upcomingReservations` |
| POST | `/admin/users` `{email, displayName}` | `201 {user, resetToken, expiresAt}`; role is always `ADMIN` |
| POST | `/admin/users/{id}/suspend` `{reason}` | user; `409 INVALID_STATUS_TRANSITION` if already suspended or own account |
| POST | `/admin/users/{id}/reactivate` | user; `409` if active |
| POST | `/admin/users/{id}/password-reset` | `{resetToken, expiresAt}`; `409` for a suspended account |
| POST | `/auth/password-reset` `{token, password}` | `204`; public (it carries no cookie); rate limited per IP |
| GET | `/admin/restaurants/{id}/content` | `{images, weeklyHours, exceptions, menu}` |
| GET | `/admin/reservations?from=&to=&status=&restaurantId=&reference=&page=&size=` | page of `{id, reference, restaurant{id, name, timeZone}, startsAt, endsAt, localDate, localTime, partySize, status, guestName, cancelledBy}` |
| POST | `/admin/reservations/{id}/cancel` `{reason}` | reservation; repeating on a cancelled one → `200`, no change (D-006) |
| GET | `/admin/statistics?from=&to=` | `{from, to, users{CUSTOMER, RESTAURANT_OWNER, ADMIN, total}, restaurants{…status, total}, reservations{…status, total}}`; `from` and `to` together or neither |
| GET | `/admin/audit-events?restaurantId=&action=&actorId=&from=&to=&page=&size=` | existing endpoint; adds `actorId`, `from`, `to`, and `actorName`, `restaurantName` in each item |

Existing and unchanged: `/admin/restaurants` (list, detail, approve, reject, suspend, reinstate) and `/admin/cuisines`.

New error code: `RESET_LINK_INVALID` (400). New audit actions: `USER_SUSPENDED`, `USER_REACTIVATED`, `ADMIN_CREATED`, `PASSWORD_RESET_ISSUED`, `PASSWORD_RESET_COMPLETED`; `RESERVATION_CANCELLED` is reused with actor role `ADMIN`. Audit details never hold an email, phone, password or token.

## 4. Data Changes

Flyway `V5__admin.sql`:

- `password_reset_tokens (id, user_id → users, token_hash varchar(64) unique, created_at, expires_at, used_at, revoked_at, created_by_user_id → users)`, index on `user_id`.
- Index on `reservations (starts_at)` for the platform-wide list.

No change to existing columns. A new administrator's `password_hash` is the hash of a random value nobody keeps.

## 5. Edge Cases & Error Handling

| Case | Expected behaviour |
|---|---|
| Customer or owner calls any admin endpoint | `403`; nothing changes, no audit event |
| Suspended administrator with a still-valid token | `403 ACCOUNT_SUSPENDED` on every admin endpoint |
| Administrator suspends themself | `409`; still active |
| Two administrators suspend each other at once | One succeeds; one active administrator remains |
| Create an administrator with a registered email | `409 EMAIL_ALREADY_REGISTERED` |
| Link used twice, expired, replaced, unknown, or account suspended | `400 RESET_LINK_INVALID`, same body |
| Two requests use one link at once | One `204`, one `400` |
| Weak password on reset | `400 VALIDATION_FAILED`; link still usable |
| Admin cancels a started or finished reservation | `409 INVALID_STATUS_TRANSITION` |
| Admin and owner cancel at once | One change and one audit event; both see the cancelled reservation |
| Statistics with only `from`, or `to` before `from` | `400 VALIDATION_FAILED` |
| Unknown user, restaurant or reservation id | `404 NOT_FOUND` |

## 6. Acceptance Criteria → Test Cases

| Criterion | TC | Type |
|---|---|---|
| FR-015: a non-admin owner calling an admin endpoint is denied | TC-156, TC-177 | integration, e2e |
| FR-015: account and restaurant management with audit | TC-150–TC-155, TC-157, TC-165, TC-166, TC-170–TC-172, TC-176 | integration, unit, e2e |
| FR-024: an owner requesting statistics is denied | TC-156 | integration |
| FR-024: counts by role and status, with a date range | TC-160, TC-161, TC-167, TC-174 | integration, unit, e2e |
| FR-026: reservations of two restaurants are listed; an owner is denied | TC-156, TC-158, TC-173 | integration, e2e |
| FR-027: cancelled by the platform, reason visible to the customer | TC-159, TC-173 | integration, e2e |
| FR-028: the event names actor, action and time | TC-162, TC-169, TC-175 | integration, unit, e2e |
| FR-029: the new password works, the old does not, the link dies | TC-163, TC-164, TC-168, TC-172 | integration, unit, e2e |
| NFR-009: admin screens in `en` and `km` | TC-169, TC-178 | unit, e2e |
| Accessibility and keyboard use | TC-179, TC-180 | e2e |

## 7. Security / Performance Notes

- Authorization stays in the backend; §2.2 adds a live check for administrators.
- Reset and new-administrator tokens are shown once, stored hashed, never logged and never put in a query string or path.
- The administrator sees contact data only on the account pages. The reservation list omits phone and notes. Statistics carry no personal data.
- Owner-entered and admin-entered text is rendered as text.
- The first administrator still comes from the bootstrap settings; there is no way to register one.
- Counts and lists read the whole platform. Load targets are Phase 8 (NFR-007).

## 8. Files Expected to Change

- `apps/api/src/main/resources/db/migration/V5__admin.sql` (new)
- `apps/api/src/main/java/com/restaurantbooking/api/`: `identity/**`, `booking/**`, `restaurant/**`, `audit/**`, `common/config/SecurityConfig.java`, `common/error/ErrorCode.java`, a new `admin/**` package
- `apps/api/src/test/java/com/restaurantbooking/api/**`
- `apps/web/src/app/[locale]/admin/**`, `apps/web/src/app/[locale]/reset-password/**`
- `apps/web/src/components/admin/**` (new), shared pieces moved out of `components/owner/**`, `components/account/AccountViews.tsx`, `components/auth/**`
- `apps/web/src/lib/api/**`, `apps/web/src/lib/i18n/**`, `apps/web/e2e/**`
- `README.md`, `docs/tests/TEST-PLAN.md`, `docs/traceability.md`

## 9. Open Questions

### 9.1 Choices (approved by the owner, 2026-12-14)

1. **Password reset by one-time link** (24 hours), not a temporary password set by the administrator: there is no "change my password" screen, so a temporary password would stay known to the administrator.
2. **Suspending an account changes nothing else.** An owner's restaurants stay public and bookable until suspended themselves, and reservations stay. Alternative: suspend the owner's restaurants in the same action.
3. **Reservation list shows the guest's name only**, without phone or notes.
4. **Platform date filters use Cambodia time** (`Asia/Phnom_Penh`).
5. **Customers and owners keep SPEC-001's 15-minute window** after suspension; only administrators are checked on every request (§2.2).
6. **Administrators can issue a link for another administrator**, audited. Without this a locked-out administrator needs database access.
7. **Include a cuisine screen** (FR-022's API has no screen yet). It was not in the Phase 7 request.
8. **Reviewers see photos, hours and menu** of a restaurant before approving it (new read-only endpoint).

### 9.1a As built (2026-12-14)

- Audit items also carry `targetName`: the display name when the event is about an account.
- A booking-reference search in the reservation screen looks at all dates; the screen says so.
- The restaurant and person filters are set from links and from "Only this restaurant" / "Only this person" buttons; there is no picker.

### 9.2 Deferred or not in scope

- Changing an account's role; deleting accounts or restaurants (retention is open, FR-Q-009); impersonation; exporting data.
- "Change my password" for signed-in users and self-service "forgot password" (no email channel, D-009).
- Editing a restaurant as administrator.
- Manual screen-reader review of admin screens (NFR-006 covers customer journeys).
