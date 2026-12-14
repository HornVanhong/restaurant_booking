# Lessons Learned - Restaurant Booking Platform

> Add verified engineering lessons here. Do not add assumptions as lessons.


## 2026-12-14 - Guards
- `dangerous_cmd` blocks any redirect to `/dev/null` (pattern `>\s*(nul|/dev/null)`). Drop the redirect or write to a file in a temp directory instead.
- Git hooks in `.githooks/` must be executable (`chmod +x`), or git skips them with only a hint. Run `git config core.hooksPath .githooks` after each clone.
- `requirement_gate.code_globs` matches repo-relative paths with `fnmatch`; application code lives under `apps/`, so `apps/*` must stay in the list.
