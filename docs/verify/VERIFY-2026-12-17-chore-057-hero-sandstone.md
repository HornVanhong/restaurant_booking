# Verify Report: CHORE-057 warm sandstone canvas and hero banners (2026-12-17)

> **Requirements covered:** NFR-006, NFR-009 (visual atmosphere, contrast, and layout balance across Owner, Restaurants, and Account; no behaviour change)
> **Commit / branch:** `main`, CHORE-057 commit on top of `58f9e53`
> **Verified by:** Antigravity, CHORE-057

## Summary

Deepened the site-wide canvas from pale `#faf8f3` to warm sandstone `#f3ece2` with visible coral/peach ambient glows and a subtle `24px` terracotta dot texture so crisp white cards stand out clearly; harmonized `SiteHeader` (`bg-[#faf6f0]/95`); added matching charcoal-terracotta editorial hero banners to **My restaurants** (`RestaurantList.tsx`), **Restaurants** (`restaurants/page.tsx`), and **Account** (`AccountViews.tsx`); and added a 3-step onboarding companion card beside a single-restaurant card on `/owner`.

## Scope & changes

- `apps/web/src/app/globals.css`: `--color-paper: #f3ece2`, richer warm ambient radial mesh and `24px` terracotta dot texture (`0.085`) on `body`; `[data-admin]` and `[data-ivory]` kept intact.
- `apps/web/src/components/SiteHeader.tsx`: warm cream header (`bg-[#faf6f0]/95`).
- `apps/web/src/components/owner/RestaurantList.tsx`: charcoal-terracotta hero banner + `<aside>` 3-step onboarding companion card when `items.length === 1` (preserving 1 `listitem` in the single-restaurant test).
- `apps/web/src/app/[locale]/restaurants/page.tsx`: charcoal-terracotta hero banner with white `font-editorial` heading above `SearchForm`.
- `apps/web/src/components/account/AccountViews.tsx`: charcoal-terracotta hero banner matching Owner and Restaurants.
- `apps/web/src/lib/i18n/messages/en.ts`, `km.ts`: added `owner.guideTitle`, `guideStep1`, `guideStep2`, `guideStep3` (Khmer joins `CHORE-013`).

## Checks run (on final files)

| Check | Command | Result |
|---|---|---|
| Web lint & typecheck | `cd apps/web && npm run lint && npm run typecheck` | Pass — 0 findings |
| Web unit tests | `cd apps/web && npm test` | Pass — 45 files, 283 tests passed (including `RestaurantList.test.tsx` and `messages.test.ts`) |
| Production build & local demo | `docker compose -p restaurant-booking-demo -f compose.yaml -f compose.e2e.yaml up -d --build --no-deps web` | Pass — `next build` succeeded, `restaurant-booking-demo-web-1` `healthy` |
| Hook guard tests | `python3 -m unittest discover -s .claude/hooks -p "test_*.py"` and `.codex/hooks` | Pass — 22 + 22 tests OK |
| Traceability check | `python3 .claude/hooks/trace_check.py` | Pass (`[guard:trace_check] OK`) |

Not run: Playwright e2e suite (to avoid seeding test rows into the active local demo database).
