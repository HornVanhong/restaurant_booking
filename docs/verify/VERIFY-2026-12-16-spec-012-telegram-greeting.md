# Verify Report: SPEC-012 Telegram greeting with links into the platform (2026-12-16)

> **Requirements covered:** FR-037 (PRD-017, CR-006); regression for FR-016, FR-035, NFR-016
> **Commit / branch:** `main`, the CHORE-044 commit on top of `eaf9fe3`
> **Verified by:** Claude (Opus 5.5), CHORE-044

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

Not run: the web checks and the Playwright suite (no web file changed), `./perf/run.sh` (the poller's greeting path does not touch booking or search), and the OpenAPI update (no endpoint changed; `OpenApiIT` passed inside `./mvnw verify`).

## 2. Results

Focused run: unit `Tests run: 9, Failures: 0`; integration `Tests run: 20, Failures: 0`.

Full run (`./mvnw verify`):

```text
[INFO] Tests run: 110, Failures: 0, Errors: 0, Skipped: 0
[INFO] Tests run: 177, Failures: 0, Errors: 0, Skipped: 0
[INFO] BUILD SUCCESS
```

The previous full run (CHORE-041) had 106 unit and 172 integration tests; the 4 and 5 added are `GreetingTest` and `TelegramGreetingIT`.

| TC ID | Requirement | Result | Evidence (log line, screenshot, test name) |
|-------|-------------|--------|---------------------------------------------|
| TC-259 | FR-037 | Pass | `TelegramGreetingIT.aBareStartInAPrivateChatGetsOneBilingualGreetingWithButtons` |
| TC-260 | FR-037, FR-035 | Pass | `TelegramGreetingIT.aCodeKeepsTheLinkingFlowAndEverythingElseWithoutACodeIsGreeted` |
| TC-261 | FR-037 | Pass | `TelegramGreetingIT.groupsGetNoGreeting`; `TelegramLinkIT` (TC-251) 6/6 |
| TC-262 | FR-037 | Pass | `TelegramGreetingIT.theShortcutsFollowThePersonsTelegramLanguage` |
| TC-263 | FR-037 | Pass | `TelegramGreetingIT.greetingsStoreNothing` |
| TC-264 | FR-037 | Pass | `GreetingTest` 4/4 (`Tests run: 4, Failures: 0 ... GreetingTest`) |
| TC-244 | FR-037 (channel off) | Pass | `TelegramOffIT` 1/1 |
| TC-265 | FR-037, NFR-011 | Not run | Manual: needs a real bot token and an `https` public address (with TC-257, CHORE-042) |

Regression in the full run: `AlertDeliveryIT` 4/4, `AlertRetryIT` 4/4, `TelegramLinkIT` 6/6, `AuthorizationMatrixIT` 2/2, `LogRedactionIT` 1/1.

Security scan (`./.github/scripts/security-scan.sh`, exit 0):

```text
== npm audit
found 0 vulnerabilities
== OSV-Scanner
Scanned /repo/apps/web/package-lock.json file and found 555 packages
Scanned /repo/apps/api/target/bom.cdx.json file and found 147 packages
No issues found
== gitleaks (history)
no leaks found
```

Guard tests: `Ran 22 tests ... OK`.

## 3. Traceability Check

```text
[guard:trace_check] OK
```

## 4. Issues Found

None. Not checked: what real Telegram apps do with the buttons (TC-265).

## 5. Verdict

- [ ] **Verified:** not yet; TC-265 (manual) is outstanding
- [x] **Implemented:** every automated TC for FR-037 passes; FR-037 stays Approved until the owner records TC-265
