# Verify Report: CHORE-058 Owner workspace sidebar layout (2026-12-17)

> **Requirements covered:** FR-023, NFR-006, NFR-009 (layout parity with AdminShell; no behaviour change)
> **Commit / branch:** `main`, CHORE-058 commit on top of `4aaf117`
> **Verified by:** Antigravity, CHORE-058

## Summary

Converted the Owner restaurant workspace (`/[locale]/owner/restaurants/[id]/*`) to the same floating cream sidebar workspace layout used by the Administration module (`AdminShell.tsx`):
- On `lg` and wider viewports, all 10 sections (`Overview` through `Telegram alerts`) render vertically inside a sticky cream sidebar (`17rem`) with peach active pills and a left terracotta indicator bar—no clipped horizontal tabs—alongside the owner profile card and Sign out action.
- Below `lg`, the navigation collapses into a horizontally scrollable pill strip with soft cream edge fades and 44px touch targets.
- Amber `"Setup incomplete"` dots (`Opening hours`, `Tables`) remain wired to `setup` readiness data with screen-reader text.
- `[data-owner-workspace]` extends the `[data-admin]` canvas wash, warm sticky header, and hidden marketing footer in `globals.css`.
- `restaurant.name` remains once inside `<main>` (`TC-144` exact match preserved).

## Checks run (on final files)

| Check | Command | Result |
|---|---|---|
| Web lint & typecheck | `cd apps/web && npm run lint && npm run typecheck` | Pass — 0 findings |
| Web unit tests | `cd apps/web && npm test` | Pass — 45 files, 283 tests passed |
| Production build & local demo | `docker compose -p restaurant-booking-demo -f compose.yaml -f compose.e2e.yaml up -d --build --no-deps web` | Pass — `next build` succeeded, `restaurant-booking-demo-web-1` `healthy` |
| Hook guard tests | `python3 -m unittest discover -s .claude/hooks -p "test_*.py"` and `.codex/hooks` | Pass — 22 + 22 tests OK |
| Traceability check | `python3 .claude/hooks/trace_check.py` | Pass (`[guard:trace_check] OK`) |

Not run: Playwright e2e suite (to avoid seeding test rows into the active local demo database).
