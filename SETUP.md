# Setup Guide

> Bootstrap a new project from this template. Delete this file when you are done.

## 1. Copy

Use **"Use this template"** on GitHub, or:

```bash
git clone <this-repo> my-project && cd my-project
rm -rf .git && git init
```

## 2. Enable guards (each clone)

```bash
git config core.hooksPath .githooks                     # git hooks: all agents + humans
python -m unittest discover -s .claude/hooks -p "test_*.py"    # self-test (Python 3.8+; Codex-only: -s .codex/hooks)
```

Claude Code hooks (`.claude/settings.json`) work with no extra setup. **Codex** hooks (`.codex/hooks.json`) need two one-time steps: trust the project, then review and trust the hooks with `/hooks`. Review the guard modes in `.claude/hooks/config.json`. The default modes are:
- `dangerous_cmd`: `block`
- `protected_paths`: `warn`
- `requirement_gate`: `warn`
- `trace_check`: `block`

## 3. Fill in the placeholders

| File | Fill in |
|------|---------|
| `README.md` | Replace this skeleton's README with the template in `docs/WRITING_STANDARD.md` §3 |
| `AGENTS.md` | Project overview, architecture, development commands, project rules |
| `docs/tests/TEST-PLAN.md` §1 | Test tools and commands |
| `.claude/hooks/config.json` (+ same edit in `.codex/hooks/config.json`) | `code_globs` (your source dirs), extra `protected_paths` |
| `docs/agents/ROLES.md` | Rename or add roles if your team differs |
| `TODO.md`, `DONE.md`, `LESSONS_LEARNED.md` | Project name |

`CLAUDE.md` imports `AGENTS.md`, so you only fill in the rules once.

## 4. Write the first requirements

Run the `write-requirements` skill (Claude Code: `/write-requirements`), or fill in `docs/requirements/BRD.md` → `PRD.md` → `FRD.md` by hand. Then:
1. Approve them.
2. Run `spec-to-tests`.
3. Build.
4. Run `verify`.

The flow is described in `docs/WORKFLOW.md`.

The template ships with placeholder `BR-001`, `PRD-001`, `FR-001` and `NFR-001`. Replace them with your own, and keep `docs/traceability.md` in sync.

## 5. Trim for your tools

| You use | Keep | Can remove |
|---------|------|------------|
| Claude Code only | `CLAUDE.md`, `.claude/` | `.codex/` |
| Codex CLI only | `AGENTS.md`, `.codex/` (incl. `hooks.json`), `.claude/skills/` (read as docs) | `CLAUDE.md`, `.claude/settings.json`, `.claude/hooks/` |
| Cursor / Aider / other | `AGENTS.md`, `.claude/skills/` (read as docs) | `CLAUDE.md`, `.claude/settings.json`, `.codex/` (keep `.claude/hooks/` for the git hooks) |
| Multiple | Everything | Nothing |

Always keep `AGENTS.md`, `docs/`, `.githooks/`, and at least one of `.claude/hooks/` or `.codex/hooks/` (the git hooks need one).

## 6. Delete this file
