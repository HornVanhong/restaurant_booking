# SPEC-012: Telegram greeting with links into the platform

> **Implements:** FR-037 (PRD-017; CR-006 on D-009 and SPEC-011 §2.3), with NFR-009, NFR-011, NFR-016 and BR-005 checks
> **Author / role:** Claude (Opus 5.5) / architect
> **Status:** Implemented (2026-12-16, CHORE-044; approved 2026-12-16 with the §9.1 choices as written)
> **Last Updated:** 2026-12-16 (welcome photo updated, CHORE-047)

---

## 1. Summary

Today the platform's bot answers only `/start <code>`, which links a restaurant chat for alerts (SPEC-011). Anyone else who opens the bot and presses **Start** gets no answer. Under this SPEC, a `/start` or `/help` without a code in a private chat gets one bilingual welcome with buttons into the site. On Telegram for phones and computers the buttons open the site inside Telegram as a Mini App. One extra button opens it in the normal browser. The code linking flow, groups and alerts are unchanged. Nothing about the person is stored.

## 2. Design

### 2.1 When the greeting is sent

The poller (SPEC-011 §2.3) already reads every `message` update. The link service decides per message:

| Message, in a private chat | Today | With this SPEC |
|---|---|---|
| `/start <22-character code>` (valid, used, expired or unknown) | Linking flow and its replies | Unchanged |
| `/start` with no text after it | Ignored | Greeting |
| `/start <anything that is not code-shaped>` (for example from a shared `t.me/<bot>?start=hello` link) | Ignored | Greeting |
| `/help` | Ignored | Greeting |
| `/start@<this bot> …`, `/help@<this bot>` | As without the mention | As without the mention |
| A command for another bot, other commands, plain text, edited messages | Ignored | Unchanged (ignored) |

In groups, supergroups and channels everything without a code stays ignored (§9.1 #1). TC-251 keeps its expected result: `/help` in a group gets no answer.

A code-shaped text is `[A-Za-z0-9_-]{22}`, as in SPEC-011. The check for "code-shaped" happens before the greeting, so a mistyped code of the right length still gets SPEC-011's "This code is not valid" reply, not the greeting.

### 2.2 The message

Changed 2026-12-16 at the owner's request (CHORE-045; welcome image updated in CHORE-047): a photo card with icons, instead of plain text. Was: plain text, no parse mode, no icons.

With an `https` address the greeting is one `sendPhoto`: the picture `B/images/telegram-welcome.jpg` (a screenshot of the platform's home hero banner, `apps/web/public/images/telegram-welcome.jpg`), which Telegram fetches from the site, with this caption in Telegram's HTML parse mode:

```html
👋 <b>Welcome to Restaurant Booking!</b>
Find a restaurant and book a table in a few taps.

👋 <b>សូមស្វាគមន៍មកកាន់ កក់តុអាហារ!</b>
ស្វែងរកភោជនីយដ្ឋាន ហើយកក់តុបានក្នុងពេលប៉ុន្មានវិនាទី។

🍽️ Browse restaurants · មើលភោជនីយដ្ឋាន
📅 Book a table, confirmed at once · កក់តុ ហើយបានបញ្ជាក់ភ្លាមៗ
🔔 See your reservations · មើលការកក់របស់អ្នក

👨‍🍳 <i>Restaurant owners: connect a chat for booking alerts from your dashboard.</i>
<i>ម្ចាស់ភោជនីយដ្ឋាន៖ ភ្ជាប់ការជជែកសម្រាប់ការជូនដំណឹងអំពីការកក់ពីផ្ទាំងគ្រប់គ្រងរបស់អ្នក។</i>
```

The caption has no user input, uses only `<b>` and `<i>`, and stays under Telegram's 1024-character caption limit (counted without tags). "Confirmed at once" is true because bookings are confirmed instantly (D-005). The brand names are the site's own (`Restaurant Booking`, `កក់តុអាហារ`). The Khmer text joins the native-speaker review (CHORE-013).

Buttons (an inline keyboard), with `B` = `APP_PUBLIC_WEB_URL` without a trailing `/` and `L` = the person's language (§2.3):

| Row | Button | Kind | Opens |
|---|---|---|---|
| 1 | 🍽️ Book a table | Mini App (`web_app`) | `B/en` |
| 1 | 🇰🇭 ស្វែងរក និងកក់តុ | Mini App (`web_app`) | `B/km` |
| 2 | 🔍 Restaurants / 🔍 ភោជនីយដ្ឋាន (in `L`) | Mini App (`web_app`) | `B/L/restaurants` |
| 2 | 📅 My reservations / 📅 ការកក់របស់ខ្ញុំ (in `L`) | Mini App (`web_app`) | `B/L/account/reservations` |
| 3 | 🌐 Open in browser · បើកក្នុងកម្មវិធីរុករក | link (`url`) | `B/L` |

"My reservations" needs an account. A signed-out person is taken to the sign-in page and back, as on the site today. Inside Telegram's browser view the person signs in separately from their normal browser.

Telegram accepts Mini App buttons only with an `https://` address. When `APP_PUBLIC_WEB_URL` is not `https://` (local development: `http://localhost:3000`), the greeting is a `sendMessage` in HTML mode with no picture and no buttons, and the four button addresses are written after the caption text, HTML-escaped (§9.1 #4).

### 2.3 Language of the shortcut buttons (FR-Q-020)

From `message.from.language_code`, which Telegram sends with each message: `km` or anything starting with `km-` gives `km`, anything else or nothing gives `en`. It is read only to build this reply, never stored or logged.

### 2.4 Sending

The reply goes out through the existing reply path of the poller (SPEC-011 §2.3): after the update's offset is committed, one `sendPhoto` with the caption and `reply_markup` (or one `sendMessage` for a non-`https` address). If Telegram refuses the picture for any reason other than `403` or `429` (for example the site is down or the image cannot be fetched), the same caption and buttons go out once as a `sendMessage` in HTML mode, with link previews off. There is one try per form and no queue. A failure is logged at `WARN` without the token (SPEC-011 `mask()`) and nothing else happens: greetings are not alerts, and NFR-016's retry schedule does not apply to them. Several `/start` messages in a row get one greeting each. The single poller thread sends them one at a time, and a `429` from Telegram drops the reply.

### 2.5 Framing and the site's security headers (FR-Q-019, NFR-011)

- **Telegram for Android, iOS, macOS, Windows and Linux** open a Mini App as a full page in their own browser view. The site's headers (`frame-ancestors 'none'`, `X-Frame-Options: DENY`, `SameSite=Strict` refresh cookie) do not get in the way, and signing in works there.
- **Telegram Web** (`web.telegram.org`) opens a Mini App inside a frame, which NFR-011 forbids, so the panel stays empty there. Under proposal (a) the "Open in browser" button is the way in, and it works in every Telegram app. Under (b), NFR-011 would allow `frame-ancestors https://web.telegram.org` and drop `X-Frame-Options` (which cannot list an allowed site). Browsing would then work in Telegram Web, but signing in still would not: the `SameSite=Strict` cookie is not sent to a page inside another site's frame, and browsers increasingly block such cookies anyway.
- The site does not load Telegram's `telegram-web-app.js`. That would need a `script-src` exception to `telegram.org` in NFR-011, and nothing in FR-037 needs it (no Telegram sign-in, no theme colours). The pages run inside Telegram exactly as in a browser.

### 2.6 Configuration and operations

No new settings: `APP_TELEGRAM_BOT_TOKEN` and `APP_PUBLIC_WEB_URL` (SPEC-011 §2.1). For the Mini App buttons the public address must be `https://`. Nothing is needed in BotFather: inline Mini App buttons work without `/newapp` or `/setdomain`. RUNBOOK §8.1 gets two lines about this.

## 3. Interfaces

No HTTP endpoint changes (`docs/api/openapi.json` unchanged). Telegram calls:

- `sendPhoto` (new; greeting only): `chat_id`, `photo` (the picture's `https` address), `caption`, `parse_mode: "HTML"`, `reply_markup`.
- `sendMessage` gains `reply_markup: {"inline_keyboard": [[…], […], […]]}` and `parse_mode: "HTML"` for the greeting only; linking replies and alerts stay plain text. Buttons are `{"text", "web_app": {"url"}}` or `{"text", "url"}`.
- `getUpdates` is unchanged (`allowed_updates: ["message"]`). `message.from.language_code` is read in memory only.

## 4. Data Changes

None. No migration, no new column, no stored greeting.

## 5. Edge Cases & Error Handling

| Case | Result |
|---|---|
| `/start` from a person who is also an owner, without a code | Greeting (it does not link anything) |
| `/start` without a code in a group, also as `/start@<bot>` | Ignored (§9.1 #1) |
| `/start <22 characters>` that is not a known code | SPEC-011's "not valid" reply, no greeting |
| `/start hello` (deep-link payload that is not code-shaped) | Greeting |
| `/start@other_bot` in a private chat | Ignored (another bot's command) |
| `language_code` missing, `km`, `km-KH`, `en-US`, `fr` | `en`, `km`, `km`, `en`, `en` |
| `APP_PUBLIC_WEB_URL` is `http://…` | Text-only greeting with the addresses written out |
| Telegram answers `403` (the person blocked the bot right away) or `429` | Reply dropped, one `WARN` line, the next update is handled |
| Telegram cannot fetch the picture (`400`, site down, timeout) | The same greeting as an HTML `sendMessage` with the buttons; one `INFO` line |
| Channel off (no token) | Poller not running, nothing sent (SPEC-011, TC-244) |

## 6. Acceptance Criteria → Test Cases

| Acceptance criterion (from FR) | TC ID | Type |
|---|---|---|
| FR-037: a bare `/start` in a private chat gets exactly one reply with the bilingual text and buttons to `B/en`, `B/km`, the restaurant list and the reservations page | TC-259 | integration |
| FR-037: `/start <valid code>` links as in FR-035 with no greeting; a code-shaped unknown code gets the "not valid" reply; `/start hello` and `/help` get the greeting | TC-260 | integration |
| FR-037 (FR-Q-018): `/start` and `/start@<bot>` without a code in a group get no reply; TC-251 still passes | TC-261 | integration |
| FR-037 (FR-Q-020): `language_code` `km` gives Khmer shortcut buttons to `/km/…`; `en-US`, `fr` and none give English ones | TC-262 | integration |
| FR-037, BR-005: after greetings, no chat, code, audit or other row is written apart from the poll offset | TC-263 | integration |
| FR-037: the greeting builder with an `https` address gives the picture, Mini App buttons plus one link button and a well-formed HTML caption within 1024 characters; with an `http` address no picture or buttons and the addresses escaped in the text | TC-264 | unit |
| FR-037: a picture Telegram refuses falls back to the same greeting as text with the same buttons; a `403` does not | TC-266 | integration |
| FR-037: channel off: nothing sent | TC-244 (unchanged, SPEC-011) | integration |
| FR-037, NFR-011: with a real bot and an `https` address, the buttons open the site inside Telegram on a phone and a computer; Telegram Web shows the empty panel and "Open in browser" works; the site's headers are unchanged | TC-265 | manual |

TC-265 is manual: it needs real Telegram apps, a bot made by the owner, and an `https` public address (a deployed site or a tunnel). It can run together with TC-257 (CHORE-042).

## 7. Security / Performance Notes

- Nothing from Telegram is stored for a greeting. The person's chat id, name and language are used only to send the reply (BR-005).
- The greeting reveals nothing about restaurants, owners or bookings. It is the same for everyone except the shortcut buttons' language.
- No change to the site's headers under proposal (a); NFR-011 stays Verified as it is.
- The poller does one extra `sendMessage` per greeting on its own thread; bookings and alerts are not touched (NFR-016).

## 8. Files Expected to Change

- **API:**
  - `notification/TelegramClient.java` (`Update` gains `languageCode`; `sendMessage` with an optional keyboard);
  - `notification/TelegramLinkService.java` (the decision in §2.1; `Reply` gains an optional keyboard);
  - `notification/TelegramPoller.java` (sends the keyboard);
  - new `notification/Greeting.java` (text and buttons).
- **API tests:**
  - new `notification/TelegramGreetingIT.java` and `notification/GreetingTest.java`;
  - `support/TelegramStub.java` (a message with `from.language_code`).
- **Docs:**
  - `docs/ops/RUNBOOK.md` §8.1;
  - `docs/specs/SPEC-011-telegram-booking-alerts.md` (§2.3 note, after approval);
  - `docs/PHASE-0-AUDIT.md` (D-009 note);
  - `docs/tests/TEST-PLAN.md`, `docs/traceability.md`, the verify report.
- **Web:** none under proposal (a). Under (b): `src/lib/securityHeaders.ts`, `e2e/security-headers.spec.ts` and NFR-011 through a change request.

## 9. Open Questions

### 9.1 Choices made in this SPEC (approved by owner 2026-12-16)

1. **Where (FR-Q-018).** Proposal: private chats only; groups keep ignoring a `/start` without a code. Alternative: in groups, reply with plain link buttons.
2. **Telegram Web and NFR-011 (FR-Q-019).** Proposal: (a) keep NFR-011 unchanged and add the "Open in browser" link button. Alternative: (b) allow `https://web.telegram.org` to frame the site through a change request on Verified NFR-011; signing in would still not work there.
3. **Shortcut language (FR-Q-020).** Proposal: from the person's Telegram language (`km` → Khmer, otherwise English). Alternative: two pairs of shortcut buttons, one per language (7 buttons).
4. **Non-`https` address.** Proposal: a text-only greeting with the addresses written out (Telegram refuses Mini App buttons without `https`, and may refuse `localhost` link buttons). Alternative: no greeting at all unless the address is `https`.
5. **`/help`.** Proposal: answers with the same greeting, as Telegram recommends every bot answer `/help`. Alternative: only `/start`.
6. **Bot menu button.** Proposal: not in this change. Telegram can also show a permanent "Open" button next to the message field (`setChatMenuButton`). It would appear in owners' chats too. It can be added later with one call.

### 9.2 Not in scope

Signing in with Telegram (Mini App `initData`), loading `telegram-web-app.js`, Telegram theme colours, booking inside the chat, messages the person did not ask for, storing Telegram users, a Mini App registered with BotFather (`t.me/<bot>/<app>` links).

> 2026-12-16: CR-007 and SPEC-013 replace the greeting's buttons with the bot menu and answer plain text in private chats; see SPEC-013.

## 10. As Built (2026-12-16, CHORE-044)

- `Greeting.of(base, languageCode)` builds the text and keyboard (§2.2, §2.3). With an `https` base: two Mini App rows and one link row; otherwise no keyboard and the four site addresses after the welcome.
- `TelegramLinkService.handle` tries the code pattern first, unchanged from SPEC-011. Only when it does not match does a private chat's `/start` or `/help` (optionally `@<this bot>`, with any text after a space) get the greeting. `/started`, `/settings`, plain text and other bots' commands stay ignored.
- `TelegramClient.Update` carries `message.from.language_code`; `sendMessage` takes an optional keyboard and sends it as `reply_markup.inline_keyboard`. The language is not logged or stored.
- `TelegramPoller` passes the keyboard; failures are logged as before ("Telegram reply not delivered"), without retry.
- No change to the web app, the e2e stub (`ops/telegram-stub/stub.py` accepts any `sendMessage` body), the database or `docs/api/openapi.json`.
- 2026-12-16, CHORE-045 (owner request): `Greeting` gained `photoUrl` and HTML text (`WELCOME`, `escape`, `visible`); `TelegramClient.sendPhoto`; `sendMessage` takes `html`; `TelegramLinkService.Reply` carries the picture and the HTML flag; `TelegramPoller.deliver` sends the photo and falls back to text (§2.4). Alerts got an icon on their first line (SPEC-011 §2.5).
- 2026-12-16, CHORE-047 (owner request): `Greeting.PHOTO_PATH` changed from `/images/hero-palace.jpg` to `/images/telegram-welcome.jpg` (stored in `apps/web/public/images/telegram-welcome.jpg`); `hero-palace.jpg` stays unchanged for the web hero slideshow.
