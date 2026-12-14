# Verify Report: SPEC-004 customer frontend, localization and accessibility (2026-12-14)

> **Requirements covered:** NFR-006, NFR-009; customer interface of FR-001, FR-002, FR-003, FR-004, FR-005, FR-010, FR-011, FR-012, FR-013, FR-018, FR-025, NFR-002
> **Commit / branch:** `main`, the commit that adds this report (CHORE-009)
> **Verified by:** Claude (Sonnet 5.5). Claude also wrote the code, so this is not an independent review.

---

## 1. Commands Run

```text
docker compose -f compose.yaml -f compose.e2e.yaml up -d --wait db api
cd apps/web && npm run lint && npm run typecheck && npm test
  → eslint and tsc: no output (pass); Test Files 17 passed (17), Tests 81 passed (81)
cd apps/web && npm run test:e2e          # production build, desktop-chromium and mobile-chromium
  → 62 passed (1.8m)
cd apps/api && ./mvnw -B verify          # no API source changed in this phase
  → Tests run: 93, Failures: 0, Errors: 0, Skipped: 0 (unit)
  → Tests run: 96, Failures: 0, Errors: 0, Skipped: 0 (integration); BUILD SUCCESS
python3 -m unittest discover -s .claude/hooks -p "test_*.py"   → Ran 22 tests, OK
python3 -m unittest discover -s .codex/hooks -p "test_*.py"    → Ran 22 tests, OK
python3 .claude/hooks/trace_check.py                           → [guard:trace_check] OK
docker compose up -d --build --wait db api web                 # normal limits, containers healthy
curl http://127.0.0.1:3000/                                    → 307 to /en
curl http://127.0.0.1:3000/km                                  → 200
curl http://127.0.0.1:3000/healthz/ready                       → {"status":"UP","api":"UP"}
```

Manual checks on the built app:
- Screenshots of home, restaurant page, booking panel, review and confirmation in `en` and `km`, desktop and mobile widths (not all combinations).
- With the web server pointed at an unreachable API (`API_ORIGIN=http://127.0.0.1:9`), `/en` showed "Something went wrong. / Please try again in a moment. / Try again" and no technical detail.

## 2. Results

| TC ID | Requirement | Result | Evidence (test) |
|-------|-------------|--------|-----------------|
| TC-100 | NFR-009 | Pass | `src/lib/i18n/messages.test.ts` |
| TC-101 | NFR-009, FR-012 | Pass | `src/lib/i18n/format.test.ts` |
| TC-102 | NFR-009 | Pass | `src/lib/i18n/routing.test.ts` |
| TC-103 | FR-004 | Pass | `src/lib/api/search.test.ts` |
| TC-104 | FR-010 | Pass | `src/components/booking/BookingPanel.test.tsx` |
| TC-105 | FR-011 | Pass | `src/components/booking/ReviewForm.test.tsx` |
| TC-106 | FR-013 | Pass | `src/components/reservations/CancelDialog.test.tsx` |
| TC-107 | NFR-009 | Pass | `src/components/LanguageSwitcher.test.tsx` |
| TC-108 | FR-003, FR-004 | Pass | `e2e/discovery.spec.ts` (6 runs). Without JavaScript, the `<noscript>` text is read from the element: Playwright's text matching skips it |
| TC-109 | FR-005, FR-018 | Pass | `e2e/restaurant-detail.spec.ts` (6 runs) |
| TC-110 | FR-010, FR-011, FR-001 | Pass | `e2e/booking.spec.ts` |
| TC-111 | FR-011, NFR-002 | Pass | `e2e/booking.spec.ts` |
| TC-112 | FR-011 | Pass | `e2e/booking.spec.ts` |
| TC-113 | FR-012, FR-013 | Pass | `e2e/reservations.spec.ts` |
| TC-114 | FR-002 | Pass | `e2e/profile.spec.ts` |
| TC-115 | NFR-009 | Pass | `e2e/localization.spec.ts` (8 runs). The font check uses loaded `FontFace` entries and the computed `font-family` |
| TC-116 | NFR-006 | Pass | `e2e/accessibility.spec.ts`: axe WCAG 2.0, 2.1 and 2.2 A/AA rules, no violations; also no sideways scrolling at 320 px |
| TC-117 | NFR-006 | Pass | `e2e/keyboard.spec.ts` |
| TC-118 | NFR-006 | Pass | `e2e/accessibility.spec.ts` |
| TC-119 | FR-001, FR-025 | Pass | `e2e/auth.spec.ts`; TC-033, TC-034, TC-035 also pass on `/en` paths |
| TC-120 | NFR-006 | **Not run** | Manual VoiceOver review, done by a person (CHORE-014) |
| TC-121 | NFR-009, FR-010 | Pass | `e2e/booking.spec.ts` (4 runs) |
| TC-122 | FR-004, FR-005 | Pass | `src/app/[locale]/error.test.tsx`, `e2e/discovery.spec.ts` |

Run counts include both Chromium projects. All e2e tests use the real API and PostgreSQL with data they create.

## 3. Traceability Check

```text
[guard:trace_check] OK
```

## 4. Issues Found

Found and fixed during this verification (all covered by the runs above):

| Issue | How it was found |
|---|---|
| Khmer dates rendered in English in Chrome, which has no Khmer `Intl` data. TC-115 passed at the time because it only checked server-rendered text | Screenshot; TC-115 now checks browser-rendered dates |
| Changing language kept the other-language layout mounted: two `<main>`, duplicate ids, inputs with two labels | TC-115 strict-mode failure |
| Registering from a direct `/km` link moved the visitor to English | Screenshot script; new TC-115 case |
| Language links moved when the header's account links appeared, so a click could hit "English" | Intermittent TC-115 failure; new TC-115 case |
| Date fields showed no keyboard focus outline | TC-117 |
| Without JavaScript the booking panel also showed "Loading…" forever | TC-108 snapshot |
| Review page offered "You can cancel until" a time already past | Screenshot; new TC-105 case |
| `safeNext` accepted a path with a control character (`/\t/evil.example`), present since Phase 2 | Code review; TC-102 |

Open:
- **BUG-003** (`TODO.md`): a reload during the session refresh may sign the user out. Seen once; cause inferred, not reproduced on its own.
- The Khmer text is a draft by Claude. A native speaker reviews it before launch (CHORE-013).
- Not covered: Firefox and Safari (only Chromium ran), real devices, and screen readers (TC-120).
- Known limit: not-found pages need JavaScript, and an unknown restaurant returns HTTP 200 (SPEC-004 §10).

## 5. Verdict

- [x] **NFR-009 verified:** all linked TCs pass. Set to `Verified` in traceability; the FRD status is the owner's to change.
- [ ] **NFR-006 not yet verified:** TC-116, TC-117 and TC-118 pass, TC-120 has not been run. It stays `Approved`.
- [x] Customer interface of the already-verified FRs: all linked TCs pass.
