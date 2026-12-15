# Verify Report: full web redesign, CHORE-023 and CHORE-024 (2026-12-15)

> **Requirements covered:** none new; NFR-006, NFR-009 and NFR-011 checked for regressions
> **Commit / branch:** the CHORE-024 commit on `main`, on top of `40574e6`
> **Verified by:** Claude (Opus 5.5)

Changed: `apps/web` only. No API, schema, route removal, dependency or business rule changed. One route was added (`/[locale]/about`).
CHORE-023 was Antigravity's uncommitted auth-page work. Claude took it over when Antigravity stopped and finished it here.

## 1. Commands Run

| Command | Result |
|---|---|
| `npm run lint`, `npm run typecheck` (in `apps/web`) | clean |
| `npm test` | 147 passed (35 files) |
| `npm run build` | passed |
| `npm run test:e2e`, empty database (throwaway Compose project), desktop and mobile Chromium, first run | 126 passed, 2 failed: TC-138 on both projects (see §4) |
| `npm run test:e2e`, same database, after the fix | 128 passed (3.8 m) |
| `python3 .claude/hooks/trace_check.py` | `[guard:trace_check] OK` |
| `python3 -m unittest discover -s .claude/hooks -p "test_*.py"` | 22 tests, OK |

## 2. Screenshots

A production build on port 3100 against the demo database (made-up data). Pages: home `en` and `km`, search, restaurant, About, sign-in, register; signed in: account and reservations. Widths 1440, 1280, 768, 390 and 360 px: 45 screenshots. The script measured horizontal overflow on every one: none. I looked at home (1440, 390, `km` 1440), restaurant (1440), sign-in (1440), account (1280), the open phone menu (390) and the open account menu (1280).

## 3. What changed

- Design system: Plus Jakarta Sans (self-hosted by `next/font`), page background `#FAFAF9`, stone borders. Brand orange `#F97316` is used only for accents (logo, card bars, avatars). Buttons and links use `orange-700` (`#C2410C`), because white on `#F97316` is about 2.8:1 and fails NFR-006.
- Header: sticky; Home, Restaurants, My reservations (customers), About; account menu with name, email, role link and Sign out; a menu holds the page links below 1024 px. Both menus are native `<details>`, so they work without JavaScript; they close on Escape, outside click and page change. New footer.
- Home: full-width photo hero with the owner's headline, search (name, province, party size: the filters the API supports), cuisine carousel with photos, cards, four benefits, owner panel.
- Cards: 4:3 cover, price badge, place, cuisine chips. Only fields the API returns; no ratings, opening state, favourites or offers, which the platform does not have.
- Restaurant page: contact icons, opening-hours icon; the sticky booking panel now sits below the sticky header.
- Booking: a three-step indicator (choose a time, review, confirmed) with `aria-current="step"`.
- Auth: photo panel on wide screens, password show/hide toggle (`aria-pressed`), Antigravity's layout for the account-type cards and two-column register fields.
- About page (new).
- Photos: 14 Unsplash images in `public/images/`, 1.2 MB in all, credited in `public/images/CREDITS.md`. They are decoration with empty alt text or CSS backgrounds, and are never shown as a restaurant's photo.

## 4. Failures and fixes

- TC-138 (`owner-photos.spec.ts`) read every `img` in `main` and found one extra with empty alt. It was the sign-in page's photo: Next keeps the previous page mounted but hidden. The photo is now a CSS background (`AuthCard.tsx`). The second full run passed.
- Test changes: the smoke test expects the new headline; `getByLabel("Password")` is now exact, because the toggle is named "Show password"; two tests follow header links through `followHeaderLink` and one signs out through `signOut` (`e2e/support/ui.ts`), because the links sit in menus at some widths.

## 5. Not checked

- Owner and admin pages were not redesigned beyond the shared colours and type. They were not screenshotted in this pass.
- The Khmer strings added here need the native-speaker review (CHORE-013).
- No reference screenshot was received with the brief.
- BUG-005 was not re-measured.
- Manual screen-reader test (CHORE-014) not done.
