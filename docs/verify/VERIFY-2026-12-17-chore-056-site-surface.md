# Verify Report: CHORE-056 site-wide warm background and surface polish (2026-12-17)

> **Requirements covered:** NFR-006, NFR-009 (visual surface polish across Customer, Auth, and Owner pages; no behaviour change)
> **Commit / branch:** `main`, CHORE-056 commit on top of `11e57da`
> **Verified by:** Antigravity, CHORE-056

## Summary

Applied the warm Restroq-inspired hospitality canvas (`#faf8f3`), soft peach/coral radial ambient glow, subtle 24px terracotta dot texture, warm cream sticky header, editorial `PageTitle` serif heading, and ivory-tinted card/empty/control surfaces consistently across Customer, Auth, and Owner pages (matching Admin's visual language while leaving Admin's `[data-admin]` and About's `[data-ivory]` overrides intact and keeping Home's hero wave seamless).

## Scope & changes

- `apps/web/src/app/globals.css`: aligned `--color-paper` with `#faf8f3` (keeping Home hero wave seamless) and upgraded `body` from flat `#fafaf9` to warm `#faf8f3` canvas with radial peach/coral ambient glows and subtle 24px dot texture.
- `apps/web/src/components/SiteHeader.tsx`: switched header bar from cold white to warm `bg-canvas/95 border-line`.
- `apps/web/src/components/ui/styles.ts`: upgraded `cardClass`, `emptyClass`, `controlClass`, `primaryButtonClass` (`bg-brand-deep` `#a94424`, 5.9:1 on white), `secondaryButtonClass`, `textLinkClass`, and `subNavClass` / `subNavLinkClass` to warm line/peach/coral tokens.
- `apps/web/src/components/owner/ui.tsx`: updated `PageTitle` to `font-editorial text-ink` (Latin Playfair Display, Khmer Noto Sans Khmer fallback) and `smallButtonClass` to match warm tokens.

## Checks run (on final files)

| Check | Command | Result |
|---|---|---|
| Web lint & typecheck | `cd apps/web && npm run lint && npm run typecheck` | Pass — 0 findings |
| Web unit tests | `cd apps/web && npm test` | Pass — 45 files, 283 tests passed |
| Production build & local demo container | `docker compose -p restaurant-booking-demo -f compose.yaml -f compose.e2e.yaml up -d --build --no-deps web` | Pass — `next build` succeeded, `restaurant-booking-demo-web-1` `healthy` |
| Hook guard tests | `python3 -m unittest discover -s .claude/hooks -p "test_*.py"` and `.codex/hooks` | Pass — 22 + 22 tests OK |
| Traceability check | `python3 .claude/hooks/trace_check.py` | Pass (`[guard:trace_check] OK`) |

Not run: Playwright e2e suite (to avoid writing test data to the active local demo database or launching a separate stack; contrast & surface tokens keep `>= 4.5:1` WCAG AA ratios). One earlier concurrent Vitest run saw the pre-existing `ProfileEditor.test.tsx` focus timing flake (`TC-134`); re-running `npm test` standalone passed 45/45 files (283/283 tests).
