# Lessons Learned - Restaurant Booking Platform

> Add verified engineering lessons here. Do not add assumptions as lessons.


## 2026-12-14 - Guards
- `dangerous_cmd` blocks any redirect to `/dev/null` (pattern `>\s*(nul|/dev/null)`). Drop the redirect or write to a file in a temp directory instead.
- Git hooks in `.githooks/` must be executable (`chmod +x`), or git skips them with only a hint. Run `git config core.hooksPath .githooks` after each clone.
- `requirement_gate.code_globs` matches repo-relative paths with `fnmatch`; application code lives under `apps/`, so `apps/*` must stay in the list.

## 2026-12-14 - Foundation
- Spring Initializr only generates Spring Boot 4.x; Boot 3.5 open-source support ended 2026-06-30. Initializr writes the parent version as `4.2.0.RELEASE`, but Maven Central publishes `4.2.0`, so fix the POM after generating.
- The PostgreSQL JDBC driver sets the session `TimeZone` from the JVM default zone. `hibernate.jdbc.time_zone=UTC` does not change it, so plain JDBC and `now()` would see local time. `spring.datasource.hikari.connection-init-sql: SET TIME ZONE 'UTC'` fixes it; `FlywayMigrationIT.databaseSessionUsesUtc` guards it.
- Spring Boot 4 test classes moved: `RestTestClient` needs `@AutoConfigureRestTestClient` (`org.springframework.boot.resttestclient.autoconfigure`); `LocalServerPort` is in `org.springframework.boot.test.web.server`.
- Next.js `rewrites()` are fixed at `next build`, so `API_ORIGIN` must be set at build time (Docker build arg). `/healthz/ready` reads it at runtime.
- A `package-lock.json` in a parent folder makes Next.js guess the wrong workspace root; `turbopack.root` and `outputFileTracingRoot` are pinned to `apps/web`.
- With `output: "standalone"`, run `npm run start:standalone`, not `next start`.
- `vitest@5` needs `@types/node` 22 or 24+; the Next template ships `^20`.
- PostgreSQL 18 images store data under `/var/lib/postgresql/<major>/`; mount the volume at `/var/lib/postgresql`.
- Host port 5432 may already be taken on a developer machine; set `DB_PORT` in `.env` (for example `55432`).
- macOS has no `timeout` command; do not use it in scripts meant for macOS.

## 2026-12-14 - Authentication (SPEC-001)
- The Next.js rewrite proxy does not add `X-Forwarded-For` and passes a client-supplied one through unchanged (`base-server.js` only sets it with `??=`; external rewrites skip even that). Never key security decisions on the client IP seen behind it; see BUG-001 / audit D-017.
- Strict refresh-token reuse detection signs users out if two tabs refresh with the same cookie. Serialise refreshes with one in-flight promise per tab and `navigator.locks` across tabs.
- Next.js renders its own empty `role="alert"` route announcer; scope Playwright alert locators to `getByRole("main")`.
- A client route guard that redirects anonymous users to `/login?next=…` races an explicit sign-out's own navigation. Track a "signing out" state that resets on route change.
- `eslint-plugin-react-hooks` rejects `setState` inside `useEffect`; reset state on prop/route change during render instead.
- `@testing-library/react` only auto-cleans the DOM when Vitest globals are on; this project registers `cleanup` in `vitest.setup.ts`.
- Hibernate schema validation rejects a `String` field mapped to `char(n)` (`bpchar`); use `varchar(n)`.
- With Spring Security active, unknown paths and wrong methods return `401` for anonymous callers before Spring MVC sees them; tests for `404`/`405` mapping must authenticate.
- Spring Boot 4 uses Jackson 3 (`tools.jackson.*`); annotations stay in `com.fasterxml.jackson.annotation`.
- Testcontainers can fail once with `Could not connect to Ryuk` (Docker socket broken pipe); rerun before debugging code.

## 2026-12-14 - Restaurant management (SPEC-002)
- Jackson 3 fills an absent `Optional<T>` record component with `Optional.empty()`, the same as JSON `null`. Records cannot express "absent = unchanged, null = clear". Use a class whose setters wrap the value (`Optional.ofNullable`); Jackson calls setters only for present properties. This caused BUG-002 in `PATCH /me`.
- Jackson coerces a JSON number into a `String` field. To reject `"amount": 12.5`, bind the field as `Object` and require `instanceof String`.
- A partial unique index (one cover image per restaurant) can fail when one `UPDATE` both clears the old cover and sets the new one; use two statements (clear, then set).
- `MultipartBodyBuilder` pulls in reactive-streams; in servlet tests build multipart bodies with `LinkedMultiValueMap` and `HttpEntity` parts.
- Spring Framework 7's `ResponseEntityExceptionHandler` already handles `MaxUploadSizeExceededException` (413); adding another handler for it causes an ambiguous-handler error.
- Spring Security keeps a controller-set `Cache-Control`, so immutable caching for media works without security changes (TC-063).
- Named Docker volumes are created with the mount point's ownership from the image: create the directory and `chown` it in the Dockerfile so the non-root user can write.
- The integration tests share one database and the bootstrap admin is limited to 5 logins per minute; tests reuse one admin session and filter results by a unique name token.

## 2026-12-14 - Reservations (SPEC-003)
- An exclusion constraint does not only raise `23P01`. Two concurrent inserts that conflict can wait on each other and fail with a deadlock (`40P01`, which Spring turns into `PessimisticLockingFailureException`). Retry both. Run concurrency tests several times: a single green run hid this, and 2 of 3 repeats returned 500.
- The PostgreSQL driver is a runtime dependency, so `PSQLException` cannot be referenced. Read `SQLException.getSQLState()` from `NestedExceptionUtils.getMostSpecificCause(ex)`, and tell unique indexes apart by the constraint name in the message.
- Naming a table check `<table>_<column>_check` can collide with the name PostgreSQL generates for a column-level `CHECK` on that column (`42710 already exists`). Give table-level checks descriptive names.
- Idempotency: two requests with the same key serialize on the customer row lock. The second must recheck the key *after* the lock; otherwise it sees the first reservation as an overlap and returns 409 instead of a replay.
- `SELECT ... FOR UPDATE` with joins locks every joined row; use `FOR UPDATE OF <alias>` to lock only the reservation.
- A Hibernate native query auto-flushes dirty entities first. The time-zone lock check runs after the change is applied in memory, so it relies on the transaction rolling back when it throws.
- Concurrency ITs need real parallel HTTP requests (JDK `HttpClient` against `@LocalServerPort`, started together by a latch). `RestTestClient` calls in a loop are sequential.

## 2026-12-14 - Customer frontend (SPEC-004)
- Chrome has no Khmer `Intl` date, number or collation data (checked in 159 and 160): it silently formats in English. Node has it, so server-rendered checks pass while browser-rendered text is wrong. Assert on text drawn in the browser, and look at screenshots.
- With `cacheComponents`, Next.js keeps earlier routes mounted but hidden (React `<Activity>`), including the whole layout when the `[locale]` root param changes. Use a full page load to change language, `useId` or page-specific ids, and `getByRole` or `filter({ visible: true })` in Playwright.
- With `cacheComponents`, a request-time `notFound()` keeps status `200`, and the not-found view needs JavaScript.
- A page behind a streamed Suspense fallback is empty without JavaScript; `export const instant = false` without Suspense renders it fully.
- Cookie writes in `proxy.ts` run for link prefetches too. Only record a preference when `sec-fetch-dest` is `document`.
- Header items that appear after the session check can move other links under a click. It showed up as an e2e test that failed now and then.
- Playwright: text matching skips `<noscript>`; `getByLabel` includes `<option>` text for a select wrapped in its label, so use `getByRole("combobox")`.
- Chromium date inputs don't match `:focus-visible` (focus is inside their parts); style `:focus-within` too.
- The API's per-IP auth limits block a parallel e2e run; use `compose.e2e.yaml` and never send spoofed `X-Forwarded-For`.
- A reload during an in-flight token refresh loses the rotated cookie, so strict reuse detection revokes the session (BUG-003). `navigator.locks` does not help: the lock is released when the page unloads. To reproduce, proxy the web server and delay the refresh response. Fixed with a 10 s grace period while the replacement is unused (SPEC-001 §2.5); check for a used replacement both before and after retiring the unused ones.

## 2026-12-14 - Owner dashboard (SPEC-005)
- A form over data that reloads needs a field-by-field merge. Keeping the whole draft when anything was edited would send stale values for untouched fields in the next `PATCH` and undo another change (`components/owner/useDraft.ts`).
- Screen-reader-only text inside a button ("Delete<span class=sr-only>: Table T1</span>") can yield "Delete : Table T1" as the accessible name, because the positioned span is a block. Match names with `\s*` (`e2e/support/owner.ts`).
- Wait for something that only exists after hydration before clicking a header link: the server HTML of the language switcher points at `/` (BUG-004). The desktop run hit it; the mobile run happened to pass.
- Status badges contain a hidden icon character, so `getByText("Cancelled", { exact: true })` finds nothing. Assert with `toContainText` on the row or definition.


## 2026-12-14 - Links in a Suspense fallback (BUG-004)
- A fallback for `usePathname`/`useSearchParams` is what the server sends, so it cannot know the path. A query-only href (`?lang=km`) stays on the current page without knowing it; `proxy.ts` then redirects. Without JavaScript it is the only version a visitor gets, so test it with `javaScriptEnabled: false`.

## 2026-12-14 - Admin dashboard (SPEC-006)
- A test that used "404 means authorization passed" breaks when the route arrives (`AuthorizationIT`, TC-024). Expect it to need updating when a placeholder path gets built.
- Access tokens outlive a suspension by 15 minutes, so admin routes check the account in the database on every request (`ActiveAdminCheck`). A test cannot call them with a token for a user that does not exist.
- Screens that show catalogue data (cuisines, provinces) must use `cuisineName` and `provinceKey`; the API's `name`/`nameEn` is English. Axe and "page is Khmer" checks did not notice, so TC-178 now asserts both names.
- Admin pages have two `role="status"` elements (the notice region and the result count) and the section nav adds `listitem`s: filter by text in e2e locators.
- The local database keeps every e2e run's rows, including administrator accounts made by TC-172. Search by a unique word in e2e tests; never count absolute totals.

## 2026-12-14 - Quality hardening (SPEC-007)
- OSV-Scanner on `pom.xml` alone lists only the declared dependencies (20 here, against 116 resolved). Scan a CycloneDX list of the whole tree.
- springdoc describes only what it can see: success statuses set in the method body, query parameters read by hand and error responses are missing. `@ApiDoc` states them, and `OpenApiIT` fails when the committed `openapi.json` differs.
- The authorization matrix fails when an endpoint is added without a row. Add the row with the endpoint.
- A security header test needs a provoked violation, or an empty violation list proves nothing.
- k6 reports `http_reqs` per second over the whole run, warm-up and other scenarios included. Divide the count by the measured duration.
- A customer may hold 5 upcoming reservations, so a booking load test needs more accounts than bookings / 5.

## 2026-12-15 - Deployment preparation (SPEC-008)
- A test class with its own properties gets its own Spring context and database. Static caches in test helpers must be keyed by database, or they pass alone and fail in the full run.
- Adobe S3Mock accepts anonymous requests. Use an S3 server that checks credentials (versitygw) to test that a bucket is private.
- PostgreSQL treats TERM as "wait for all clients"; a restart test must send INT, as the official image's stop signal does.
- Java heap percentages follow the host's memory unless the container has a limit.
- The local database keeps every e2e run's rows; the unpaged cuisine screen now nears the 30 s test timeout. Run the suite on a throwaway Compose project for a clean result.

## 2026-12-15 - Full redesign (CHORE-023, CHORE-024)
- Two agents shared one checkout: Antigravity left uncommitted work under CHORE-023, and Claude took the same ID and overwrote `SiteHeader.tsx` before seeing it. Its version was lost. Before editing, read `git status` and the TODO board for other owners' `in-progress` rows, and commit or stash in-progress work before another agent starts.
- The web app has no Prettier config. `npx prettier` defaults to 80 columns and rewraps whole files; the code is written to 120. Use `--print-width 120`, on changed files only.
- `git apply --include` takes a glob, so `[locale]` in a path is a character class and silently matches nothing. Escape it: `\[locale\]`.
- A client component that calls `usePathname` must sit inside `<Suspense>`, or `next build` fails to prerender every page with that header (`CLIENT_HOOK_DYNAMIC`).
- Playwright `getByLabel("Password")` also matches a "Show password" button. Use `{ exact: true }`.

## 2026-12-15 - Motion (CHORE-025)
- Do not animate an element on load that an end-to-end test acts on straight away, such as a form card or list items you click. Playwright waits for it to stop moving and retries with a different scroll alignment. The page then ends up scrolled elsewhere, and axe flagged a link hidden under the sticky header (`target-size`). The fix was to remove those two entrances, not to change the test.
- Axe measures transformed boxes. A reveal that scales an image makes its box overlap nearby links. Reveal images with `clip-path`, which leaves the box alone.
- Never fade text in. Use translate and clip: half-transparent text fails the contrast scan while it lasts.
- Scroll-driven reveals (`animation-timeline: view()`) need no script, and they leave content that is already on screen where it is. Wrap them in `@supports`.
- In this repo's bash 3.2, a heredoc containing backticks is refused. Put such scripts in a scratch file and run that file.

## 2026-12-15 - Glass style tried and removed (CHORE-033, CHORE-034)
- The owner tried a glass style on the home hero, owner section and About card and asked for it to be removed: dark translucent panels over photos were not wanted. Do not reintroduce glass without an explicit request.
- Axe cannot measure text over a photo (it reports "incomplete", not a violation). A translucent panel over a photo passes the scan whatever its contrast, so work the sums from the tint's alpha against the worst backdrop.

## 2026-12-15 - HeroUI (CHORE-035)
- HeroUI v3 (`@heroui/react` 3.2.9) works with React 19 and Tailwind 4. Import only the parts used: `@heroui/styles/themes/default`, `utilities`, `variants` and `components/<name>.css`. The component CSS uses HeroUI's own `@apply status-focused`, so it fails to build without `utilities` and `variants`.
- Its defaults are blue accent and a pale muted text (3.9:1 on its tab bar). Override `--accent` and `--muted` after the imports, and cancel the hover opacity fade on tabs, or axe fails colour-contrast.
- Tabs that switch client state are `Tabs`; links that change the URL (the My reservations page) stay a `<nav>` of links.

## 2026-12-15 - Aceternity-style effects (CHORE-036)
- Measure the script cost before keeping an animation library. `motion` with layout animation (`layoutId`) added 56 KB gzip to the home page, and with only the animation features still 39 KB. The same effects in CSS keyframes and a few lines of script cost 1.3 KB. Aceternity's components are copy-paste; keep the effect and drop the library when it is only a highlight, a tilt or a word swap.
- An inline grid takes its baseline from its first in-flow item. Giving a hidden accessible copy `relative` and `sr-only` together made it a 1 px box that pulled the whole flipping word a line down, because `relative` wins over `absolute` in Tailwind's order. Use plain `sr-only` alone.
- To stop a changing word from moving the lines around it, lay every candidate in the same grid cell and let the cell be as wide as the longest. Draw those candidates with `before:content-[attr(data-word)]` so they are not text in the heading (not selectable, not found, not in `textContent`).
- A heading whose parts sit in separate boxes gets spaces in its accessible name at the box edges, even in Khmer, which has none. A test comparing the name must allow one optional space there.
- A test that moves the mouse over an element must scroll it into view first, or the pointer goes outside the window and nothing is hovered. A highlight that slides sideways on a desktop grid slides down on a one-column phone grid.

## 2026-12-16 - Mobile pass (CHORE-037)
- A menu anchored `right-0` to its button runs off the left of a phone screen when the button is mid-header. Audit with the menu closed misses it only if the panel is `display: none`; here it was measured at x = -115 px. On phones, open such panels as `fixed inset-x-3` under the header. The header's `backdrop-filter` makes it the containing block of fixed children, so `top-16` is measured from the header.
- A scroll-driven `.reveal` (`animation-timeline: view()`) inside a sideways-scrolling row never finishes, because the row is now the nearest scroller and does not scroll vertically. Turn the reveal off inside the row.
- Playwright `getByLabel` on a `<select>` wrapped in its `<label>` does not match the label text alone: the name includes the chosen option. Find selects by `name` in layout tests.

## 2026-12-16 - Contract between web and API (CHORE-038)
- The API runs with `fail-on-unknown-properties: true`: a field the web sends that the request schema lacks is a 400, not ignored. Keep the web's request types exact per operation (create and patch differ: `TableCreate` has no `active`).
- To check web URLs against `openapi.json`, run the API functions with a stubbed `fetch` and a stand-in argument (a Proxy that turns into "p1"), not a regex over the source: most URLs are built from helpers. Arguments that are path segments (such as `moderate`'s action) need their real values.

## 2026-12-16 - Directions link (CHORE-039)
- `page.waitForLoadState("networkidle")` never settles on the restaurant page (it times out at 30 s); wait for `load` or for a visible element instead.
- To prove a page fetches nothing from another origin, count every request in the listener and assert the count is above zero, so a listener that never fires cannot pass the test by accident.
- The new Khmer strings (`restaurant.directions`, `common.opensInNewTab`) belong in the native-speaker review (CHORE-013).

## 2026-12-16 - Owner-entered bookings (CHORE-040)
- Run the tenant check before validating the body. Otherwise another owner's request with a bad body gets `400` and learns the restaurant exists; `AuthorizationMatrixIT` caught this.
- A form that opens inside a page brings its own `role="status"` region, so `page.getByRole("status")` matches two elements while it is open. Scope the locator (`getByRole("main")`, or the form) and wait for the form to close first.
- After focus moves to the first invalid field the page scrolls, and axe counts a link under the sticky header as an overlapping target (`target-size`). Scroll to the top before scanning again; `scroll-padding-top` already keeps the focused field clear of the header.
- To turn a restaurant's local date and time into an instant in the browser, try the zone's offset from 12 hours before and 12 hours after, and keep the candidates that show the requested wall time. Test a daylight-saving overlap and a gap (Europe/Berlin); Phnom Penh has neither.
- The new Khmer strings (`owner.booking.*`, `reservations.sourceName`, `errors.RESTAURANT_NOT_PUBLISHED`, `admin.audit.actions.RESERVATION_CREATED`) belong in the native-speaker review (CHORE-013).

## 2026-12-16 - Telegram alerts (CHORE-041)
- A PostgreSQL session advisory lock taken on a pooled (Hikari) connection survives `close()`, because the pool keeps the session open. Unlock explicitly before closing, or a restarted poller waits for a lock its own pool still holds.
- Several Spring test contexts each start their own `SmartLifecycle` threads. With a shared stub server, keep the background poller on in one context only: `OpenApiIT` and `TelegramOffIT` set `app.telegram.bot-token=` empty.
- JDBC returns a PostgreSQL `smallint` as `Integer`, not `Short`; `containsEntry("attempts", (short) 5)` fails with a message that shows `5` on both sides.
- jsdom computes `Open in Telegram(opens in a new tab)` for `text<svg/><span class="sr-only"> (opens…)</span>`, without the space a browser keeps. Match such link names with `\s*`.
- Turbopack does not build with a symlinked `node_modules` ("Could not find the Next.js package"); a scratch worktree needs its own `npm ci`.
- The load-test seed must link Telegram chats, or "alerts on" queues nothing and TC-256 measures nothing extra (`perf/seed.sql`).

## 2026-12-16 - Lost clicks right after page load (BUG-005)
- A browser fires `click` only when press and release land on the same element (or their nearest common ancestor). If React replaces an element between the two, as when a Suspense fallback gives way to the resolved content, the click is lost: no handler runs and a link does not navigate. Keep interactive elements outside boundaries that resolve after hydration, and change their attributes instead (`LanguageSwitcher`).
- The same happens when layout moves between press and release: the release lands on another element and the click goes to their common ancestor (BUG-006).
- To see it, log `pointerdown`, `pointerup` and `click` in the capture phase with `target.isConnected` from `page.addInitScript`; repeat the test 40 times or more (`--repeat-each`).
- A Mac on battery or with the lid closed sleeps during long Playwright runs even under `caffeinate -i`; tests then "take" 30 minutes and fail for no code reason. Check `pmset -g log | grep Sleep` before trusting a long run.

## 2026-12-16 - Telegram greeting (CHORE-044)
- Telegram accepts Mini App (`web_app`) buttons only in private chats and only with an `https` address; a local `http://localhost` address needs a fallback (SPEC-012 text-only greeting).
- Telegram Web opens a Mini App in a frame, which the site's `frame-ancestors 'none'` and `X-Frame-Options: DENY` block; the phone and desktop apps open it as a full page and are not affected. A plain `url` button is the way in from Telegram Web.
- Match the 22-character code pattern before the greeting, so a mistyped code still gets the "not valid" reply instead of a welcome.
- Repeat e2e or load runs belong on a throwaway Compose project, never on the demo stack: one repeat run against the demo API left 458 test restaurants and 916 test accounts there. The audit log is append-only, so such accounts can only be anonymised, not removed.
- Telegram's HTML parse mode needs `&`, `<` and `>` escaped in any inserted text; keep alerts, which carry restaurant and guest names, in plain text. A photo caption is limited to 1024 characters without tags; test it.
- `sendPhoto` with a URL makes Telegram download the picture; a down site or a bad address gives a `400`, which the client classes as permanent. Fall back to `sendMessage` on any refusal except `403` (blocked) and `429`.
- A Telegram message carries either an inline keyboard or a reply keyboard, never both; a reply keyboard's taps arrive as ordinary text, so every label must be unique per language to know the language without storing it (SPEC-013 §2.3).
- Integration tests share one database: list-type answers (cuisines) can't be tested empty there, and test data must sort first (names starting with digits) to be seen under a cap.

## 2026-12-17 - Admin redesign (CHORE-048)
- Vitest runs a function returned from `beforeEach` as that hook's teardown. `beforeEach(() => vi.mocked(f).mockReset())` returns the mock, so `f()` runs once more after the test, and an error it returns fails that test. Give the hook a block body.
- A CSS grid with no column template sizes its implicit column to the content. One `overflow-x-auto` row inside it then widens the whole page (765 px at 320 px). Use `grid-cols-[minmax(0,1fr)]` and give the items `min-w-0`.
- The repository has no Prettier config, and its code is laid out at 120 columns. `npx prettier --write` uses the 80-column default and rewrites unrelated files. Format only the files you wrote, with `--print-width 120`.
- The throwaway e2e stack can run beside the demo stack: `API_PORT=8081 DB_PORT=55433 docker compose -p restaurant-booking-e2efresh … up`, then `E2E_PORT=3101 API_ORIGIN=http://localhost:8081 npx playwright test …`. Playwright reuses any server already on its port, so first check that the port is free: an old server on 3100 may forward to the demo API.



## 2026-12-17 - Cuisines dialogs (CHORE-051)
- A closed native `<dialog>` stays in the DOM, so `row.getByLabel(...)` still finds its inputs and `toHaveCount(0)` fails. Address dialogs by `getByRole("dialog", { name })`, which sees only the open one; the page behind an open modal is out of the accessibility tree, so the trigger and the dialog's own submit button can share a name.
- To prove a double press sends one request, hold the response with `page.route` (600 ms), count the POSTs, and `dblclick` the submit button: the second click lands on the button after it was disabled.
- `html:has(dialog[open]) { overflow: hidden }` stops the page scrolling behind any native modal, including `ConfirmDialog`; the dialog scrolls itself when it is taller than the screen.

## 2026-12-17 - Reservations redesign (CHORE-053)
- The shared e2e database fills up and the admin list pages 20 rows at a time, so a test that books on "tomorrow" can find its row on page 2 after other runs. Book on a day of its own (14 days out plus a random 0 to 9) or scope the list to the restaurant.
- In Testing Library a string `name` already matches the whole accessible name, and `getByRole` has no `exact` option (Playwright has one). The breadcrumb is a list too, so `getAllByRole("listitem")` also returns it: find rows by the booking reference they show.
- The admin page keeps an empty `role="status"` notice region beside the count, so a unit test must pick the status by its text; the e2e specs do the same with `.filter({ hasText })`.

## 2026-12-17 - Owner workspace redesign (CHORE-054)
- Playwright treats `aria-disabled="true"` like `disabled`: it will not click the control. A button that must stay pressable while looking unavailable (Submit for review, so the server explains what is missing) gets a data attribute for the muted look and `aria-describedby` for the reason.
- Existing e2e tests count text in `main`: the restaurant name must be the exact text of one element only, and "1 reservation" must stay a whole sentence. A repeated name (the guest preview) carries a screen-reader prefix; the figure tiles keep the existing plural strings.
- `main` may hold one `role="status"` and one `role="alert"` on the Overview (TC-135): new panels use plain styled elements, and the notice stays above the card that swaps from setup to review.

## 2026-12-17 - Owner list redesign (CHORE-055)
- A Vitest `beforeEach(() => vi.mocked(fn).mockReset())` returns the mock, and Vitest runs a returned function as a cleanup after the test: it called the mock, hung on a never-resolving promise and leaked a rejection. Use braces in `beforeEach`.
- Axe scans mid-animation: an entrance that fades opacity makes `color-contrast` fail for every element inside (TC-145 on `/owner`). Use the transform-only `rise` keyframe for entrances on pages the scan opens straight away.

