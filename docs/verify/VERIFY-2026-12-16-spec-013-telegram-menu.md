# Verify Report: SPEC-013 Telegram bot menu in private chats (2026-12-16)

> **Requirements covered:** FR-038 (PRD-017, CR-007), FR-037 as changed by CR-007; regression for FR-016, FR-035, NFR-016
> **Commit / branch:** `main`, the CHORE-046 commit on top of `1c51f0c`
> **Verified by:** Claude (Opus 5.5), CHORE-046

---

## 1. Commands Run

```text
cd apps/api && ./mvnw verify -Dtest='GreetingTest,BotMenuTest,AlertMessagesTest,RetryScheduleTest' \
    -Dit.test='TelegramMenuIT,TelegramGreetingIT,TelegramLinkIT,TelegramOffIT,AlertDeliveryIT,AlertRetryIT' \
    -Dsurefire.failIfNoSpecifiedTests=false
cd apps/api && ./mvnw verify
./.github/scripts/security-scan.sh
python3 .claude/hooks/trace_check.py
python3 -m unittest discover -s .claude/hooks -p "test_*.py"
```

Not run: web checks and Playwright (no web file changed), the load test, the OpenAPI update (no endpoint changed; `OpenApiIT` passed in `./mvnw verify`). Not seen: the menu in a real Telegram app (TC-274, manual, CHORE-042).

## 2. Results

Focused run: unit `Tests run: 15, Failures: 0`; integration `Tests run: 27, Failures: 0`.

Full run:

```text
[INFO] Tests run: 116, Failures: 0, Errors: 0, Skipped: 0
[INFO] Tests run: 184, Failures: 0, Errors: 0, Skipped: 0
[INFO] BUILD SUCCESS
```

(Previous full run, CHORE-045: 112 and 178. Added: `BotMenuTest` 5, `TelegramMenuIT` 6; `GreetingTest` went from 6 to 5 cases with the inline buttons gone.)

| TC ID | Requirement | Result | Evidence (log line, screenshot, test name) |
|-------|-------------|--------|---------------------------------------------|
| TC-267 | FR-038 | Pass | `TelegramMenuIT.startGivesTheMenuWithItsSettingsInThePersonsLanguage` |
| TC-268 | FR-038 | Pass | `TelegramMenuIT.theLanguageButtonSwapsTheMenuAndEveryLabelIsAnsweredInItsOwnLanguage` |
| TC-269 | FR-038 | Pass | `TelegramMenuIT.cuisinesListOnlyThoseOfPublicRestaurantsWithLinks` (cuisine of a draft restaurant not listed) |
| TC-270 | FR-038 | Pass | `TelegramMenuIT.ownersAndGuideAnswersWithTheirButtons` |
| TC-271 | FR-038, FR-035 | Pass | `TelegramMenuIT.otherTextGetsTheHintWhileGroupsAndLinkingAreUnchanged` |
| TC-272 | FR-038 | Pass | `BotMenuTest` 5/5 (http menu, label matching, 27 and 0 cuisines) |
| TC-273 | FR-038 | Pass | `TelegramMenuIT.menuTapsStoreNothing` |
| TC-259 to TC-264, TC-266 | FR-037 (CR-007) | Pass | `TelegramGreetingIT` 6/6, `GreetingTest` 5/5 with the menu on the card |
| TC-245 to TC-249, TC-251 | FR-035 | Pass | `TelegramLinkIT` 6/6 |
| TC-236 to TC-243 | FR-016, NFR-016 | Pass | `AlertMessagesTest` 3/3, `AlertDeliveryIT` 4/4, `AlertRetryIT` 4/4 |
| TC-274 | FR-038 | Not run | Manual, needs a real bot and an `https` address |

Security scan (exit 0): `found 0 vulnerabilities`; OSV-Scanner `No issues found` (555 and 147 packages); gitleaks `no leaks found`. Guard tests: `Ran 22 tests ... OK`.

## 3. Traceability Check

```text
[guard:trace_check] OK
```

## 4. Issues Found

None.

## 5. Verdict

- [ ] **Verified:** not yet; TC-274 (manual) outstanding, FR-038 stays Approved
- [x] **Implemented:** all automated TCs pass
