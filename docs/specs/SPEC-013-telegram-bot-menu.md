# SPEC-013: Telegram bot menu in private chats

> **Implements:** FR-038 (PRD-017; CR-007 on FR-037 and SPEC-012), with FR-035, FR-037, NFR-011, NFR-016 and BR-005 checks
> **Author / role:** Claude (Opus 5.5) / architect
> **Status:** Implemented (2026-12-16, CHORE-046; approved 2026-12-16 with the §9.1 choices as written)
> **Last Updated:** 2026-12-16

---

## 1. Summary

The bot gets an app-like menu under the message field of a private chat: Telegram's reply keyboard (`ReplyKeyboardMarkup`), in 2 columns, kept open (`is_persistent`), sized to its buttons (`resize_keyboard`), with a hint in the message field (`input_field_placeholder`). Three shortcuts open the site inside Telegram; four are answered by the bot: cuisines from the database, a note for owners, a language switch and a guide. Groups, channels and linking with `/start <code>` are unchanged. Nothing about the person is stored.

## 2. Design

### 2.1 The menu

`B` = `APP_PUBLIC_WEB_URL` without a trailing `/`; `L` = the menu's language, `en` or `km` (§2.3). Layout as the owner proposed:

| Row | English | Khmer | Tapping it |
|---|---|---|---|
| 1 | 🍽️ Book a table | 🍽️ កក់តុអាហារ | Mini App `B/L` |
| 1 | 🔍 Restaurants | 🔍 ស្វែងរកហាង | Mini App `B/L/restaurants` |
| 2 | 📅 My reservations | 📅 ការកក់របស់ខ្ញុំ | Mini App `B/L/account/reservations` |
| 2 | 🍜 Cuisines | 🍜 ប្រភេទម្ហូប | Bot reply: cuisines (§2.4) |
| 3 | 👨‍🍳 For owners | 👨‍🍳 សម្រាប់ម្ចាស់ហាង | Bot reply: owners (§2.5) |
| 3 | 🌐 Language | 🌐 ផ្លាស់ប្តូរភាសា | Bot reply: the menu in the other language (§2.3) |
| 4 | 📚 Help & guide | 📚 ការណែនាំ & ជំនួយ | Bot reply: guide (§2.5) |

```json
{"keyboard": [[…], […], […], […]], "resize_keyboard": true, "is_persistent": true,
 "input_field_placeholder": "Choose from the menu" | "ជ្រើសរើសពីម៉ឺនុយ"}
```

A Mini App button is `{"text", "web_app": {"url"}}`. Telegram allows it only in private chats and only with `https`. With an `http` address (local development) the three site buttons are plain text buttons, and tapping one gets a text reply with the address (§2.6).

The menu is sent with: the `/start` card (FR-Q-021 (a)), the language switch, and the hint for other text (FR-Q-024 (a)). Cuisines, owners and guide replies carry their own buttons under the message (inline), and the menu stays open because it is persistent.

### 2.2 What `/start` sends (FR-Q-021, CR-007)

Proposal (a): the SPEC-012 photo card (picture, HTML caption), with `reply_markup` = the menu instead of the inline buttons. The caption's three icon lines stay; nothing else changes. Without `https`: the HTML text greeting with the addresses written out, and the menu with plain buttons. If the picture fails, the text fallback (SPEC-012 §2.4) also carries the menu.

### 2.3 Language without storing it (FR-Q-022)

- `/start` and free text: from `message.from.language_code` (`km`, `km-…` → Khmer; otherwise English), as SPEC-012 §2.3.
- A menu label: the language of the label. Every label exists in both languages and they differ, so the label alone tells the language.
- "🌐 Language" in Khmer answers "Menu: English" with the English menu; in English it answers "ម៉ឺនុយ៖ ខ្មែរ" with the Khmer menu.
- Nothing is written to the database; the language lives only in the person's Telegram app, as the menu it shows.

### 2.4 Cuisines (FR-Q-023)

```sql
SELECT c.slug, c.name_en, c.name_km FROM cuisines c
WHERE EXISTS (SELECT 1 FROM restaurant_cuisines rc JOIN restaurants r ON r.id = rc.restaurant_id
              WHERE rc.cuisine_id = c.id AND r.status = 'APPROVED')
```

Sorted by the name in `L` (Java `Collator` for the locale), at most 20. Reply, plain text: "🍜 Cuisines on Restaurant Booking: 9" / "🍜 ប្រភេទម្ហូបនៅលើ កក់តុអាហារ៖ 9", with inline Mini App buttons 2 per row, each opening `B/L/restaurants?cuisine=<slug>`, then a last row "🔍 All restaurants" / "🔍 ភោជនីយដ្ឋានទាំងអស់" → `B/L/restaurants`. Over 20: the first 20, and the last row says "See all 27 cuisines". None: "No cuisines yet" with the "All restaurants" button. Without `https`: the names and addresses as text, no buttons. Cuisine names are admin input; the reply is plain text, so no escaping is needed.

### 2.5 Owners and guide (FR-Q-025)

Both are static, in HTML mode (no user input), in `L`:

- **For owners:** how to register a restaurant (approval by an administrator, D-003), and how to get booking alerts here (dashboard → restaurant → Telegram alerts → Connect; SPEC-011). Inline buttons: "Owner dashboard" → `B/L/owner`, "Register your restaurant" → `B/L/register`.
- **Help & guide** (also `/help`): four steps (choose a restaurant, pick date, time and party size, sign in or create an account, see or cancel in My reservations), the language switch, and that Telegram Web shows the in-app page empty (SPEC-012 §2.5). Inline button: "🌐 Open in browser" → `B/L` (`url`, works everywhere).

### 2.6 Which messages are answered

| Message | Private chat | Group, supergroup, channel |
|---|---|---|
| `/start <code-shaped>` | SPEC-011 linking, unchanged; reply without menu | Unchanged |
| `/start` (with or without other text), `/start@<this bot>` | §2.2 card with the menu | Ignored |
| `/help` | Guide (§2.5) | Ignored |
| One of the 14 labels, exactly (after trimming spaces) | §2.1 to §2.5 | Ignored |
| A site label with an `http` address | Text with the address | Ignored |
| Other text, other commands | Hint with the menu (FR-Q-024 (a)) | Ignored |
| Another bot's command, edited messages, non-text | Ignored | Ignored |

The hint: "Choose from the menu below. · សូមជ្រើសរើសពីម៉ឺនុយខាងក្រោម។". It also gives back the menu to someone whose menu was hidden or is from an older version.

### 2.7 Sending

As SPEC-012 §2.4: one try per reply after the offset is committed, nothing queued or stored; the photo-to-text fallback stays.

## 3. Interfaces

No HTTP endpoint changes. Telegram: `sendPhoto` and `sendMessage` take either `reply_markup.inline_keyboard` (as now) or `reply_markup.keyboard` with `resize_keyboard`, `is_persistent` and `input_field_placeholder`.

## 4. Data Changes

None. One read-only query over `cuisines`, `restaurant_cuisines` and `restaurants` (§2.4).

## 5. Edge Cases & Error Handling

| Case | Result |
|---|---|
| A label with extra spaces | Matched after trimming |
| A label in a group (someone copied it) | Ignored |
| An owner's private alert chat taps the menu | Answered like anyone; alerts unaffected |
| A cuisine whose only restaurant is suspended or pending | Not listed |
| 0 or more than 20 public cuisines | §2.4 |
| Telegram rejects the reply (`403`, `429`) | Dropped, one `WARN` line |
| Telegram Web | Mini App buttons open an empty panel (NFR-011 unchanged); the guide's "Open in browser" works |

## 6. Acceptance Criteria → Test Cases

| Acceptance criterion (from FR) | TC ID | Type |
|---|---|---|
| FR-038: `/start` in a private chat gets the card with the 4-row menu (2, 2, 2, 1), `resize_keyboard`, `is_persistent`, the placeholder, Mini App buttons to `B/L`, `B/L/restaurants`, `B/L/account/reservations`; `km` and `en` by Telegram language | TC-267 | integration |
| FR-038: "Language" in Khmer gives the English menu and vice versa; every label is answered in its own language; nothing stored | TC-268 | integration |
| FR-038: "Cuisines" lists only cuisines of approved restaurants, sorted in the language, with buttons to `?cuisine=<slug>` and "All restaurants" (the empty reply is in TC-272: the shared test database always has cuisines) | TC-269 | integration |
| FR-038: "For owners", "Help & guide" and `/help` replies and their buttons, in both languages | TC-270 | integration |
| FR-038: other text gets the hint with the menu; in groups labels, text and `/start` get nothing; `/start <code>` links as before without the menu | TC-271 | integration |
| FR-038: menu and replies with an `http` address have no Mini App buttons; site labels answer with the address; labels match both languages after trimming; more than 20 cuisines | TC-272 | unit |
| FR-038, BR-005: after every kind of tap, no row is written apart from the poll offset | TC-273 | integration |
| FR-038: with a real bot, the menu shows and stays on a phone and Telegram Desktop; Mini App buttons open the site; the language switch works | TC-274 | manual |

TC-259 and TC-262 (SPEC-012) change with CR-007: the card carries the menu instead of inline buttons.

## 7. Security / Performance Notes

- Nothing from Telegram is stored. The language is in the person's menu, not on the server.
- The cuisine reply reads only public data (approved restaurants' cuisines), the same data as `GET /api/v1/cuisines` and the public search.
- Every private message now gets at most one reply. A person can only fill their own chat; the poller handles updates one at a time, so bookings and alerts are not affected.

## 8. Files Expected to Change

- **API:**
  - new `notification/BotMenu.java` (labels, menu, replies);
  - `notification/Greeting.java` (menu instead of inline buttons);
  - `notification/TelegramLinkService.java` (§2.6 routing, cuisine query);
  - `notification/TelegramClient.java` (`reply_markup` as a map);
  - `notification/TelegramPoller.java`.
- **API tests:** new `notification/BotMenuTest.java` and `notification/TelegramMenuIT.java`; `GreetingTest`, `TelegramGreetingIT`.
- **Docs:** SPEC-012 (pointer to this SPEC), RUNBOOK §8.1, TEST-PLAN, traceability, verify report.
- **Web:** none.

## 9. Open Questions

### 9.1 Choices made in this SPEC (approved by owner 2026-12-16)

1. **`/start` (FR-Q-021):** one photo card carrying the menu; no buttons under it. Alternative: keep the card's buttons and send the menu in a second message.
2. **Language (FR-Q-022):** Telegram language at `/start`; afterwards the label's own language; nothing stored.
3. **Cuisines (FR-Q-023):** only cuisines with an approved restaurant, alphabetical, up to 20 buttons. Alternative: all cuisines.
4. **Other text (FR-Q-024):** a short hint with the menu. Alternative: ignore, as today.
5. **Owners and help (FR-Q-025):** as §2.5; `/help` = "Help & guide".
6. **New Khmer text** (the owner's labels, the placeholder, the hint, the guide and owners texts) joins the native-speaker review (CHORE-013).

### 9.2 Not in scope

Booking inside the chat, storing a language per chat, Telegram sign-in, the bot's own menu button (`setChatMenuButton`), commands list (`setMyCommands`), a menu in groups.

## 10. As Built (2026-12-16, CHORE-046)

- `BotMenu` holds the 14 labels, the reply keyboard (`menu`), the answers (`answer`, `hint`) and the cuisine, owners and guide replies. Labels are matched exactly after trimming; the label's language is the answer's language.
- `TelegramLinkService.handle`: the code pattern first (SPEC-011, unchanged); anything else outside private chats is ignored; in a private chat `privateChat` routes `/start` (card), `/help` (guide), another bot's command (ignored), other commands and text that is no label (hint), labels (`BotMenu.answer`). The cuisine query runs only for the cuisines label.
- `Greeting.markup` is the menu (was inline buttons); with `http` the text keeps the four addresses and the menu has plain buttons.
- `TelegramClient.sendMessage` and `sendPhoto` take any `reply_markup` map. The poller is unchanged apart from passing it.
- Owners and guide quote the site's own labels ("I own a restaurant", "Telegram alerts", "Connect a Telegram chat" and their Khmer forms in `km.ts`).
