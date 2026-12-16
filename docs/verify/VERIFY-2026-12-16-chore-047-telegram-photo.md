# Verify Report: Telegram welcome photo swap, CHORE-047 (2026-12-16)

> **Requirements covered:** FR-037, FR-038 (SPEC-012 §2.2, §10; SPEC-013 §2.2; CHORE-047)
> **Commit / branch:** `main`, CHORE-047 commit on top of `ed355e9`
> **Verified by:** Antigravity, CHORE-047

## Summary

Replaced the `/start` and `/help` Telegram welcome card image from `/images/hero-palace.jpg` to `/images/telegram-welcome.jpg` (1024×580 JPEG screenshot of the platform hero banner, stored in `apps/web/public/images/telegram-welcome.jpg`). `hero-palace.jpg` remains unchanged for the website hero slideshow and About page.

## Scope & changes

- Added `apps/web/public/images/telegram-welcome.jpg` (1024×580 JPEG, verified with `file` and `sips`).
- Updated `Greeting.PHOTO_PATH` and class Javadoc in `apps/api/src/main/java/com/restaurantbooking/api/notification/Greeting.java`.
- Updated URL assertions in `GreetingTest.java` and `TelegramGreetingIT.java`.
- Updated `docs/specs/SPEC-012-telegram-greeting.md` (§2.2, §10) and `docs/ops/RUNBOOK.md` (§8.1 step 5).

## Checks run (all on final files)

| Check | Command | Result |
|---|---|---|
| API notification unit & IT suites | `cd apps/api && ./mvnw -B verify -Dtest=GreetingTest,BotMenuTest,AlertMessagesTest,RetryScheduleTest -Dit.test=TelegramGreetingIT,TelegramMenuIT -Dsurefire.failIfNoSpecifiedTests=false` | Pass — 15 unit tests (`GreetingTest` 5, `BotMenuTest` 5, `AlertMessagesTest` 3, `RetryScheduleTest` 2) and 12 integration tests (`TelegramGreetingIT` 6, `TelegramMenuIT` 6), 0 failures |
| Web lint & typecheck | `cd apps/web && npm run lint && npm run typecheck` | Pass — 0 findings |
| Web unit tests | `cd apps/web && npm test` | Pass — 41 files, 246 tests passed |
| Hook guard tests | `python3 -m unittest discover -s .claude/hooks -p "test_*.py"` and `.codex/hooks` | Pass — 22 + 22 tests OK |
| Traceability check | `python3 .claude/hooks/trace_check.py` | Pass (`[guard:trace_check] OK`) |

Not run: full Playwright e2e suite (no frontend component or route logic changed; static image addition only) and manual real-bot check (`TC-265`, `TC-274` tracked in `CHORE-042`).
