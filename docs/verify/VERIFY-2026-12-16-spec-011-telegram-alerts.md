# Verify Report: SPEC-011 Telegram booking alerts (2026-12-16)

> **Requirements covered:** FR-016, FR-035, NFR-016 (with NFR-001, NFR-006, NFR-007, NFR-008, NFR-009 checks for the new paths)
> **Commit / branch:** `main`, the CHORE-041 commit (parent `67f29b1`)
> **Verified by:** Claude (Opus 5.5)

---

## 1. Commands Run

```text
cd apps/api && ./mvnw -q compile && ./mvnw -q test-compile                       # exit 0
cd apps/api && ./mvnw verify -Dtest='AlertMessagesTest,RetryScheduleTest' \
    -Dit.test='AlertDeliveryIT,AlertRetryIT,TelegramLinkIT,TelegramOffIT,RetentionIT,MigrationIT,AuthorizationMatrixIT' \
    -Dsurefire.failIfNoSpecifiedTests=false -Djacoco.skip=true                  # 21 IT, 4 failed: test mistakes, §4
cd apps/api && ./mvnw verify -Dtest=NoSuchTest -Dit.test='AlertDeliveryIT,AlertRetryIT' ...   # 8 passed
cd apps/api && ./mvnw verify -Dopenapi.update=true -Dit.test=OpenApiIT -Dtest=NoSuchTest \
    -Dsurefire.failIfNoSpecifiedTests=false                                     # 2 passed; openapi.json regenerated (80 operations)
cd apps/api && ./mvnw verify                                                    # unit 106 passed, integration 172 passed, BUILD SUCCESS
cd apps/web && npx vitest run src/components/owner/TelegramAlerts.test.tsx      # 7 passed (after §4)
cd apps/web && npm run lint                                                     # exit 0
cd apps/web && npm run typecheck                                                # exit 0
cd apps/web && npm test                                                         # 41 files, 245 passed (includes contract.test.ts)
docker compose -f compose.yaml -f compose.e2e.yaml config --quiet               # exit 0
docker compose -f compose.yaml -f compose.perf.yaml config --quiet              # exit 0
docker compose -p restaurant-booking-e2efresh -f compose.yaml -f compose.e2e.yaml up -d --build --wait db api
    # API log: "Telegram alerts on for bot @rb_stub_bot"; the e2e token appears 0 times in the API log
cd apps/web && npm run test:e2e                                                 # 183 passed, 1 failed, 2 skipped (4.9 min)
cd apps/web && npx playwright test -g "TC-144|TC-255" --repeat-each=5           # 39 passed, 1 failed (TC-144 mobile)
cd apps/web && npx playwright test -g TC-144 --project=mobile-chromium --repeat-each=N   # see §4 (BUG-005)
docker compose -p restaurant-booking-e2efresh -f compose.yaml -f compose.e2e.yaml down -v
./perf/run.sh                                                                   # TC-256, see §2
./.github/scripts/security-scan.sh                                              # npm audit 0; OSV "No issues found"; gitleaks history "no leaks found"
docker run ... gitleaks:v8.30.1 dir <copy of the changed files> --redact        # 1 finding: the accepted test JWT secret, §4
python3 .claude/hooks/trace_check.py                                            # [guard:trace_check] OK
python3 -m unittest discover -s .claude/hooks -p "test_*.py"                    # Ran 22 tests, OK
```

The full e2e run builds the production web app through the Playwright web server, so the build passed too. The demo stack was stopped for the e2e runs and restarted afterwards.

## 2. Results

| TC ID | Requirement | Result | Evidence (log line, screenshot, test name) |
|-------|-------------|--------|---------------------------------------------|
| TC-236 | FR-016 | Pass | `AlertDeliveryIT.anOnlineBookingSendsOneAlertWithTheBookingFactsAndNoContactDetails`: exact text, no phone or family name, link previews off, no `parse_mode`, chat `last_result` SENT |
| TC-237 | FR-016 | Pass | `AlertDeliveryIT.customerAndAdministratorCancellationsAlertButTheOwnersOwnActionsDoNot`: 5 alerts; the owner's cancel, phone booking, complete and no-show add none |
| TC-238 | FR-016 | Pass | `AlertDeliveryIT.eachChatGetsTheLanguageOfTheOwnerWhoLinkedIt` |
| TC-239 | FR-016, NFR-016 | Pass | `AlertRetryIT`: booking under 1 s with a silent stub; FAILED after 5 tries, each at least 1 s apart (test schedule); log line `Telegram alert failed: notification=… chat=… event=CREATED tries=5 reason=timed out` |
| TC-240 | NFR-016 | Pass | `RetryScheduleTest` (2 tests): defaults and `application.yaml` give 5 tries, delays 1, 5, 10, 15 minutes (31 in total) |
| TC-241 | NFR-016 | Pass | `AlertRetryIT`: `500`, then `429` `retry_after` 3, then delivered; gap after the 429 at least 3 s; 3 attempts, SENT |
| TC-242 | NFR-016 | Pass | `AlertRetryIT`: `403` and `400` fail after 1 attempt; `migrate_to_chat_id` moves the chat and delivers |
| TC-243 | NFR-016 | Pass | `AlertDeliveryIT`: 4 concurrent calls, one `201`, three `409`; an Idempotency-Key replay `200`; 2 notifications in total |
| TC-244 | NFR-016 | Pass | `TelegramOffIT`: no token; booking CONFIRMED, 0 notifications, poller not running, `enabled:false`, `409 TELEGRAM_DISABLED`, no code stored |
| TC-245 | FR-035 | Pass | `TelegramLinkIT`: `t.me/test_alert_bot?start=` / `?startgroup=` links; private chat and supergroup linked in `en` and `km`; audit details `{"chatType": …}` only |
| TC-246 | FR-035 | Pass | `TelegramLinkIT`: expired, used and unknown codes get the bilingual "not valid" reply; a command for another bot gets no answer |
| TC-247 | FR-035 | Pass | `TelegramLinkIT`: `409 TELEGRAM_CHAT_LIMIT`; an older code gets the limit reply; 3 chats remain |
| TC-248 | FR-035, NFR-001 | Pass | `TelegramLinkIT` (another owner `404` on all three, customer `403`, anonymous `401`) and the three new rows in `AuthorizationMatrixIT` |
| TC-249 | FR-035 | Pass | `TelegramLinkIT`: after removal no further `sendMessage` calls and no notification rows; audit `TELEGRAM_CHAT_REMOVED` |
| TC-250 | NFR-016 | Pass | `RetentionIT.alertRecordsGoAfterThirtyDaysAndLinkCodesADayAfterExpiry` |
| TC-251 | FR-035 | Pass | `TelegramLinkIT`: after `stop()`/`start()` the handled update is not handled again; edited messages, channel posts, `/help` and plain text are ignored |
| TC-252 | FR-016 | Pass | `AlertMessagesTest` (3 tests): Phnom Penh and Berlin, Khmer date across midnight, first word cut to 30 characters |
| TC-253 | NFR-016 | Pass | `AlertRetryIT.theBotTokenAppearsInNoLogRecordOrResponse`: `last_error` and the API response show `***`; captured output has no token |
| TC-254 | FR-035 | Pass | `TelegramAlerts.test.tsx`, 7 tests |
| TC-255 | FR-035, NFR-006, NFR-009 | Pass | `owner-alerts.spec.ts`, desktop and mobile: `en` and `km` on (stub) and off (API answer given in the browser), axe and 320 px each; links match `t.me/rb_stub_bot?start=…`; `?date=` opens that day. TC-145 now also scans `/alerts` (passed, desktop and mobile) |
| TC-256 | NFR-016, NFR-007 | Pass | Load test with alerts on and one stub chat per restaurant (table below) |
| TC-257 | FR-016, FR-035 | Not run | Manual; needs the owner's bot token. Tracked as CHORE-042 |
| TC-258 | FR-035, NFR-016 | Pass | `MigrationIT`: V7 → V8 leaves users and reservations unchanged; poll state seeded with 0 |

TC-256 on the throwaway stack (same machine as the earlier reports; 50 users, 1 minute warm-up, 5 minutes measured, then the booking scenario; `perf/seed.sql` now links one chat per restaurant):

| Requests | Count | p50 | p95 | p99 | Failed | Target |
|---|---|---|---|---|---|---|
| Search | 7447 | 6.75 ms | 20.14 ms | 40.48 ms | 0 | p95 < 300 ms |
| Availability | 7425 | 7.03 ms | 23.15 ms | 55.75 ms | 0 | p95 < 300 ms |
| Book | 588 | 17.04 ms | 70.68 ms | 292.8 ms | 0 | every booking checked |

`checks_succeeded 100.00% 18613 out of 18613`, including `✓ booked`. Ten seconds after the run: `SENT | 588` (one alert per booking, none pending or failed). The earlier run without alerts had p95 23 ms and 24.99 ms.

## 3. Traceability Check

```text
[guard:trace_check] OK
```

## 4. Issues Found

- **BUG-005 occurs more often with this change (not fixed).** The full e2e run had one failure: TC-144 on mobile, at its last step (the "English" link on `/km/…/hours` is clicked at once and the URL stays `/km`). This is the known BUG-005 step. Measured on mobile with `--repeat-each`:

  | Code | Runs | Failed |
  |---|---|---|
  | Committed `67f29b1` (scratch worktree, same API stack) | 20 + 40 | 0 |
  | This change | 1 + 5 + 20 + 40 + 40 | 1 + 1 + 2 + 3 + 1 |
  | This change, test not visiting `/alerts` | 40 | 3 |
  | This change, with tracing on | 20 | 0 |
  | This change without the new section link | 40 | 1 |

  So the app change, not the test, makes the failure more likely (11 of 166 against 0 of 60). A request log of a failed run shows the click at 304 ms after load sends no `PATCH /api/v1/me` and loads no page; the restaurant had loaded at 299 ms. The cause is still unknown. BUG-005 in `TODO.md` carries these numbers. The CHORE-041 tests themselves passed in every run.
- **Test fixes during the work:**
  - `AlertRetryIT` compared `attempts` with `(short) n`; JDBC returns a PostgreSQL `smallint` as `Integer`.
  - `AlertDeliveryIT` expected the two cancellation alerts in order; they are sent in one batch, so the order is not fixed.
  - `TelegramAlerts.test.tsx`: jsdom computes link names without the space before the hidden "(opens in a new tab)" text; the test matches with `\s*`.
- **Load-test seed.** The first TC-256 attempt was stopped: the seed linked no chats, so no alert would have been queued. `perf/seed.sql` now links one per restaurant and `perf/run.sh` prints the alert counts.
- **Secret scan of the working tree.** One `generic-api-key` finding, `application-test.yaml` line 5: the throwaway JWT test secret already accepted in `.gitleaksignore`. The new made-up tokens (`test-only-telegram-token`, `e2e-stub-token`, `perf-stub-token`) were not flagged.
- The new Khmer text joins the native-speaker review (CHORE-013).

## 5. Verdict

- [x] **Verified:** NFR-016 (all its TCs pass); the matrix row is `Verified`.
- [ ] **Not verified:** FR-016 and FR-035. All their automated TCs pass. They stay Approved until the manual TC-257 is run with a real bot (CHORE-042).
