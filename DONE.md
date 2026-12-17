# Completed Work - Restaurant Booking Platform

> **Last Updated:** 2026-12-17

## 2026-12-17 - CHORE-058 Owner workspace sidebar layout
- **Req IDs:** FR-023, NFR-006, NFR-009
- **Work:** updated `RestaurantShell.tsx` and `globals.css` (`[data-owner-workspace]`) so every `/owner/restaurants/[id]` page shares Admin's floating cream sidebar (`17rem` vertical nav for all 10 sections on `lg+`, horizontal scrolling pill strip below `lg`), owner profile/sign-out card, canvas wash, and hidden footer while keeping the status header card, setup incomplete dots, and unique `restaurant.name` inside `main` (`TC-144`). Local demo rebuilt; not pushed or deployed.
- **Verification:** `docs/verify/VERIFY-2026-12-17-chore-058-owner-sidebar.md`
- **Verified by:** Antigravity

## 2026-12-17 - CHORE-057 Warm sandstone canvas and hero banners
- **Req IDs:** NFR-006, NFR-009
- **Work:** deepened site background to warm sandstone `#f3ece2` with visible peach/coral radial glow and 24px dot texture so white cards pop; warmed `SiteHeader`; added matching charcoal-terracotta hero banners to `/owner`, `/restaurants`, and `/account`; added a 3-step onboarding companion card beside a single-restaurant card on `/owner` (4 new keys in `en`/`km`). Local demo rebuilt; not pushed or deployed.
- **Verification:** `docs/verify/VERIFY-2026-12-17-chore-057-hero-sandstone.md`
- **Verified by:** Antigravity

## 2026-12-17 - CHORE-056 Site-wide warm background and surface polish
- **Req IDs:** NFR-006, NFR-009
- **Work:** replaced the flat off-white `#fafaf9` body canvas with warm `#faf8f3`, layered peach/coral radial ambient glow and subtle 24px terracotta dot texture (`globals.css`); aligned `--color-paper` so the home hero wave stays seamless; warmed `SiteHeader`, `styles.ts` (`cardClass`, `emptyClass`, `controlClass`, `primaryButtonClass` `#a94424`, `secondaryButtonClass`, `textLinkClass`, `subNavClass`), and Owner `PageTitle` (`font-editorial`). Local demo rebuilt; not pushed or deployed.
- **Verification:** `docs/verify/VERIFY-2026-12-17-chore-056-site-surface.md`
- **Verified by:** Antigravity

## 2026-12-17 - CHORE-055 Owner "My restaurants" list redesign
- **Req IDs:** FR-023, NFR-006, NFR-009; TC-135 and TC-144 Pass (existing tests, unchanged)
- **Work:**
  - `max-w-5xl` page with the heading, a count pill, a subtitle and "Add restaurant" on the right (full width on phones);
  - status summary pills counted in the browser from the list, only for statuses that are present;
  - two-column cards: status accent strip, initials tile, the name as the one link (the whole card is clickable), status badge and sentence, the review reason for rejected and suspended restaurants, last update day, "View public page" for published ones;
  - empty state with an icon tile and "Add your first restaurant"; placeholder cards while loading; the error stays;
  - 6 new strings in en and km; 8 unit tests.
  No API, route or dependency change; no extra request; not deployed.
- **Verification:** `docs/verify/VERIFY-2026-12-17-chore-055-owner-list.md`
- **Verified by:** Claude (Sonnet 5.5)

## 2026-12-17 - CHORE-054 Owner restaurant workspace redesign
- **Req IDs:** FR-023, NFR-006, NFR-009; TC-135, TC-137, TC-142, TC-144 Pass (existing tests, unchanged)
- **Work:**
  - header: name, status badge (draft amber, review sky, published green, changes needed and suspended red), the status sentence, the reason in a red panel, and "View public page" for published restaurants;
  - ten section links as a scrolling strip with icons, edge fades and a dot (with screen-reader text) on Opening hours and Tables when they are not set up; hours and tables are read once in the shell and shared with the Overview;
  - Overview: one guided setup card for draft and rejected restaurants (X of 4, progress bar, next-up step, Set up links, Submit for review), a review card while waiting, a short reminder for a published restaurant that cannot take bookings, today's figures and bookings, and a "How guests will see your restaurant" preview with the real cover photo;
  - new strings in en and km; 5 new icons; 14 unit tests.
  No API, route, database or dependency change; not deployed.
- **Verification:** `docs/verify/VERIFY-2026-12-17-chore-054-owner-workspace.md`
- **Verified by:** Claude (Sonnet 5.5)

## 2026-12-17 - CHORE-053 Admin Reservations redesign
- **Req IDs:** FR-026, NFR-006, NFR-009; TC-173, TC-179 Pass
- **Work:**
  - compact toolbar: dates, reference, Search and a new "Clear filters" on one line from `lg`; the status is a row of toggle chips (All, Confirmed, Completed, Cancelled, Missed) with the backend's own values, replacing the dropdown;
  - "Clear filters" returns to today, any status and no reference, and keeps a restaurant the list is narrowed to;
  - directory: guest with reference tag, restaurant link, date with the restaurant's own zone, guests with an icon, status with its cancellation note, actions (both kept, same names); 85 rem and up has one line per row;
  - phones: cards with the guest on top, then restaurant, date and guests, status and full-width buttons (stacked at 320 px);
  - skeleton in the shape of the list; empty day and no-match states (with Clear filters); the API error keeps "Try again";
  - 3 new strings in en and km; the red Cancel pill is now shared in `ui.tsx` (Cuisines uses it too).
  No API, route or database change; no new dependency; not deployed.
- **Verification:** `docs/verify/VERIFY-2026-12-17-chore-053-reservations-redesign.md`
- **Verified by:** Claude (Sonnet 5.5)

## 2026-12-17 - CHORE-052 Admin Reservations row alignment
- **Req IDs:** FR-026, NFR-006; TC-173, TC-179 Pass
- **Work:** from the owner's screenshot, each reservation row's cells line up on their first line (shared `Row` has an opt-in `top` prop; other lists are unchanged); the status column is wider so "Cancelled by the customer" stays on one line; the date column is wide enough for the time zone on the same line as the time. No API, string or accessible-name change; not deployed.
- **Verification:** `docs/verify/VERIFY-2026-12-17-chore-052-reservations-rows.md`
- **Verified by:** Claude (Sonnet 5.5)

## 2026-12-17 - CHORE-051 Admin Cuisines workspace
- **Req IDs:** FR-022, NFR-006, NFR-009; TC-176, TC-179 Pass
- **Work:**
  - full-width cuisine directory (the permanent form column is gone);
  - header with a count pill and "Add cuisine";
  - instant client-side search by English or Khmer name, accent-insensitive for Latin letters, with a clear button, a "n of N" line and a no-match state;
  - Add and Rename share one native modal dialog (`CuisineDialog.tsx`), which is a bottom sheet on phones: focus on the English field, Cancel, Escape, close button, focus back to the opener, double-submit guard, API errors inside the dialog;
  - Delete stays on the existing `ConfirmDialog`;
  - the page does not scroll behind an open dialog;
  - 13 new strings in en and km; one subtitle reworded.
  No API, route or database change; no new dependency; no counts or pictures invented; not deployed.
- **Verification:** `docs/verify/VERIFY-2026-12-17-chore-051-cuisines-workspace.md`
- **Verified by:** Claude (Sonnet 5.5)

## 2026-12-17 - CHORE-050 Admin Cuisines page restyle
- **Req IDs:** FR-022, NFR-006; TC-176, TC-179, TC-180 Pass
- **Work:** from the owner's screenshot:
  - the add form has full-width pill fields and a terracotta "Add cuisine" button; it shares one line from `md` to `xl` and sits beside the list, sticky, from `xl`;
  - rows show the home page's stock cuisine photo (CHORE-024, matched by keyword, empty alt) or a bowl tile;
  - Rename and Delete are icon pills; the rename form opens in a tinted box on one line;
  - the count is a peach pill.
  - second pass: the rename form has Cancel (and Escape), focus moves into it and back to Rename; TC-176 checks it.
  No API, string or accessible-name change; not deployed.
- **Verification:** `docs/verify/VERIFY-2026-12-17-chore-050-admin-cuisines.md`
- **Verified by:** Claude (Opus 5.5)

## 2026-12-17 - CHORE-049 Admin visual direction 2 (Restroq-inspired)
- **Req IDs:** FR-015, FR-022, FR-024, FR-026 to FR-029, NFR-006, NFR-009; TC-167, TC-170 to TC-180, TC-203 Pass
- **Work:**
  - cream floating sidebar with peach active pill;
  - ivory canvas with a peach wash;
  - bento overview: accounts stacked bar, restaurant status bars, reservations donut, deep "waiting for review" tile, 14-day coral trend chart, monogram review queue, activity tiles;
  - pill controls and pager;
  - Playfair headings (Khmer falls back to Noto Sans Khmer);
  - 3 new keys in en and km.
  Same API calls, routes, names and permissions; no new dependency; not deployed.
- **Verification:** `docs/verify/VERIFY-2026-12-17-chore-049-admin-visual.md`
- **Verified by:** Claude (Opus 5.5)

## 2026-12-17 - CHORE-048 Admin dashboard redesign
- **Req IDs:** FR-015, FR-022, FR-024, FR-026 to FR-030, NFR-006, NFR-009; TC-167, TC-170 to TC-180, TC-203 Pass
- **Work:**
  - sidebar shell; on phones, a row of tabs that scrolls sideways;
  - overview with greeting, totals cards, a 14-day reservations chart (one statistics call per day), review queue and recent activity;
  - list pages as table rows that turn into cards on phones;
  - skeleton, empty and retry states;
  - new en/km keys.
  No API, schema, route or permission change; no new dependency; not deployed.
- **Verification:** `docs/verify/VERIFY-2026-12-17-chore-048-admin-redesign.md`
- **Verified by:** Claude (Opus 5.5)

## 2026-12-16 - CHORE-047 Telegram welcome photo swap
- **Req IDs:** FR-037, FR-038, SPEC-012; GreetingTest (5), BotMenuTest (5), AlertMessagesTest (3), RetryScheduleTest (2), TelegramGreetingIT (6), TelegramMenuIT (6) Pass
- **Work:** added the platform hero screenshot as `apps/web/public/images/telegram-welcome.jpg` (1024×580 JPEG) and updated `Greeting.PHOTO_PATH`, tests, `SPEC-012`, and `RUNBOOK.md` so `/start` and `/help` send the new welcome banner while `hero-palace.jpg` stays unchanged on the site.
- **Verification:** `docs/verify/VERIFY-2026-12-16-chore-047-telegram-photo.md`
- **Verified by:** Antigravity

## 2026-12-16 - CHORE-046 Telegram bot menu in private chats
- **Req IDs:** FR-038, FR-037 (CR-007), SPEC-013; TC-267 to TC-273 Pass (and TC-259 to TC-264, TC-266 rerun), TC-274 manual pending in CHORE-042
- **Work:** persistent 2-column reply keyboard (7 shortcuts, en/km) on the `/start` card; answers for cuisines (approved restaurants only), owners, language switch and guide; hint with the menu for other text in private chats; groups and code linking unchanged; nothing stored. Text only for a non-`https` address.
- **Verification:** `docs/verify/VERIFY-2026-12-16-spec-013-telegram-menu.md`
- **Verified by:** Claude (Opus 5.5)

## 2026-12-16 - CHORE-045 Telegram greeting photo card and alert icons
- **Req IDs:** FR-037 (SPEC-012 §2.2, §2.4 amended at the owner's request), FR-016 (SPEC-011 §2.5 first line); TC-259 to TC-264 and TC-266 Pass
- **Work:** the greeting is a `sendPhoto` with the site's palace picture, an HTML caption with icons and bullets, and buttons with icons; if Telegram cannot fetch the picture, the same greeting goes out as text. Alerts start with 🔔 or ❌ and stay plain text. New Khmer lines join the CHORE-013 review.
- **Verification:** `docs/verify/VERIFY-2026-12-16-chore-045-telegram-look.md`
- **Verified by:** Claude (Opus 5.5)

## 2026-12-16 - CHORE-044 Telegram greeting with links into the platform
- **Req IDs:** FR-037 (PRD-017, CR-006), SPEC-012; TC-259 to TC-264 Pass, TC-265 (manual) pending in CHORE-042
- **Work:** `/start` or `/help` without a code in a private chat gets one English and Khmer welcome with Mini App buttons (`/en`, `/km`, restaurants and reservations in the person's Telegram language) and an "Open in browser" link; text-only for a non-`https` address. Code linking, groups and alerts unchanged; nothing stored. No web, database or API change.
- **Verification:** `docs/verify/VERIFY-2026-12-16-spec-012-telegram-greeting.md` (`./mvnw verify` 110 unit and 177 integration tests pass; security scan clean; trace check and guard tests pass)
- **Verified by:** Claude (Opus 5.5)

## 2026-12-16 - CHORE-043 remove cache mount from API Dockerfile
- **Req IDs:** CHORE-043
- **Work:** removed `--mount=type=cache,target=/root/.m2` from `apps/api/Dockerfile` (`dependency:go-offline` and `package` layers) so multi-tenant builders such as Railway pass Dockerfile validation without a service-specific cache `id`.
- **Verification:** `docker build -t restaurant-booking-api-test apps/api` succeeded; `trace_check.py` and hook tests pass.
- **Verified by:** Antigravity

## 2026-12-14 - Phase 7 admin dashboard
- **Req IDs:** CHORE-012 — FR-015, FR-024, FR-026, FR-027, FR-028, FR-029; administrator interface of FR-020 and FR-022 (SPEC-006)
- **Work:** `V5__admin.sql`; account, password-link, reservation, statistics and restaurant-content endpoints; actor and date filters on the audit log; a live check that the acting administrator is still active; administrator screens in `en` and `km` and the public `/reset-password` page. The admin placeholder is gone.
- **Verification:** `docs/verify/VERIFY-2026-12-14-spec-006-admin-dashboard.md`.
- **Verified by:** Claude (Sonnet 5.5)

## 2026-12-14 - BUG-004 language links before hydration
- **Req IDs:** BUG-004, NFR-009 (TC-181)
- **Work:** the server-rendered language links are `?lang=en|km`; `proxy.ts` redirects them to the same page in that language.
- **Verification:** `docs/verify/VERIFY-2026-12-14-bug-004-language-links.md`.
- **Verified by:** Claude (Sonnet 5.5)

## 2026-12-14 - Phase 7 specification
- **Req IDs:** CHORE-003 — FR-015, FR-024, FR-026..FR-029; administrator interface of FR-020 and FR-022 (PRD-008, PRD-014)
- **Work:** `docs/specs/SPEC-006-admin-dashboard.md` (Approved); TC-150–TC-180 in TEST-PLAN (Not run); FR-026..FR-029 added as Draft and approved by the owner the same day, with SPEC-006 and its §9.1 choices; traceability linked. FR-023 set to Verified in the FRD at the owner's request.
- **Verification:** `python3 .claude/hooks/trace_check.py` → OK.
- **Verified by:** Claude (Sonnet 5.5)

## 2026-12-14 - Phase 6 owner dashboard and booking analytics
- **Req IDs:** CHORE-015 — FR-023; owner interface of FR-006, FR-007, FR-008, FR-009, FR-014, FR-018, FR-020, FR-021; NFR-001, NFR-005, NFR-009, NFR-010 (SPEC-005)
- **Work:** `GET /api/v1/owner/restaurants/{id}/analytics`; owner screens in `en` and `km` for the restaurant list and creation, overview and submission, profile, opening hours, photos, menu, tables, booking rules, reservations and figures. The owner placeholder is gone.
- **Verification:** `docs/verify/VERIFY-2026-12-14-spec-005-owner-dashboard.md`. API 93 unit + 105 integration tests, web 112 unit + 92 e2e runs, guard tests OK, trace check OK. TC-123–TC-146 Pass. FR-023 Verified in traceability (FRD status awaits the owner).
- **Found:** BUG-004 (not fixed).
- **Verified by:** Claude (Sonnet 5.5)

## 2026-12-14 - BUG-003 reload during session refresh signed the user out
- **Req IDs:** BUG-003 — FR-025 (amended by the owner), D-004
- **Work:** `RefreshTokenService` accepts a just-exchanged token again for 10 s while its replacement is unused, retires that replacement and issues a new one. No migration.
- **Changed expectations:** TC-015 now presents the old token after the grace period; TC-016 (8 parallel refreshes) expects all to succeed with one usable token left, not exactly one success.
- **Verification:** `docs/verify/VERIFY-2026-12-14-bug-003-refresh-grace.md`. TC-015, TC-016, TC-147–TC-149 Pass.
- **Verified by:** Claude (Sonnet 5.5)

## 2026-12-14 - Phase 5 customer frontend
- **Req IDs:** CHORE-009 — customer interface of FR-001, FR-002, FR-003, FR-004, FR-005, FR-010, FR-011, FR-012, FR-013, FR-018, FR-025, NFR-002; NFR-006, NFR-009 (SPEC-004)
- **Work:** every page under `/en` or `/km` with a locale proxy and typed message catalogs; home, search and restaurant pages rendered on the server; booking panel, review and confirmation with idempotency keys; reservation list, detail and cancel dialog; account and profile; keyboard, focus, form-error and reflow support. FRD NFR-006 now records WCAG 2.2 Level AA.
- **Fixed during verification:** Khmer dates shown in English in Chrome; a language change leaving the other page mounted (duplicate `<main>` and ids); registration from a `/km` link switching to English; header links moving under the pointer; date fields with no focus outline; a permanent "Loading…" without JavaScript. Also hardened `safeNext` against control characters (present since Phase 2).
- **Verification:** `docs/verify/VERIFY-2026-12-14-spec-004-customer-frontend.md`. API 93 unit + 96 integration tests, web 81 unit + 62 e2e runs, guard tests OK, trace check OK. TC-100–TC-119, TC-121 and TC-122 Pass; TC-120 not run (CHORE-014). NFR-009 Verified in traceability (FRD status awaits the owner); NFR-006 stays Approved.
- **Verified by:** Claude (Sonnet 5.5)

## 2026-12-14 - Phase 5 specification
- **Req IDs:** CHORE-003 — customer interface of FR-001, FR-002, FR-003, FR-004, FR-005, FR-010, FR-011, FR-012, FR-013, FR-018, FR-025, NFR-002; NFR-006, NFR-009 (PRD-001 to PRD-005, PRD-015; D-012)
- **Work:**
  - `docs/specs/SPEC-004-customer-frontend.md`.
  - TC-100–TC-122 in TEST-PLAN (Not run), the axe tooling row, the e2e data rule, and the TC-120 screen-reader checklist (§4.1).
  - Traceability: NFR-006 and NFR-009 moved from Approved-Unspecified to Approved.
  - Owner set FR-004, FR-006, FR-008–FR-014, NFR-001, NFR-002, NFR-003, NFR-005, NFR-008 to Verified in the FRD.
- **Verification:** `python3 .claude/hooks/trace_check.py` → OK.
- **Verified by:** Claude (Opus 5.5)

## 2026-12-14 - Phase 4 tables, availability and reservations
- **Req IDs:** CHORE-008 — FR-004 (`partySize`), FR-005 (`booking` block, TC-053), FR-006, FR-007 (time-zone lock), FR-008, FR-009, FR-010, FR-011, FR-012, FR-013, FR-014, NFR-001, NFR-002, NFR-003, NFR-005, NFR-008 (SPEC-003)
- **Work:**
  - Flyway `V4__reservations.sql`: booking settings on `restaurants`; `dining_tables`; `reservations` with the exclusion constraint `reservations_no_overlap`, a composite table FK and a per-customer idempotency index. `guest_phone` is nullable.
  - Domain: `SlotCalculator` (wall-clock grid, DST gap and overlap) and `TableAllocator`.
  - JDBC repositories.
  - Services and endpoints for owner settings and tables, public availability, customer booking (lock, recheck, retry on `23P01`/`40P01`, Idempotency-Key replay), the customer's list, detail and cancel, and the owner's list, cancel, complete and no-show with audit.
  - Time-zone lock; `partySize` discovery filter; public `booking` block.
- **Fixed during verification:** concurrent conflicting inserts could deadlock (`40P01`) and return 500 (no overbooking); these are now retried. V4 constraint name clash renamed before first apply.
- **Verification:** `docs/verify/VERIFY-2026-12-14-spec-003-reservations.md`. API 93 unit + 96 integration tests, web 40 unit + 10 e2e, guard tests OK, trace check OK, HTTP smoke test on the rebuilt stack. TC-070–TC-099 and TC-053 Pass. Traceability: FR-004, FR-006, FR-008–FR-014, NFR-001, NFR-002, NFR-003, NFR-005, NFR-008 Verified (FRD statuses await the owner).
- **Verified by:** Claude (Opus 5.5)

## 2026-12-14 - Phase 4 specification
- **Req IDs:** CHORE-003 — FR-004 (`partySize`), FR-006, FR-008, FR-009, FR-010, FR-011, FR-012, FR-013, FR-014, NFR-001, NFR-002, NFR-003, NFR-005, NFR-008
- **Work:** `docs/specs/SPEC-003-tables-availability-reservations.md`; TC-070–TC-099 in TEST-PLAN (Not run); traceability rows linked, FR-009–FR-014, NFR-002, NFR-003 moved from Approved-Unspecified to Approved. Owner set FR-003, FR-005, FR-007, FR-018, FR-020, FR-021, FR-022, NFR-010 to Verified in the FRD.
- **Verification:** `python3 .claude/hooks/trace_check.py` → OK; guard self-tests OK.
- **Verified by:** Claude (Opus 5.5)

## 2026-12-14 - Phase 3 restaurant management and discovery
- **Req IDs:** CHORE-007 — FR-003, FR-004, FR-005, FR-006, FR-007, FR-008 (hours), FR-018, FR-020, FR-021, FR-022, NFR-001, NFR-005, NFR-008, NFR-010 (SPEC-002); BUG-002
- **Work:** Flyway `V3__restaurants.sql`; owner restaurants with tenant-scoped access, listing lifecycle and admin moderation, cuisines, weekly hours and date exceptions, images (content-type detection, local storage, public media), menus with exact USD prices, public search/detail/menu, append-only audit log with admin review. Compose `media-data` volume.
- **Fixed:** BUG-002 — `PATCH /api/v1/me` without `phone` cleared the stored phone (Jackson fills absent `Optional` record components with `Optional.empty()`). Request bodies with tri-state fields are now classes with setters; TC-022 extended.
- **Verification:** `docs/verify/VERIFY-2026-12-14-spec-002-restaurants.md`. API 79 unit + 70 integration tests, web 40 unit + 10 e2e, trace check OK. TC-037–TC-069 Pass.
- **Verified by:** Claude (Opus 5.5)

## 2026-12-14 - Phase 3 specification
- **Req IDs:** CHORE-003 — FR-003–FR-008 (hours part), FR-018, FR-020–FR-022, NFR-001, NFR-005, NFR-008, NFR-010
- **Work:** `docs/specs/SPEC-002-restaurant-management-discovery.md`; TC-037–TC-069 in TEST-PLAN; traceability rows linked. Owner set FR-001, FR-002, FR-019, FR-025, NFR-004 to Verified and approved D-017.
- **Verification:** `python3 .claude/hooks/trace_check.py` → OK; guard self-tests OK.
- **Verified by:** Claude (Opus 5.5)

## 2026-12-14 - Phase 2 authentication and authorization
- **Req IDs:** CHORE-006 — FR-001, FR-002, FR-019, FR-025, NFR-001 (role level), NFR-004, NFR-005 (SPEC-001)
- **Work:** API: registration (customer/owner), login, rotating refresh tokens with reuse detection, logout, `/me` profile, role rules for `/api/v1/admin/**` and `/api/v1/owner/**`, RFC 9457 errors, login/registration rate limits plus a per-account login limit, admin bootstrap, OpenAPI at `/api/v1/docs`, Flyway `V2__identity.sql`. Web: in-memory access token, single-flight and cross-tab-locked refresh, `AuthProvider`, `RequireRole`, `/login`, `/register`, `/account`, `/owner`, `/admin`.
- **Verification:** `docs/verify/VERIFY-2026-12-14-spec-001-authentication.md`. API 25 unit + 41 integration tests, web 40 unit + 10 e2e, lint/typecheck clean, trace check OK. TC-001–TC-036 Pass. Open: BUG-001 (client IP behind the web proxy).
- **Verified by:** Claude (Opus 5.5)

## 2026-12-14 - Phase 2 specification
- **Req IDs:** CHORE-003 (FR-001, FR-002, FR-019, FR-025, NFR-001, NFR-004, NFR-005)
- **Work:** `docs/specs/SPEC-001-authentication-authorization.md`; TC-001–TC-035 in `docs/tests/TEST-PLAN.md`; matrix rows for the seven requirements moved to `Approved` with SPEC/TC links. Handed to developer role as CHORE-006.
- **Verification:** `python3 .claude/hooks/trace_check.py` → `[guard:trace_check] OK`; guard self-tests `OK`.
- **Verified by:** Claude (Opus 5.5)

## 2026-12-14 - Requirements approved
- **Req IDs:** CHORE-002
- **Work:** Project owner approved BR-001–BR-005, PRD-001–PRD-008, PRD-011–PRD-015, FR-001–FR-015, FR-018–FR-025, NFR-001–NFR-010 and every decision in `docs/PHASE-0-AUDIT.md` §4 (D-008 production provider still open). PRD-009, PRD-010, FR-016, FR-017 stay Draft (post-MVP). Answered open questions closed in BRD/PRD/FRD. Added the `Approved-Unspecified` matrix status (REQUIREMENT_RULES §4) and taught `trace_check.py` to skip it and to flag such a row once it has SPEC and TC.
- **Verification:** `python3 -m unittest discover -s .claude/hooks -p "test_*.py"` → `Ran 22 tests` `OK` (same in `.codex/hooks`). `python3 .claude/hooks/trace_check.py` → `[guard:trace_check] OK`.
- **Verified by:** Claude (Opus 5.5)

## 2026-12-14 - Phase 1 project foundation
- **Req IDs:** CHORE-004
- **Work:** `apps/api` Spring Boot 4.2.0 (Java 21, Maven wrapper) with Actuator liveness/readiness, Flyway `V1__enable_extensions.sql` (`btree_gist`, `pg_trgm`), UTC JDBC sessions, env-based config with no committed secrets. `apps/web` Next.js 16.5.1 (React 19.3, TS 5.9, Tailwind 4.3) with `/healthz`, `/healthz/ready`, and a same-origin `/api/v1/**` rewrite to the API. Vitest, Playwright, JUnit 5 + Testcontainers 2.0.5 harnesses. Non-root multi-stage Dockerfiles; root `compose.yaml` and `.env.example`. README rewritten; `SETUP.md` removed.
- **Verification:** `docs/verify/VERIFY-2026-12-14-chore-004-foundation.md`. API 8/8 integration tests, web 11/11 unit and 4/4 e2e, lint and typecheck clean, Compose stack healthy, trace check OK.
- **Verified by:** Claude (Opus 5.5)

## 2026-12-14 - Phase 0 audit and guard fixes
- **Req IDs:** CHORE-001, CHORE-005
- **Work:** Audited the repository against the owner brief. Added `docs/PHASE-0-AUDIT.md` (findings, conflicts, decision register D-001–D-015, version choices, roadmap). Added Draft PRD-011–PRD-015, FR-018–FR-025, NFR-009, NFR-010 and their traceability rows; recorded the brief's answers to open questions. Made `.githooks/*` executable; gated `apps/*` code edits; protected `*/db/migration/*`; extended `.gitignore`; fixed the API-PLAN table.
- **Verification:** `python3 -m unittest discover -s .claude/hooks -p "test_*.py"` → 19 tests OK (same for `.codex/hooks`). `python3 .claude/hooks/trace_check.py` → `[guard:trace_check] OK`. `protected_paths.py apps/api/src/main/resources/db/migration/V1__baseline.sql` now reports the path as protected.

## 2026-12-14 - Project preparation package
- **Req IDs:** CHORE-000
- **Work:** Adapted the uploaded agentic project skeleton with initial Restaurant Booking Platform scope, draft BRD/PRD/FRD, traceability matrix, test strategy, architecture proposal, conceptual ERD, API planning notes, and project-specific agent rules.
- **Verification:** Documentation and archive packaging only. Application code, database migrations, and application tests have not been created or run.

## 2026-12-14 - Phase 8 quality hardening (SPEC-007)
- **Req IDs:** CHORE-016, NFR-001, NFR-004, NFR-005, NFR-007, NFR-011 (TC-182..TC-194)
- **Work:** load test (`perf/`), authorization, bad-input and log suites, browser security headers, API description with a committed `docs/api/openapi.json` (served only when enabled), dependency and secret scans, coverage reports, CI workflow (written, never run: no remote).
- **Verification:** `docs/verify/VERIFY-2026-12-14-spec-007-quality-hardening.md`.
- **Verified by:** Claude (Sonnet 5.5)

## 2026-12-15 - Phase 9 deployment preparation (SPEC-008)
- **Req IDs:** CHORE-010, FR-030, FR-031, FR-032, NFR-012, BUG-001 (TC-195..TC-209, TC-212..TC-214); NFR-013..NFR-015 partly
- **Work:** account deletion, retention jobs (`V6`), S3 image storage, production Compose stack with Caddy, encrypted backups and restore, journal settings, runbook. Nothing deployed.
- **BUG-001:** fixed behind Caddy (TC-212). The development stack has no edge proxy and is unchanged.
- **Verification:** `docs/verify/VERIFY-2026-12-15-spec-008-deployment.md`.
- **Verified by:** Claude (Sonnet 5.5)

## 2026-12-15 - CR-002 deleted accounts left out of user statistics
- **Req IDs:** FR-024 (TC-215)
- **Work:** the admin statistics no longer count deleted accounts. FR-030..FR-032 and NFR-012 marked Verified by the owner.
- **Verification:** `docs/verify/VERIFY-2026-12-15-spec-008-deployment.md` §6.
- **Verified by:** Claude (Sonnet 5.5)

## 2026-12-15 - CHORE-018 visual and UX polish
- **Req IDs:** CHORE-018 (NFR-006, NFR-009, NFR-011 rechecked)
- **Work:** styling and layout of the customer, owner and admin screens in `apps/web`. No API, route or behaviour changes.
- **Verification:** `docs/verify/VERIFY-2026-12-15-chore-018-ui-polish.md`.
- **Verified by:** Claude (Sonnet 5.5)

## 2026-12-15 - CHORE-019 shorter cuisine list on the home page
- **Req IDs:** CHORE-019 (NFR-006)
- **Work:** first 12 cuisines shown, the rest behind a disclosure; dialog animation no longer fades.
- **Verification:** `docs/verify/VERIFY-2026-12-15-chore-018-ui-polish.md` §6.
- **Verified by:** Claude (Sonnet 5.5)

## 2026-12-15 - CHORE-020 restaurant page layout
- **Req IDs:** CHORE-020 (NFR-006)
- **Work:** photo mosaic, header, sticky booking panel, compact opening hours, no outline around `main`.
- **Verification:** `docs/verify/VERIFY-2026-12-15-chore-018-ui-polish.md` §7.
- **Verified by:** Claude (Sonnet 5.5)

## 2026-12-15 - CHORE-021 account page layout
- **Req IDs:** CHORE-021 (NFR-006, NFR-009)
- **Work:** account page and reservation cards. One intermittent test failure that predates this work: BUG-005.
- **Verification:** `docs/verify/VERIFY-2026-12-15-chore-018-ui-polish.md` §8.
- **Verified by:** Claude (Sonnet 5.5)

## 2026-12-15 - CHORE-022 header redesign
- **Req IDs:** CHORE-022 (NFR-006, NFR-009)
- **Work:** header layout and language control. BUG-005 is still open.
- **Verification:** `docs/verify/VERIFY-2026-12-15-chore-018-ui-polish.md` §9.
- **Verified by:** Claude (Sonnet 5.5)

## 2026-12-15 - CHORE-023 and CHORE-024 full web redesign
- **Req IDs:** CHORE-023, CHORE-024 (NFR-006, NFR-009, NFR-011)
- **Work:** new palette and type, sticky header with account and phone menus, footer, photo home page with cuisine carousel and benefits, About page, cards, restaurant page icons, booking steps, auth layout and password toggle. CHORE-023 was Antigravity's unfinished auth layout, taken over by Claude.
- **Work (follow-up):** home page and header restyled to the owner's reference screenshot, without features the platform lacks (ratings, favourites, offers, notifications).
- **Verification:** `docs/verify/VERIFY-2026-12-15-chore-024-redesign.md` (§6 for the follow-up).
- **Verified by:** Claude (Opus 5.5)

## 2026-12-15 - CHORE-025 motion and interaction pass
- **Req IDs:** CHORE-025 (NFR-006, NFR-011)
- **Work:** CSS motion system (easing values, load entrances, scroll-driven reveals, spring and sweep effects), applied to the home hero, search, cuisine tiles, restaurant cards, promo, footer links, results, restaurant photos, time slots, booking steps, reservations, buttons, fields, the password toggle, alerts and dialogs. No new dependency, no backend change, no invented data. Everything is off under reduced motion.
- **Verification:** `docs/verify/VERIFY-2026-12-15-chore-025-motion.md`
- **Verified by:** Claude (Opus 5.5)

## 2026-12-15 - CHORE-026 home hero slideshow
- **Req IDs:** CHORE-026 (NFR-006, NFR-011)
- **Work:** the home hero background cross-fades every 7 seconds between four local photos (Angkor Wat, Phnom Penh riverside, the Royal Palace at night, a candle-lit dinner), each with a slow zoom. There is a pause/play button and a button per photo (WCAG 2.2.2). The slideshow starts paused under reduced motion and does not advance in a hidden tab. A photo is fetched only when it is shown or, while playing, next.
- **Work (follow-up):** at the owner's request the visible dots and pause bar were removed; the pause button now appears only on keyboard focus (WCAG 2.2.2).
- **Verification:** `docs/verify/VERIFY-2026-12-15-chore-025-motion.md` §6, §7
- **Verified by:** Claude (Opus 5.5)

## 2026-12-15 - CHORE-027 Khmer owner banner
- **Req IDs:** CHORE-027 (NFR-006, NFR-009)
- **Work:** the owner banner's photo fades in with a CSS mask instead of a hard edge, the text column stops before the photo, and the Khmer heading uses balanced wrapping.
- **Verification:** `docs/verify/VERIFY-2026-12-15-chore-025-motion.md` §8
- **Verified by:** Claude (Haiku 5.5)

## 2026-12-15 - CHORE-028 owner section, dark style
- **Req IDs:** CHORE-028 (NFR-006, NFR-009); replaces the CHORE-027 layout
- **Work:** the owner banner and the benefits panel became one dark block with the photo fading in and the benefits as cards inside it; stacked on tablets and phones.
- **Verification:** `docs/verify/VERIFY-2026-12-15-chore-025-motion.md` §9
- **Verified by:** Claude (Sonnet 5.5)

## 2026-12-15 - CHORE-029 My reservations page redesign
- **Req IDs:** CHORE-029 (NFR-006, NFR-009)
- **Work:** new reservation card (orange date tile, icons, whole-card link, two columns on desktop); the Khmer month on the tile, which showed English.
- **Verification:** `docs/verify/VERIFY-2026-12-15-chore-025-motion.md` §10. The full e2e run had one BUG-005 failure (TC-144, an owner page), recorded there.
- **Verified by:** Claude (Sonnet 5.5)

## 2026-12-15 - CHORE-030 About page, premium editorial redesign
- **Req IDs:** CHORE-030 (NFR-006, NFR-009)
- **Work:** new About page (hero, story, mission, three feature cards, real restaurant count, closing call to action); ivory, forest and terracotta palette; Playfair headline font; Khmer text added (needs the native-speaker review, CHORE-013); `/about` added to the axe test.
- **Verification:** `docs/verify/VERIFY-2026-12-15-chore-025-motion.md` §11. The full e2e run had two BUG-005 failures that passed on re-run.
- **Verified by:** Claude (Sonnet 5.5)

## 2026-12-15 - CHORE-031 My reservations dashboard
- **Req IDs:** CHORE-031 (NFR-006, NFR-009)
- **Work:** header, three real-count summary cards, Upcoming/Past/Cancelled tabs, search, photo reservation cards with View/Cancel/Call, welcome empty state, skeleton and error states; Khmer text for every new key.
- **Verification:** `docs/verify/VERIFY-2026-12-15-chore-025-motion.md` §12. Full e2e run 130 of 130.
- **Verified by:** Claude (Sonnet 5.5)

## 2026-12-15 - CHORE-032 Account page redesign
- **Req IDs:** CHORE-032 (NFR-006, NFR-009)
- **Work:** two-column account dashboard (compact profile card, account menu, summary cards, Your Dining Experiences with three tabs); the reservation card now sizes itself by its own width and has a smaller inset photo; Khmer text for every new key.
- **Verification:** `docs/verify/VERIFY-2026-12-15-chore-025-motion.md` §13. Full e2e run 132 of 132.
- **Verified by:** Claude (Sonnet 5.5)

## 2026-12-15 - CHORE-034 Glass style removed
- **Req IDs:** CHORE-034 (NFR-006); undoes CHORE-033 at the owner's request
- **Work:** the glass classes, the glass hero search frame and headline panel, the badge tints, the owner-card frost and the About closing-card panel, and `e2e/glass.spec.ts`, are gone. The pages are as they were after CHORE-032.
- **Verification:** `docs/verify/VERIFY-2026-12-15-chore-025-motion.md` §14
- **Verified by:** Claude (Sonnet 5.5)

## 2026-12-15 - CHORE-035 HeroUI pilot: Tabs on the Account page
- **Req IDs:** CHORE-035 (NFR-006, NFR-011)
- **Work:** added `@heroui/react` and `@heroui/styles` 3.2.9 (owner request: use HeroUI in small parts). Only its theme, utilities, variants and the tabs styles are imported in `globals.css`. The Upcoming/Past/Cancelled switch in "Your Dining Experiences" is now HeroUI `Tabs` (real tab roles, arrow keys). HeroUI's accent is the brand orange-700 and its muted text is stone-700.
- **Verification:** `docs/verify/VERIFY-2026-12-15-chore-025-motion.md` §15. Full e2e run 132 of 132.
- **Verified by:** Claude (Sonnet 5.5)

## 2026-12-15 - CHORE-036 Aceternity-style motion in four places
- **Req IDs:** CHORE-036 (NFR-006, NFR-009)
- **Work:** a sliding highlight behind restaurant cards (home and `/restaurants`); a spotlight in the home hero; the owner benefits as a bento grid whose tiles lean toward the pointer; the home heading's place name flipping through four provinces, with a visible pause button. All in CSS and small client components; no animation library is shipped.
- **Verification:** `docs/verify/VERIFY-2026-12-15-chore-025-motion.md` §16. Full e2e run 152 of 152.
- **Verified by:** Claude (Sonnet 5.5)

## 2026-12-16 - CHORE-037 Mobile layout pass
- **Req IDs:** CHORE-037 (NFR-006, NFR-009)
- **Work:** on phones (under 640 px): the header menus open as a full-width panel instead of hanging off the left of the screen; the home page's newest restaurants are a swipe row (page about 40% shorter); the restaurant search filters sit two to a row; footer links and the restaurant page's phone and website links are at least 32 px tall.
- **Verification:** `docs/verify/VERIFY-2026-12-15-chore-025-motion.md` §17. Full e2e run 166 passed, 2 skipped by design.
- **Verified by:** Claude (Opus 5.5)

## 2026-12-16 - CHORE-038 Backend and frontend checked together
- **Req IDs:** CHORE-038 (NFR-007, SPEC-004 §2.4)
- **Work:** new unit test `src/lib/api/contract.test.ts`: every request the web app can make (62 API functions, plus the literal sign-in, profile, refresh and server-page reads) must be an operation in `docs/api/openapi.json`. `createTable` no longer accepts `active`, which the API rejects on create.
- **Verification:** `docs/verify/VERIFY-2026-12-15-chore-025-motion.md` §18. Backend `./mvnw verify` 96 unit and 145 integration tests passed; web 222 unit tests passed.
- **Verified by:** Claude (Opus 5.5)

## 2026-12-16 - CHORE-039 Directions link on the restaurant page
- **Req IDs:** FR-033 (PRD-003; SPEC-009; CR-003 on D-014)
- **Work:** the public restaurant page shows "Directions in Google Maps" (km: "ផ្លូវទៅកាន់ហាងក្នុង Google Maps") under the address when the restaurant has coordinates: a plain link to `https://www.google.com/maps/dir/?api=1&destination=LAT%2CLNG`, new tab, `rel="noopener noreferrer"`, an arrow icon and a screen-reader "(opens in a new tab)". Nothing is loaded from Google; the CSP is unchanged. New `src/lib/maps.ts`; e2e seed option `coordinates`.
- **Verification:** `docs/verify/VERIFY-2026-12-16-spec-009-directions-link.md`: TC-216 to TC-220 pass; unit 226 passed; e2e 172 passed, 2 skipped; lint, typecheck, trace check and hook tests OK.
- **Verified by:** Claude (Opus 5.5)

## 2026-12-16 - CHORE-040 Phone and walk-in bookings entered by the owner
- **Req IDs:** FR-034 (PRD-016, PRD-007; SPEC-010; CR-004 on SPEC-005 §9.2)
- **Work:** `POST /api/v1/owner/restaurants/{id}/reservations` (Idempotency-Key; `201`, or `200` on replay) for `PHONE` and `WALK_IN` bookings at a published restaurant: within opening hours, no more than 30 minutes in the past, automatic or chosen table, through the same exclusion constraint and retry helper (`BookingAttempts`) as online bookings, audit `RESERVATION_CREATED`. Migration `V7__owner_bookings.sql` (`source`, `created_by_user_id`, optional customer). Owner reservations page: a "New phone or walk-in booking" form in `en` and `km`; "Phone"/"Walk-in" labels in the owner and admin lists.
- **Verification:** `docs/verify/VERIFY-2026-12-16-spec-010-owner-bookings.md`: TC-221 to TC-235 pass; API 101 unit and 156 integration tests; web 235 unit tests; e2e 178 passed, 2 skipped; NFR-007 load test p95 23 ms and 24.99 ms, 0 failed; lint, typecheck, trace check and hook tests OK. FR-034 Verified in traceability (FRD status awaits the owner).
- **Verified by:** Claude (Opus 5.5)

## 2026-12-16 - CHORE-041 Telegram booking alerts
- **Req IDs:** FR-016, FR-035, NFR-016 (PRD-009; SPEC-011; CR-005 on D-009)
- **Work:** Migration `V8__telegram_alerts.sql`. An outbox (`notifications`) written in the booking's transaction for online bookings, customer cancellations and administrator cancellations; a scheduled sender with 5 tries over 31 minutes. A single long-poll reader of Telegram (advisory lock) links chats with one-time codes (15 minutes, at most 3 chats). Owner endpoints `GET …/telegram`, `POST …/telegram/link-codes`, `DELETE …/telegram/chats/{chatId}` with audit `TELEGRAM_CHAT_LINKED`/`TELEGRAM_CHAT_REMOVED`. Retention of 30 days for alerts. Owner page "Telegram alerts" in `en` and `km`; the reservations page reads `?date=`. Off when `APP_TELEGRAM_BOT_TOKEN` is empty. A stub Telegram for the e2e and load stacks; RUNBOOK §8.1.
- **Verification:** `docs/verify/VERIFY-2026-12-16-spec-011-telegram-alerts.md`: TC-236 to TC-256 and TC-258 pass. API 106 unit and 172 integration tests; web 245 unit tests; e2e 183 passed, 1 failed (TC-144 mobile, the BUG-005 step), 2 skipped; load test with alerts on p95 20.14 ms and 23.15 ms, 0 failed, 588 alerts sent; scans clean. NFR-016 Verified. TC-257 (manual, real bot) is CHORE-042.
- **Verified by:** Claude (Opus 5.5)

## 2026-12-16 - BUG-005 lost language-switch click after page load
- **Req IDs:** BUG-005, NFR-009 (TC-144, TC-178)
- **Work:** The language links in the header were rendered twice: a placeholder from the server, then new `<a>` elements once the page path was known. A tap whose press and release straddled that swap fired no click. `LanguageSwitcher` now renders the links once and only changes their `href`. The path is read in a child that renders nothing. Unit test for the kept elements.
- **Verification:** `docs/verify/VERIFY-2026-12-16-bug-005-language-click.md`: TC-144 and TC-178 on mobile 120 of 120 runs passed (before: 11 of 166 failed), desktop 60 of 60; web 246 unit tests; e2e 179 passed, 1 failed (a different flake, now BUG-006); lint, typecheck, scans, trace check and hook tests OK.
- **Verified by:** Claude (Opus 5.5)

