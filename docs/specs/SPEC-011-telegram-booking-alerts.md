# SPEC-011: Telegram booking alerts

> **Implements:** FR-016, FR-035, NFR-016 (PRD-009; CR-005; D-009 as amended 2026-12-16), with NFR-001, NFR-003, NFR-005, NFR-006, NFR-007, NFR-008, NFR-009
> **Author / role:** Claude (Opus 5.5) / architect
> **Status:** Approved (2026-12-16, with the §9.1 choices as written)
> **Last Updated:** 2026-12-16

---

## 1. Summary

A restaurant owner links up to 3 Telegram chats (private or group) to a restaurant. When a customer books online at that restaurant, or a customer or an administrator cancels a booking there, each linked chat receives a short alert in the language of the owner who linked it. Alerts are queued in the database in the same transaction as the reservation change, so only committed changes produce one. A background sender delivers them, retrying failures over at least 30 minutes. A slow or failing Telegram never fails or delays a booking. The platform's own bot is set up by the owner in Telegram and switched on by two server settings; without them the feature is off and everything else works as today.

## 2. Design

### 2.1 Configuration

New settings, all from the environment (NFR-016; never in the repository):

| Setting | Meaning |
|---|---|
| `APP_TELEGRAM_BOT_TOKEN` | The bot token from Telegram's BotFather. Empty: the channel is off. |
| `APP_PUBLIC_WEB_URL` | The site's public address, such as `https://example.com`, used for the dashboard link in alerts. Required when the token is set: the API refuses to start without it (§9.1 #9). |
| `app.telegram.api-base-url` | `https://api.telegram.org` by default; tests point it at a stub. Not an environment setting in production. |

At start-up with a token, the API calls `getMe` once to learn the bot's username (for the links in §2.3). If that call fails, the API still starts, logs a warning without the token, and retries `getMe` every minute; until it succeeds the owner page shows the feature as temporarily unavailable. With no token: no bot calls, no polling, no alerts queued, and the owner page says that Telegram alerts are not set up on this platform.

The token is part of every Telegram URL (`/bot<token>/method`). The HTTP client never logs a URL, and every error message from it has the token replaced with `***` before it is logged or stored (§7).

### 2.2 Data

A new migration `V8__telegram_alerts.sql`:

- `telegram_chats`
  - `id uuid` primary key; `restaurant_id` references `restaurants`.
  - `chat_id bigint NOT NULL`: Telegram's chat id.
  - `chat_type varchar(10)`, `CHECK IN ('private', 'group', 'supergroup')`; `title varchar(255)` (a group's title, or null for a private chat).
  - `locale varchar(2) CHECK IN ('en', 'km')`: the language of the owner who linked it, fixed at link time (§9.1 #6).
  - `linked_by_user_id` references `users`; `linked_at`.
  - `last_result varchar(10) CHECK IN ('SENT', 'FAILED')`, `last_result_at`, `last_error varchar(200)`: for the owner page.
  - Unique `(restaurant_id, chat_id)`.
- `telegram_link_codes`: `code_hash bytea` primary key (SHA-256 of the code; the code itself is never stored); `restaurant_id`, `created_by_user_id`, `created_at`, `expires_at` (`created_at + 15 min`), `used_at`.
- `notifications`
  - `id uuid` primary key; `restaurant_id`; `telegram_chat_id` references `telegram_chats ON DELETE CASCADE`; `reservation_id` references `reservations`.
  - `event varchar(20) CHECK IN ('CREATED', 'CANCELLED_BY_CUSTOMER', 'CANCELLED_BY_ADMIN')`.
  - `text varchar(1000)`: the message, written when queued (§2.5).
  - `status varchar(10) CHECK IN ('PENDING', 'SENDING', 'SENT', 'FAILED')`, `attempts smallint`, `next_attempt_at`, `last_error varchar(200)`, `created_at`, `sent_at`.
  - Partial index on `next_attempt_at WHERE status IN ('PENDING', 'SENDING')`.
- `telegram_poll_state`: one row holding the `update_offset bigint` of the last update handled, so a restart never handles an update twice.

`RetentionJob` (SPEC-008 §2.4) also deletes notifications older than 30 days (NFR-016) and link codes 1 day after they expire.

### 2.3 Linking a chat (FR-035)

1. On the new owner page (§2.7) the owner presses "Connect Telegram". The web calls `POST /api/v1/owner/restaurants/{id}/telegram/link-codes`.
2. The API checks tenant access (FR-006), that the channel is on (else `409 TELEGRAM_DISABLED`) and that the restaurant has fewer than 3 chats (else `409 TELEGRAM_CHAT_LIMIT`). It makes a random 128-bit code, encoded as 22 base64url characters (Telegram allows `A-Z a-z 0-9 _ -`, at most 64), stores its hash, and returns:
   - `privateChatUrl`: `https://t.me/<bot>?start=<code>`, which opens the bot and sends `/start <code>`;
   - `groupChatUrl`: `https://t.me/<bot>?startgroup=<code>`, which asks which group to add the bot to and then sends `/start@<bot> <code>` there;
   - `expiresAt`.
   Each press makes a new code. Older unused codes stay valid until they expire.
3. A single background poller calls `getUpdates` with a 25-second long poll (FR-Q-014 (a)) and handles only `message` updates whose text is `/start <code>` or `/start@<bot> <code>`. Everything else is ignored and never stored. (Changed 2026-12-16 by CR-006 and SPEC-012: in a private chat, `/start` or `/help` without a code gets a greeting; nothing more is stored.) When several API instances run, a PostgreSQL advisory lock lets only one of them poll (§9.1 #8).
4. For a code, in one transaction:
   - unknown, expired (older than 15 minutes) or used: nothing is linked, and the bot replies "This code is not valid. Create a new one in the dashboard." in English and Khmer;
   - the restaurant already has 3 chats: nothing is linked; the bot replies with the limit, in the code owner's language;
   - the chat is already linked to that restaurant: the code is marked used, nothing changes, and the bot replies that the chat is already connected;
   - otherwise the chat is linked with the code owner's current `preferred_locale`, the code is marked used, the bot replies "Connected to <restaurant>. Booking alerts will appear here." in that language, and the audit log gets `TELEGRAM_CHAT_LINKED` (actor: the code's owner; details: chat type only, NFR-008).
   The same chat may be linked to several restaurants, for an owner with more than one.
5. The update offset is saved after each batch, so an update is handled once.

Removing: `DELETE /api/v1/owner/restaurants/{id}/telegram/chats/{chatId}` deletes the row and, through the cascade, its pending and past notifications (§9.1 #10). The audit log gets `TELEGRAM_CHAT_REMOVED`. The bot does not leave the group; the owner can remove it in Telegram.

### 2.4 Which events queue an alert (FR-016, FR-Q-015)

| Event | Where | Alert |
|---|---|---|
| Online booking created (not a replay of an Idempotency-Key) | `ReservationService.create`, inside the `BookingAttempts` transaction | Yes |
| Cancelled by the customer | `ReservationService.cancel` | Yes |
| Cancelled by an administrator, whatever the booking's source | `AdminReservationService.cancel` | Yes |
| Owner-entered booking (FR-034); owner cancel, complete, no-show | owner services | No |

`NotificationService.queue(reservation, event)` runs inside the caller's transaction and inserts one `notifications` row per linked chat of the restaurant. If the transaction rolls back (a lost race, a failed retry), the rows disappear with it, so an alert is never sent for a change that did not happen (NFR-016). With the channel off, `queue` does nothing. This is the `NotificationPort` of D-009 as amended: an interface with the Telegram implementation and a no-op implementation chosen by configuration.

### 2.5 The message (FR-016, FR-Q-016)

Plain text with no formatting and no link preview, written at queue time in the chat's `locale`. Restaurant and guest names are user input, so alerts never use Telegram's HTML or Markdown modes.

```text
🔔 New booking · Lotus Courtyard
Friday 18 December 2026, 19:00
3 people · Sokha
Reference AB12CD34
https://example.com/en/owner/restaurants/<id>/reservations?date=2026-12-18
```

- The first line is one of "🔔 New booking", "❌ Cancelled by the guest" or "❌ Cancelled by the platform", in `en` or `km` (the icons were added 2026-12-16 at the owner's request, CHORE-045; alerts queued before that keep their text).
- Date and time come from the reservation's start in the restaurant's IANA zone (NFR-003). Khmer uses the same Khmer month and weekday names as the web.
- "Guest first name": the first word of the guest name as stored, at most 30 characters (§9.1 #5).
- Never the guest's phone, notes, email or the cancellation reason.
- The link opens the owner reservations page on that date, with `?date=` (a small change to that page: `from` and `to` start at that date; §9.1 #4).

### 2.6 Sending and retrying (NFR-016)

A scheduled sender, every 2 seconds, on its own thread pool, never on a request thread:

1. In a short transaction it claims up to 20 due rows: `status = 'PENDING' AND next_attempt_at <= now()`, plus `SENDING` rows whose lease (2 minutes) ran out. It uses `FOR UPDATE SKIP LOCKED` and sets `SENDING` with a new lease.
2. It calls `sendMessage` for each row outside any transaction, with a 5-second connect timeout and a 10-second read timeout.
3. It records each result in its own short transaction:
   - **Success:** `SENT`, `sent_at`, and the chat's `last_result = 'SENT'`.
   - **Temporary failure** (timeout, network error, `5xx`, `429`): `attempts + 1`, and the next try after the delay for that attempt: 1, 5, 10 and 15 minutes (tries at 0, 1, 6, 16 and 31 minutes; §9.1 #2). A `429` with `retry_after` waits at least that long. After the 5th failed try: `FAILED`.
   - **Permanent failure** (`403`: bot blocked or removed; `400`: chat not found): `FAILED` at once, with no more tries; the chat's `last_result = 'FAILED'` with the reason.
   - **Group upgraded to a supergroup** (`400` with `migrate_to_chat_id`): the chat's `chat_id` is updated and the message is retried at once. This does not count as a try.
   - Every `FAILED` row is logged at `WARN` with the notification id, chat row id, event and the reason with the token masked; the message text is never logged.

A message may be sent twice in one rare case: Telegram accepts it but the answer is lost, and the lease runs out. That is accepted (at most once more, and only after 2 minutes); an alert is never lost by design.

The reservation request only inserts rows, a few indexed inserts in a transaction it already has, so the NFR-007 targets are unaffected. The load test checks this (TC-256).

### 2.7 Web (owner dashboard)

A new section "Telegram alerts" (`/{locale}/owner/restaurants/{id}/alerts`), after "Booking rules" in the restaurant's section links (§9.1 #3). Plain and solid like the other owner pages:

- **Channel off:** one sentence, "Telegram alerts are not set up on this platform yet."
- **Channel on:**
  - A short explanation.
  - A "Connect a Telegram chat" button. It shows two links ("Open in Telegram" for a private chat, "Add to a group" for a group), each `target=_blank` with "(opens in a new tab)", and the expiry time in the restaurant's zone.
  - The list of linked chats: type, group title, linked date, and the last result ("Last alert delivered …" or "Last alert failed: bot removed from the chat"), each with "Remove" behind a confirmation dialog.
  - At 3 chats the connect button is replaced by "At most 3 chats. Remove one to connect another."
- The list refreshes when the page becomes visible again, like the reservations page, so a chat linked in Telegram appears on return.
- New `en` and `km` messages; the Khmer joins CHORE-013.

## 3. Interfaces

All under `/api/v1/owner/restaurants/{id}/telegram`, with the owner's bearer token, each with `@ApiDoc` and a row in `AuthorizationMatrixIT`. A restaurant the caller does not own is `404` (FR-006, NFR-001).

| Method and path | Success | Errors |
|---|---|---|
| `GET /telegram` | `200 { enabled, available, botUsername, chats: [{ id, type, title, linkedAt, lastResult, lastResultAt, lastError }], maxChats: 3 }` | 401, 403, 404 |
| `POST /telegram/link-codes` (no body) | `201 { privateChatUrl, groupChatUrl, expiresAt }` | 401, 403, 404, `409 TELEGRAM_DISABLED`, `409 TELEGRAM_CHAT_LIMIT` |
| `DELETE /telegram/chats/{chatId}` | `204` | 401, 403, 404 (also for a chat of another restaurant) |

`available` is false while `getMe` has not succeeded. New error codes `TELEGRAM_DISABLED` and `TELEGRAM_CHAT_LIMIT` (RFC 9457, as all others). New audit actions `TELEGRAM_CHAT_LINKED` and `TELEGRAM_CHAT_REMOVED`.

Telegram Bot API methods used: `getMe`, `getUpdates` (`offset`, `timeout=25`, `allowed_updates=["message"]`) and `sendMessage` (`chat_id`, `text`, `link_preview_options.is_disabled=true`). No webhook.

## 4. Data Changes

`V8__telegram_alerts.sql` as in §2.2: forward only, adding tables, with no change to existing ones. `docs/database/ERD.md` gains the three entities. Nothing in `reservations` changes.

## 5. Edge Cases & Error Handling

| Case | Behaviour |
|---|---|
| Telegram does not answer while a customer books | The booking answers as before (the row is only queued); the sender retries |
| The booking transaction rolls back | No row, no alert |
| An Idempotency-Key replay of an online booking | No second alert |
| A chat is removed while an alert for it is pending | The alert is deleted and not sent |
| A code is used twice, or after 15 minutes, or for a restaurant that reached 3 chats | Not linked; the bot says why |
| A code arrives in a group whose privacy mode hides normal messages | Still received: `/start@<bot>` is a command, which bots in groups always get |
| `getUpdates` answers `409` (another poller, or a webhook set elsewhere) | Logged once per minute at `WARN`; polling continues; nothing is linked meanwhile |
| The owner who linked a chat later deletes their account (FR-030) | The chat stays linked to the restaurant; `linked_by_user_id` keeps pointing at the anonymised user |
| A restaurant is suspended | No online bookings happen, so no alerts; an administrator cancellation still sends one |
| The bot token is changed to another bot | Linked chats stay; messages fail with `403` until the new bot is added to each chat; the owner sees the failure and relinks |
| The guest's name was anonymised before the alert is sent | Cannot happen within the retry window: anonymisation is 12 months after the visit |
| Unknown update types, edited messages, other commands | Ignored, not stored |

## 6. Acceptance Criteria → Test Cases

| Acceptance criterion | TC ID(s) | Type |
|---|---|---|
| FR-016: given a restaurant with one linked chat, when a customer books online, then the chat receives one alert with the start time in the restaurant's zone, the party size, the reference, the guest's first name and the dashboard link, and no phone or notes | TC-236 | integration |
| FR-016, FR-Q-015: customer and administrator cancellations send an alert; owner actions and owner-entered bookings send none | TC-237 | integration |
| FR-016, FR-Q-016: a chat linked by a `km` owner gets Khmer text, an `en` one English | TC-238, TC-252 | integration, unit |
| FR-016, NFR-016: given Telegram does not respond, when a customer books, then the reservation is `CONFIRMED` without delay and, after 5 tries, the failure is recorded and logged | TC-239 | integration |
| NFR-016: the default schedule makes 5 tries over at least 30 minutes | TC-240 | unit |
| NFR-016: a temporary failure is retried and delivered once; `429 retry_after` is respected | TC-241 | integration |
| NFR-016: a permanent failure stops retrying and shows on the chat; a supergroup upgrade moves the chat | TC-242 | integration |
| NFR-016: a rolled-back booking and an idempotent replay queue nothing | TC-243 | integration |
| NFR-016: with no token, bookings work, nothing is queued, the page reports the channel off and a code is refused | TC-244 | integration |
| FR-035: a private chat and a group are linked with a valid code, in the owner's language, and audited | TC-245 | integration |
| FR-035: a code from 16 minutes ago, a used code and an unknown code link nothing | TC-246 | integration |
| FR-035: a 4th chat is refused | TC-247 | integration |
| FR-035, NFR-001: a chat linked to A receives nothing for a booking at B; another owner gets `404`, a customer `403` and no token `401` | TC-248 | integration |
| FR-035: after removal, a later booking sends nothing to that chat; pending alerts are dropped; audited | TC-249 | integration |
| NFR-016: notifications older than 30 days and expired codes are deleted by the retention job | TC-250 | integration |
| FR-035: after a restart, updates already handled are not handled again; other updates are ignored | TC-251 | integration |
| FR-016: message text: first word of the name, Phnom Penh and Berlin times, no phone or notes, plain text | TC-252 | unit |
| NFR-016: the bot token appears in no log line, error record or API response, including on failures | TC-253 | integration |
| FR-035: owner page shows the off state, the connect links, the chat list with the last result and removal, in `en` | TC-254 | unit (web) |
| FR-035, NFR-006, NFR-009: owner alerts page in `en` and `km`, axe and 320 px, off and on states | TC-255 | e2e |
| NFR-016, NFR-007: load test with alerts on (Telegram stub): search and availability p95 < 300 ms, no failed bookings | TC-256 | performance |
| FR-016, FR-035: with a real bot, link a private chat and a group, receive a booking alert in `en` and in `km`, remove a chat | TC-257 | manual |
| V8 migration on a V7 database with data | TC-258 | integration |

The integration tests use a stub Telegram server inside the test JVM (the JDK's `HttpServer`; no new dependency) that records calls and can answer slowly, with errors or with `429`. Retry delays are configuration, set to seconds in tests (TC-240 checks the production defaults). The e2e "on" state uses a small stub container in `compose.e2e.yaml` that answers `getMe` and empty `getUpdates`. TC-257 is manual because it needs a real Telegram account and a bot made by the owner; it is run on the local stack with the owner's token in `.env`, which is never committed.

## 7. Security / Performance Notes

- Bot token: only from the environment; masked in every log line and stored error; never returned by the API; not in `.env.example` as a value. `security-scan.sh` (gitleaks) runs before the commit.
- Chat ownership is proved by the code, which only the dashboard can issue to an owner of that restaurant. A code is 128 random bits, stored only as a hash, valid 15 minutes and used once.
- Tenant isolation: every endpoint uses `RestaurantAccess.requireOwned`; chats are always loaded by `(restaurant, chat row id)`.
- Personal data sent to Telegram, a third party: only the guest's first word of name and the booking facts (FR-Q-016). Stored message texts are deleted after 30 days.
- The poller handles only `/start` messages and stores nothing else from Telegram, apart from a linked chat's id, type and group title.
- Outbound only: the API calls `api.telegram.org` over HTTPS. No new inbound port, no webhook, no CSP change (the dashboard only links to `t.me`).
- Performance: one extra indexed insert per linked chat in the booking transaction; the sender and the poller run on their own threads.

## 8. Files Expected to Change

- **API:**
  - `apps/api/src/main/resources/db/migration/V8__telegram_alerts.sql` (new); `application.yaml` (`app.telegram.*`, `app.public-web-url`).
  - New package `notification/`:
    - `NotificationPort` and its Telegram and no-op implementations;
    - `NotificationService` (queue), `NotificationSender` (scheduled), `TelegramClient`, `TelegramPoller`, `AlertMessages` (en/km text);
    - `TelegramChatService` and `TelegramController` (owner endpoints), `TelegramProperties`.
  - Changed: `booking/application/ReservationService.java`, `admin/AdminReservationService.java`, `retention/RetentionJob.java`, `audit/AuditAction.java`, `common/error/ErrorCode.java`, `common/config/SchedulingConfig.java` (thread pool).
- **API tests:** `notification/*IT.java` and `*Test.java` (new), a stub `support/TelegramStub.java`, `security/AuthorizationMatrixIT.java`, `retention/MigrationIT.java`, `retention/RetentionIT.java`, `docs/OpenApiIT.java`; `docs/api/openapi.json`.
- **Web:**
  - New `src/app/[locale]/owner/restaurants/[id]/alerts/page.tsx` and `src/components/owner/TelegramAlerts.tsx` with its test.
  - Changed: `src/components/owner/RestaurantShell.tsx` (section link), `src/components/owner/pages.tsx`, `src/components/owner/Reservations.tsx` (`?date=`), `src/lib/api/owner.ts`, `src/lib/api/types.ts`, `src/lib/api/errorMessages.ts`, `src/lib/i18n/messages/en.ts`, `km.ts`.
- **Web tests:** `e2e/owner-alerts.spec.ts` (new), `e2e/support/owner.ts` (`OWNER_SECTIONS`), `e2e/owner-accessibility.spec.ts`.
- **Ops and config:**
  - `.env.example` (empty `APP_TELEGRAM_BOT_TOKEN`, `APP_PUBLIC_WEB_URL`);
  - `compose.yaml`, `compose.prod.yaml` (pass them through);
  - `compose.e2e.yaml` and `compose.perf.yaml` (stub service);
  - `docs/ops/RUNBOOK.md` (creating the bot with BotFather, setting the token, rotating it).
- **Docs:** `docs/database/ERD.md`, `docs/PHASE-0-AUDIT.md` (D-009: `NotificationPort` now exists), `docs/tests/TEST-PLAN.md`, `docs/traceability.md`, `docs/verify/VERIFY-<date>-spec-011-telegram-alerts.md`, `TODO.md`, `DONE.md`, `LESSONS_LEARNED.md`.

## 9. Open Questions

### 9.1 Choices made in this SPEC (approved by owner 2026-12-16)

1. **Queue in the database (outbox).** Proposal: alerts are rows written in the booking's own transaction and sent by a background sender, so only committed changes are reported and nothing is lost on a restart. Alternative: send from an after-commit hook in memory. That is simpler, but alerts pending at a restart are lost and retries over 30 minutes would live only in memory.
2. **Retry schedule.** Proposal: 5 tries at 0, 1, 6, 16 and 31 minutes. Stop at once on a permanent refusal (`403` bot blocked or removed, `400` chat not found). NFR-016 says "up to 5 times"; retrying a chat that removed the bot only produces more failures. Alternative: always 5 tries.
3. **Where the page lives.** Proposal: a new section "Telegram alerts" (`/alerts`) after "Booking rules". Alternative: a panel at the bottom of the "Booking rules" page.
4. **Dashboard link.** Proposal: the alert links to the reservations page opened on the booking's date (`?date=`, a small change to that page). Alternative: a link to the reservations page as it is (today), which needs no web change but makes the owner pick the date.
5. **"Guest's first name".** Proposal: the first word of the name as typed. For Khmer names written family name first ("Sok Dara"), that is the family name ("Sok"). Alternatives: (b) the last word; (c) the full name, cut to 30 characters (more personal data with Telegram).
6. **Alert language.** Proposal: fixed when the chat is linked, from the linking owner's language at that moment; to change it, remove and link the chat again. Alternative: always follow that owner's current language setting.
7. **Channel off.** Proposal: with no token the endpoints still answer (`enabled: false`), the page explains that alerts are not set up, and nothing is queued. Alternative: hide the section entirely when off.
8. **More than one API instance.** Proposal: a PostgreSQL advisory lock so only one instance polls Telegram (D-018 runs one, but this makes a second instance safe). Alternative: document "one instance only" and add no lock.
9. **Public address setting.** Proposal: a new `APP_PUBLIC_WEB_URL`, required when the token is set (the API does not start without it), so alerts never contain a wrong link. Alternative: no link in alerts until the address is set.
10. **Removing a chat.** Proposal: its pending alerts are deleted with it, and its past records too. Alternative: keep past records for 30 days for the record, dropping only pending ones.

### 9.2 Not in scope

- Customer email (FR-036, Draft); reminders; alerts for the owner's own actions; choosing per chat which events to receive; a webhook instead of polling; other messengers.

## 10. As Built (2026-12-16, CHORE-041)

- **Package.** Everything is in `apps/api/src/main/java/com/restaurantbooking/api/notification/`: `TelegramConfig` (beans; the API does not start with a token and no `http(s)://` `APP_PUBLIC_WEB_URL`), `TelegramProperties`, `TelegramClient` (JDK `HttpClient`, no new dependency), `AlertMessages`, `TelegramNotifications` (the `NotificationPort` that writes outbox rows in the booking's transaction), `NotificationSender` (`@Scheduled`, claims 20 due rows with `FOR UPDATE SKIP LOCKED` and a 2-minute lease), `TelegramPoller` (a `SmartLifecycle` thread), `TelegramLinkService`, `TelegramChatService` and `TelegramController`. With no token `NotificationPort` is a no-op and the poller never starts.
- **Hooks.** `ReservationService` calls the port after the insert of an online booking and after a customer cancellation; `AdminReservationService` after an administrator cancellation. Owner-entered bookings and the owner's own status changes do not call it. A booking that loses the race or is replayed writes nothing, because the call sits after the successful insert inside the attempt's transaction.
- **Single poller.** A PostgreSQL session advisory lock held on a dedicated connection. A pooled connection keeps a session lock after `close()`, so the poller unlocks explicitly before closing, and `stop()` joins the thread for up to 10 s, so a restart does not wait for a stale lock.
- **Secrets.** Error text from Telegram is stored and logged through `TelegramClient.mask()`, which replaces the token with `***` and cuts to 200 characters. `TelegramProperties.toString()` hides the token. The stub containers do not log request paths.
- **Retries.** `app.telegram.retry-delays` (default `1m, 5m, 10m, 15m`) gives 5 tries over 31 minutes; a `429` waits at least `retry_after`. A `migrate_to_chat_id` answer moves the chat and resends at once; if the new id is already linked to the restaurant, the alert fails permanently.
- **Web.** `/{locale}/owner/restaurants/{id}/alerts` (`TelegramAlerts.tsx`). It reloads when the tab becomes visible again, so a chat linked in Telegram appears on return. The failure reason shown to the owner is a fixed sentence ("removed or blocked" for `403`, otherwise "Telegram did not accept it"), not Telegram's text. The reservations page reads `?date=YYYY-MM-DD` for its first range.
- **Stub Telegram for e2e and load tests.** `ops/telegram-stub/stub.py` (Python standard library, `python:3.14-alpine`, read-only, user 65534). It answers `getMe` as `@rb_stub_bot`, `getUpdates` with nothing after the long-poll wait, and `sendMessage` with success. `compose.e2e.yaml` and `compose.perf.yaml` set made-up tokens that are not secrets.
- **Tests.** The integration tests share one JDK `HttpServer` stub (`support/TelegramStub.java`) wired through a `DynamicPropertyRegistrar`. `OpenApiIT` runs its own context with the bot off, so only one context polls the stub. `TelegramOffIT` is a separate context with the bot off. `AuthorizationMatrixIT` leaves `notifications` and `telegram_poll_state` out of its "nothing changed" snapshot, because background threads write them.
- **Files beyond §8:** `common/error/ErrorCode.java`, `audit/AuditAction.java`, `application.yaml` (scheduler pool of 2), `support/Telegram.java`, `support/Bookings.java` (`jdbc()`), `security/SecurityFixture.java` (a linked chat for the matrix), `TestcontainersConfiguration.java`, `application-test.yaml`, `ops/telegram-stub/stub.py`, web `lib/api/types.ts`, `lib/api/errorMessages.ts`, `e2e/owner-localization.spec.ts` (section names).
