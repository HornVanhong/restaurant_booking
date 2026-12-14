# SPEC-001: Authentication, sessions, profile, and role authorization

> **Implements:** FR-001, FR-002, FR-019, FR-025, NFR-001 (role level), NFR-004, NFR-005
> **Decisions:** D-004, D-007, D-009, D-010 (`docs/PHASE-0-AUDIT.md` §4)
> **Author / role:** Claude (Opus 5.5) / architect
> **Status:** Approved (written under the owner's instruction of 2026-12-14 to specify and implement Phase 2)
> **Last Updated:** 2026-12-14

---

## 1. Summary

Customers and restaurant owners register with email and password, sign in, and stay signed in with a short-lived access token plus a rotating refresh token. Each user can read and update their own profile. The API enforces the three global roles (`CUSTOMER`, `RESTAURANT_OWNER`, `ADMIN`) on every request and returns errors in one documented format. The web app gets sign-in, registration, session restore, sign-out, and role-protected pages. Restaurant-level tenant checks (the rest of NFR-001) come with the restaurant SPEC in Phase 3.

## 2. Design

### 2.1 Backend modules (`com.restaurantbooking.api`)

| Package | Contents |
|---|---|
| `common.error` | `ApiException`, `ErrorCode`, `GlobalExceptionHandler`, Problem Details writer used by security handlers |
| `common.config` | `SecurityConfig`, `ClockConfig` (injectable `Clock` for tests) |
| `identity.domain` | `User`, `Role`, `AccountStatus`, `RefreshToken`, `PasswordPolicy`, `EmailAddress` |
| `identity.infrastructure` | `UserRepository`, `RefreshTokenRepository` |
| `identity.application` | `RegistrationService`, `AuthenticationService`, `RefreshTokenService`, `ProfileService`, `AccessTokenService`, `LoginRateLimiter`, `AdminBootstrap` |
| `identity.api` | `AuthController`, `ProfileController`, request/response records, `RefreshCookieFactory` |

Entities never leave `application`; controllers exchange records only.

### 2.2 Passwords (NFR-004)

- BCrypt, cost 12 (`BCryptPasswordEncoder(12)`).
- Policy (`PasswordPolicy`): 10 to 72 characters **and** at most 72 UTF-8 bytes (BCrypt's input limit; Spring Security rejects longer input), not only whitespace. No composition rules (NIST SP 800-63B).
- Login with an unknown email still runs one BCrypt comparison against a fixed dummy hash, so response time does not reveal whether the account exists.

### 2.3 Email identifier

`EmailAddress.normalize`: trim, lowercase with `Locale.ROOT`, then validate as `local@domain` with a dot in the domain, max 254 characters. The stored `email` column holds only normalized values and has a unique constraint.

### 2.4 Access token (D-004)

- JWT, HS256, signed with `APP_JWT_SECRET` (Base64, at least 32 decoded bytes; startup fails otherwise).
- Claims: `iss` = `APP_JWT_ISSUER` (default `restaurant-booking-api`), `sub` = user UUID, `role`, `iat`, `exp` = `iat` + 15 minutes.
- Validated by Spring Security's OAuth2 resource server (`NimbusJwtDecoder`) with issuer and expiry checks (60 s clock skew). The `role` claim maps to authority `ROLE_<role>`.
- Returned in the JSON body only; the web app keeps it in memory, never in `localStorage` or a readable cookie.
- An access token stays valid until it expires even if the account is suspended meanwhile (≤ 15 min). Suspension blocks refresh and login immediately.

### 2.5 Refresh token and rotation (FR-025)

- Value: 32 random bytes from `SecureRandom`, Base64url without padding. The database stores only the SHA-256 hex digest.
- Lifetime 14 days from the first login of the session (`family`); a rotated token keeps the family's original expiry, so a session cannot be extended forever.
- Cookie `rb_refresh`: `HttpOnly; Secure; SameSite=Strict; Path=/api/v1/auth; Max-Age=<seconds to family expiry>`. `Secure` is controlled by `APP_AUTH_COOKIE_SECURE` (default `true`; browsers accept Secure cookies on `http://localhost`).
- **Rotation:** in one transaction, `UPDATE refresh_tokens SET used_at = now() WHERE token_hash = ? AND used_at IS NULL AND revoked_at IS NULL AND expires_at > now()`. One updated row means success: insert the successor in the same family and return a new access token and cookie. Zero rows means: look the token up and lock its row; if it is unknown or was never used, return `401 REFRESH_TOKEN_INVALID`. If it was already used, the grace period below applies; otherwise it is a **reuse**, so revoke every token of its family and return `401 REFRESH_TOKEN_REUSED`.
- **Grace period (added 2026-12-14, BUG-003, amends D-004):** a reload can drop the response that carried the new cookie, leaving the browser with the token that was just exchanged. That token is accepted again when all of these hold: less than 10 s since it was first exchanged (`app.auth.refresh-reuse-grace`), it is not revoked or expired, and no other token of the family has been exchanged since. The unused replacement is then retired (presenting it later is a reuse) and a new one is issued, so a session never has two usable tokens. The window is not extended by further attempts. No schema change.
- **What the grace period costs:** someone holding a stolen, just-exchanged token can get a session within those 10 s. It ends at the real user's next refresh, which presents a retired token.
- Refresh for a user who is no longer `ACTIVE`: revoke the family, `401 REFRESH_TOKEN_INVALID`.
- **Logout** revokes the family of the presented token (if any), clears the cookie, and always returns `204`.
- **CSRF:** refresh and logout are the only cookie-authenticated endpoints. Besides `SameSite=Strict`, they require the header `X-CSRF-Guard: 1`, which a cross-site form cannot send (`403 CSRF_HEADER_MISSING`). Spring's session CSRF is disabled (stateless API).
- **Several browser tabs:** two refreshes with one cookie would leave the browser with whichever cookie arrived last, which may be the retired one. The web app serialises refresh across tabs with the Web Locks API (`navigator.locks.request("rb-auth-refresh", …)`), and within a tab shares one in-flight promise.

### 2.6 Registration (FR-001, FR-019)

`POST /api/v1/auth/register` takes `accountType` ∈ {`CUSTOMER`, `RESTAURANT_OWNER`}. Any other value, including `ADMIN`, fails validation (`400`). Unknown JSON properties are rejected globally (`spring.jackson.deserialization.fail-on-unknown-properties=true`), so a `role` field also yields `400`. On success, the user is signed in (same response as login, `201`).

Duplicate email returns `409 EMAIL_ALREADY_REGISTERED`. This discloses that the address has an account. Without an email channel (D-009) there is no non-disclosing alternative; the registration rate limit (below) bounds enumeration. **Accepted risk**, revisit when email is added.

### 2.7 First administrator (D-007)

`AdminBootstrap` runs at startup. When `APP_BOOTSTRAP_ADMIN_EMAIL` and `APP_BOOTSTRAP_ADMIN_PASSWORD` are both set and no user has that email, it creates an `ADMIN` user (display name "Administrator"). If the user exists, it does nothing (no password overwrite). It logs the email only. Self-registration can never create an admin.

### 2.8 Rate limits (D-004)

In-memory fixed window per API instance (`LoginRateLimiter`, injectable `Clock`):
- Login: 5 attempts per 60 s per (client IP, normalized email); counted before the password check.
- Login, per account: 20 attempts per 15 min per normalized email, regardless of IP. Added during implementation (2026-12-14) because the client IP behind the Next.js proxy can be spoofed (see below); it bounds password guessing on one account. Additive to D-004.
- Registration: 10 per 60 s per client IP.
- Exceeded: `429 RATE_LIMITED` with `Retry-After` seconds.

Client IP = `HttpServletRequest.getRemoteAddr()` with `server.forward-headers-strategy=native` (Tomcat trusts `X-Forwarded-For` only from private-network proxies such as the Next.js server). Limits are per instance; a shared store is needed before running more than one API instance (Phase 9).

**Known limitation (BUG-001, found in verification):** the Next.js rewrite proxy forwards a client-supplied `X-Forwarded-For` unchanged and adds none when it is absent. Behind it, the API sees either a spoofable value or the web server's own address. Per-IP limits are therefore not reliable until an edge proxy that overwrites `X-Forwarded-For` sits in front of web and API (audit D-017, Phase 9). The per-account login limit above does not depend on the IP.

### 2.9 Authorization rules (NFR-001, role level)

| Path | Rule |
|---|---|
| `POST /api/v1/auth/register`, `/login`, `/refresh`, `/logout` | public (refresh/logout require cookie + header) |
| `GET /actuator/health/**`, `/actuator/info` | public |
| `/api/v1/docs/**` (OpenAPI) | public when `APP_API_DOCS_ENABLED=true` (default `true`; disable in production) |
| `/api/v1/admin/**` | `ADMIN` |
| `/api/v1/owner/**` | `RESTAURANT_OWNER` (Phase 3 adds per-restaurant membership checks) |
| any other request | authenticated |

Missing/invalid token → `401 UNAUTHENTICATED` with `WWW-Authenticate: Bearer`. Wrong role → `403 FORBIDDEN`. Identity always comes from the token's `sub`; no endpoint in this SPEC accepts a user id.

### 2.10 Error format (NFR-005, D-010)

RFC 9457 Problem Details, `Content-Type: application/problem+json`:

```json
{
  "type": "about:blank",
  "title": "Validation failed",
  "status": 400,
  "detail": "One or more fields are invalid.",
  "instance": "/api/v1/auth/register",
  "code": "VALIDATION_FAILED",
  "errors": [{ "field": "password", "message": "must be 10 to 72 characters" }]
}
```

`code` is stable and machine-readable; `errors` appears only for field validation. Stack traces, exception class names, SQL, and token values never appear. Unhandled exceptions return `500 INTERNAL_ERROR` with a generic detail and are logged server-side with a correlation id (`instance` path and a `traceId` property).

| Code | Status |
|---|---|
| `VALIDATION_FAILED` | 400 |
| `MALFORMED_REQUEST` (bad JSON, unknown property, wrong type) | 400 |
| `UNAUTHENTICATED` | 401 |
| `INVALID_CREDENTIALS` | 401 |
| `REFRESH_TOKEN_INVALID`, `REFRESH_TOKEN_REUSED` | 401 |
| `ACCOUNT_SUSPENDED` | 403 |
| `FORBIDDEN`, `CSRF_HEADER_MISSING` | 403 |
| `NOT_FOUND` | 404 |
| `METHOD_NOT_ALLOWED` | 405 |
| `EMAIL_ALREADY_REGISTERED` | 409 |
| `RATE_LIMITED` | 429 |
| `INTERNAL_ERROR` | 500 |

### 2.11 Web app

- `src/lib/api/`: `ApiError` (parses Problem Details), `apiFetch` (adds `Authorization`, on `401` refreshes once and retries once).
- `src/lib/auth/session.ts`: in-memory access token; `refreshSession()` is single-flight per tab and serialised across tabs with Web Locks when available.
- `src/components/auth/AuthProvider.tsx`: React context with `status` (`loading` | `authenticated` | `anonymous`), `user`, `login`, `register`, `logout`, `updateProfile`; restores the session on load by calling refresh.
- `src/components/auth/RequireRole.tsx`: client guard. Anonymous → redirect to `/login?next=<path>`; signed in with the wrong role → an accessible "not allowed" message. The API remains the authorization boundary; this guard only improves UX (the refresh cookie is scoped to `/api/v1/auth`, so the Next.js server cannot see it).
- Pages: `/login`, `/register` (customer or restaurant owner), `/account` (any signed-in user: profile view/edit), `/owner` (`RESTAURANT_OWNER`), `/admin` (`ADMIN`). Header shows sign-in state and a sign-out button.
- Forms: labelled inputs, `aria-invalid` and `aria-describedby` on field errors, a `role="alert"` summary for server errors, keyboard-only usable (NFR-006 groundwork). English strings for now; Phase 5 moves them to `en`/`km` catalogs (D-012).
- `next` redirect targets are accepted only if they start with a single `/` (no open redirect).

## 3. Interfaces

All bodies JSON. `AuthResponse`:

```json
{
  "accessToken": "eyJ…",
  "tokenType": "Bearer",
  "expiresIn": 900,
  "user": { "id": "uuid", "email": "a@b.com", "displayName": "Dara", "phone": null,
            "role": "CUSTOMER", "preferredLocale": "en", "createdAt": "2026-12-14T07:00:00Z" }
}
```

| Method & path | Request | Success | Errors |
|---|---|---|---|
| `POST /api/v1/auth/register` | `{ "accountType": "CUSTOMER"\|"RESTAURANT_OWNER", "email", "password", "displayName" (1–100), "phone"? (E.164-like, 8–20 chars `+` and digits) }` | `201` `AuthResponse` + `Set-Cookie: rb_refresh` | 400, 409, 429 |
| `POST /api/v1/auth/login` | `{ "email", "password" }` | `200` `AuthResponse` + cookie | 400, 401 `INVALID_CREDENTIALS`, 403 `ACCOUNT_SUSPENDED`, 429 |
| `POST /api/v1/auth/refresh` | cookie + `X-CSRF-Guard: 1` | `200` `AuthResponse` + rotated cookie | 401, 403 |
| `POST /api/v1/auth/logout` | cookie (optional) + `X-CSRF-Guard: 1` | `204`, cookie cleared (`Max-Age=0`) | 403 |
| `GET /api/v1/me` | Bearer | `200` user | 401 |
| `PATCH /api/v1/me` | Bearer; any of `{ "displayName", "phone" (string or null), "preferredLocale": "en"\|"km" }` | `200` user | 400, 401 |
| `GET /api/v1/docs`, `/api/v1/docs/ui` | – | OpenAPI JSON / Swagger UI | – |

## 4. Data Changes

Flyway `V2__identity.sql`:

```sql
CREATE TABLE users (
  id               uuid PRIMARY KEY,
  email            varchar(254) NOT NULL UNIQUE,
  password_hash    varchar(100) NOT NULL,
  display_name     varchar(100) NOT NULL,
  phone            varchar(20),
  role             varchar(20)  NOT NULL CHECK (role IN ('CUSTOMER','RESTAURANT_OWNER','ADMIN')),
  status           varchar(20)  NOT NULL CHECK (status IN ('ACTIVE','SUSPENDED')),
  preferred_locale varchar(5)   NOT NULL DEFAULT 'en' CHECK (preferred_locale IN ('en','km')),
  created_at       timestamptz  NOT NULL,
  updated_at       timestamptz  NOT NULL,
  version          bigint       NOT NULL DEFAULT 0,
  CONSTRAINT users_email_normalized CHECK (email = lower(btrim(email)))
);

CREATE TABLE refresh_tokens (
  id          uuid PRIMARY KEY,
  user_id     uuid NOT NULL REFERENCES users(id),
  family_id   uuid NOT NULL,
  token_hash  varchar(64) NOT NULL UNIQUE,
  created_at  timestamptz NOT NULL,
  expires_at  timestamptz NOT NULL,
  used_at     timestamptz,
  revoked_at  timestamptz
);
CREATE INDEX refresh_tokens_family_idx ON refresh_tokens (family_id);
CREATE INDEX refresh_tokens_user_idx ON refresh_tokens (user_id);
```

UUIDs are generated by the application (`UUID.randomUUID()`). No backfill. Expired-token cleanup is deferred to Phase 9 (rows are small; the unique hash index keeps lookups fast).

New configuration (`.env.example`): `APP_JWT_SECRET` (required), `APP_JWT_ISSUER`, `APP_AUTH_COOKIE_SECURE`, `APP_BOOTSTRAP_ADMIN_EMAIL`, `APP_BOOTSTRAP_ADMIN_PASSWORD`, `APP_API_DOCS_ENABLED`.

## 5. Edge Cases & Error Handling

| Case | Expected behaviour |
|---|---|
| Email differs only by case or surrounding spaces from an existing one | `409 EMAIL_ALREADY_REGISTERED`; one row |
| Two concurrent registrations with the same email | Unique constraint; the loser gets `409` (constraint violation mapped), never `500` |
| Password of 73+ UTF-8 bytes (e.g. 30 Khmer characters = 90 bytes) | `400 VALIDATION_FAILED` on `password` |
| `accountType: "ADMIN"` or extra `role` property | `400`; no user created |
| Unknown email vs wrong password | Identical status, code, and body |
| Suspended user, correct password | `403 ACCOUNT_SUSPENDED`; wrong password still `401` |
| 6th login attempt in 60 s for same IP+email | `429` with `Retry-After`, even with the correct password |
| 21st login attempt in 15 min for one email, each from a different claimed IP | `429` (per-account limit) |
| Refresh cookie missing, unknown, expired, or revoked | `401 REFRESH_TOKEN_INVALID` |
| Rotated token presented again within 10 s, replacement unused | `200` with a new token; the unused replacement is retired |
| Rotated token presented after 10 s, or after its replacement was exchanged | `401 REFRESH_TOKEN_REUSED`; whole family revoked |
| A retired replacement is presented | `401 REFRESH_TOKEN_REUSED`; whole family revoked |
| Same refresh token sent twice concurrently | Both `200`; one usable token remains |
| Refresh/logout without `X-CSRF-Guard: 1` | `403 CSRF_HEADER_MISSING`, token untouched |
| JWT with bad signature, wrong issuer, or expired | `401 UNAUTHENTICATED` |
| `PATCH /me` with `email`, `role`, `status`, or `id` | `400 MALFORMED_REQUEST`; nothing changes |
| Malformed JSON body | `400 MALFORMED_REQUEST` |
| Unknown path | `404 NOT_FOUND` for authenticated callers; `401` for anonymous (auth runs first) |
| Bootstrap admin email already registered | No change, no error |
| `APP_JWT_SECRET` missing or shorter than 32 bytes | Startup fails with a clear message |
| `next=//evil.example` on login | Ignored; redirect to `/account` |

## 6. Acceptance Criteria → Test Cases

| Criterion (Given / When / Then) | TC ID | Type |
|---|---|---|
| FR-001: Given valid registration data, when submitted, then exactly one account is created and the user is signed in | TC-001, TC-002 | integration |
| FR-001: invalid fields are rejected with field errors | TC-003, TC-009, TC-010 | integration, unit |
| NFR-004: password stored only as an adaptive hash | TC-004 | integration |
| FR-001: valid credentials sign the user in | TC-005 | integration |
| FR-001: Given invalid credentials, when login is attempted, then access is denied without revealing account details | TC-006 | integration |
| FR-001: disabled account is denied | TC-007 | integration |
| FR-001 / D-004: login rate limit | TC-008 | integration |
| FR-001: per-account login limit is independent of client IP | TC-036 | integration |
| FR-019: owner self-registration creates `RESTAURANT_OWNER` | TC-011 | integration |
| FR-019: Given a request for the administrator role, then no administrator is created | TC-012 | integration |
| D-007: first admin comes only from bootstrap config | TC-013 | integration |
| FR-025: refresh issues a new access token and rotates the refresh token | TC-014 | integration |
| FR-025: Given a refresh token already used once, when presented again after 10 s, then it is rejected and the newer token is revoked | TC-015 | integration |
| FR-025: within 10 s and with the replacement unused, the token is exchanged again and one usable token remains | TC-147 | integration |
| FR-025: after the replacement is used, after a retired replacement, or after logout, the session stays revoked | TC-148 | integration |
| FR-025: a reload that loses the new cookie keeps the user signed in | TC-149 | e2e |
| NFR-002-style safety for sessions: concurrent refreshes leave one usable token | TC-016 | integration |
| FR-025: missing/expired/revoked refresh token rejected | TC-017 | integration |
| FR-025: logout revokes the session | TC-018 | integration |
| NFR-004: CSRF protection on cookie endpoints | TC-019 | integration |
| FR-025: suspended accounts cannot refresh | TC-020 | integration |
| FR-002: customer views own profile; unauthenticated denied | TC-021 | integration |
| FR-002: customer updates permitted fields | TC-022 | integration |
| FR-002: Given customer A, when A attempts to change privileged fields or another user's data, then the request is denied and nothing changes | TC-023 | integration |
| NFR-001: non-admins denied admin routes; admin allowed | TC-024 | integration |
| NFR-001: non-owners denied owner routes | TC-025 | integration |
| NFR-004: forged/expired tokens rejected | TC-026 | integration |
| NFR-004: access token claims and lifetime | TC-027 | unit |
| NFR-004: refresh token stored hashed | TC-028 | integration |
| NFR-005: consistent error format without internals | TC-029 | integration |
| FR-025 (web): concurrent refresh calls share one request | TC-030 | unit |
| FR-025 (web): expired access token refreshed transparently | TC-031 | unit |
| NFR-001 (web): protected pages redirect or deny | TC-032 | unit |
| FR-001 / NFR-006 (web): accessible login form errors | TC-033 | unit |
| FR-001, FR-025 (web): register → reload keeps session → logout | TC-034 | e2e |
| FR-019, NFR-001 (web): owner reaches owner page, not admin page | TC-035 | e2e |

## 7. Security / Performance Notes

- Never log passwords, tokens, cookie values, or `Authorization` headers. Auth logs record user id, event, and client IP only.
- The JWT secret, bootstrap password, and database password come from the environment; `.env` is git-ignored.
- `X-Forwarded-For` is trusted only from private-network proxies. The API port must not be exposed publicly in production (Phase 9).
- BCrypt cost 12 takes roughly 200–300 ms per hash on a laptop; login throughput is bounded by design.
- Accepted risk: registration discloses existing emails (§2.6).

## 8. Files Expected to Change

- `apps/api/pom.xml`
- `apps/api/src/main/resources/application.yaml`
- `apps/api/src/main/resources/db/migration/V2__identity.sql`
- `apps/api/src/main/java/com/restaurantbooking/api/common/**`
- `apps/api/src/main/java/com/restaurantbooking/api/identity/**`
- `apps/api/src/test/java/com/restaurantbooking/api/**`
- `apps/web/src/lib/**`, `apps/web/src/components/**`, `apps/web/src/app/**`
- `apps/web/e2e/**`, `apps/web/playwright.config.ts`
- `compose.yaml`, `.env.example`, `README.md`, `AGENTS.md`

## 9. Open Questions

None blocking. Tenant (per-restaurant) checks for NFR-001 are specified in the Phase 3 SPEC.
