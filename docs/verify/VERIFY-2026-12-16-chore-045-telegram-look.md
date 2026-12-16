# Verify Report: Telegram greeting photo card and alert icons, CHORE-045 (2026-12-16)

> **Requirements covered:** FR-037 (SPEC-012 §2.2, §2.4 as amended), FR-016 (SPEC-011 §2.5 first line); regression for FR-035, NFR-016
> **Commit / branch:** `main`, the CHORE-045 commit on top of `2618c70`
> **Verified by:** Claude (Opus 5.5)

---

## 1. Commands Run

```text
cd apps/api && ./mvnw verify -Dtest=GreetingTest,AlertMessagesTest,RetryScheduleTest \
    -Dit.test='TelegramGreetingIT,TelegramLinkIT,TelegramOffIT,AlertDeliveryIT,AlertRetryIT' \
    -Dsurefire.failIfNoSpecifiedTests=false
cd apps/api && ./mvnw verify
./.github/scripts/security-scan.sh
python3 .claude/hooks/trace_check.py
python3 -m unittest discover -s .claude/hooks -p "test_*.py"
```

Not run: the web checks and Playwright (no web file changed; the picture is the existing `apps/web/public/images/hero-palace.jpg`), the load test, and the OpenAPI update (no endpoint changed; `OpenApiIT` passed in `./mvnw verify`). Not seen: how the card looks in a real Telegram app (TC-265, manual, CHORE-042).

## 2. Results

Focused run: unit `Tests run: 11, Failures: 0`; integration `Tests run: 21, Failures: 0`.

Full run:

```text
[INFO] Tests run: 112, Failures: 0, Errors: 0, Skipped: 0
[INFO] Tests run: 178, Failures: 0, Errors: 0, Skipped: 0
[INFO] BUILD SUCCESS
```

(Previous full run, CHORE-044: 110 and 177. Added: two `GreetingTest` cases and `TelegramGreetingIT` TC-266.)

| TC ID | Requirement | Result | Evidence (log line, screenshot, test name) |
|-------|-------------|--------|---------------------------------------------|
| TC-259 | FR-037 | Pass | `TelegramGreetingIT.aBareStartInAPrivateChatGetsOneBilingualGreetingWithButtons`: one `sendPhoto`, `photo` = `https://web.test/images/hero-palace.jpg`, `parse_mode` HTML, buttons with icons |
| TC-260 | FR-037, FR-035 | Pass | `TelegramGreetingIT.aCodeKeepsTheLinkingFlow…`: linking reply is a plain `sendMessage` without `parse_mode` |
| TC-261 | FR-037 | Pass | `TelegramGreetingIT.groupsGetNoGreeting`; `TelegramLinkIT` 6/6 |
| TC-262 | FR-037 | Pass | `TelegramGreetingIT.theShortcutsFollowThePersonsTelegramLanguage` |
| TC-263 | FR-037 | Pass | `TelegramGreetingIT.greetingsStoreNothing` |
| TC-264 | FR-037 | Pass | `GreetingTest` 6/6, including caption HTML well-formed and ≤ 1024 visible characters, addresses escaped |
| TC-266 | FR-037 | Pass | `TelegramGreetingIT.aPictureTelegramCannotFetchFallsBackToTheSameGreetingAsText`: `400` → `sendPhoto`, `sendMessage`; `403` → `sendPhoto` only |
| TC-236 to TC-243 (alerts, rerun) | FR-016, NFR-016 | Pass | `AlertMessagesTest` 3/3, `AlertDeliveryIT` 4/4, `AlertRetryIT` 4/4 with the 🔔 / ❌ first lines |
| TC-265 | FR-037, NFR-011 | Not run | Manual, needs a real bot and an `https` address |

Security scan (exit 0): `found 0 vulnerabilities`; OSV-Scanner `No issues found` (555 and 147 packages); gitleaks `no leaks found`. Guard tests: `Ran 22 tests ... OK`.

## 3. Traceability Check

```text
[guard:trace_check] OK
```

## 4. Issues Found

None.

## 5. Verdict

- [ ] **Verified:** not yet; TC-265 (manual) outstanding, FR-037 stays Approved
- [x] **Implemented:** all automated TCs pass
