# Hooks & Guards

This folder exists twice, as **identical copies**: `.claude/hooks/` (Claude Code) and `.codex/hooks/` (Codex). Each tool's folder is self-contained, so you can delete the other tool's folder. If you keep both, change one and copy the file to the other. `test_guards.py` fails if the copies differ.

Guards are small Python 3.8+ scripts that use only the standard library. They enforce the rules in `AGENTS.md`.

| Runner | Wiring | Runs scripts from |
|--------|--------|-------------------|
| Claude Code | `.claude/settings.json` → `SessionStart`, `PreToolUse` | `.claude/hooks/` |
| Codex CLI | `.codex/hooks.json` → `SessionStart`, `PreToolUse` (trust once with `/hooks`) | `.codex/hooks/` |
| Git (everyone who commits) | `.githooks/` (run `git config core.hooksPath .githooks` once per clone) | `.claude/hooks/`, or `.codex/hooks/` if `.claude/` was removed |
| CLI / CI / `verify` skill | `python .claude/hooks/<name>.py ...` | either |

`run.sh` picks `python3` or `python`, whichever is a real Python 3.8+. If none is found, the hooks are skipped and a warning is printed.

## Scripts

| Script | Runs on | Checks |
|--------|---------|--------|
| `session_context.py` | Claude + Codex `SessionStart` | (not a check) prints the TODO.md task board into the new session's context |
| `dangerous_cmd.py` | Claude + Codex `Bash` | `rm -rf /`, force push, `reset --hard`, `--no-verify`, `curl \| sh`, `DROP TABLE`, `> NUL`... |
| `protected_paths.py` | Claude `Edit/Write`, Codex `apply_patch`, git pre-commit | secrets, lockfiles, migrations, `docs/requirements/`, the hook folders themselves |
| `requirement_gate.py` | Claude `Edit/Write`, Codex `apply_patch`, git commit-msg | commit cites a known ID, and code edits need a claimed (`in-progress`) TODO row |
| `trace_check.py` | git pre-push, `verify` skill | traceability matrix is complete and every referenced ID exists |
| `_guard.py` | (shared helpers) | reads config and hook input, and reports results; `hook_paths()` reads file paths from Claude `file_path` or Codex patch text |
| `_TEMPLATE.py` | (template) | starting point for a new guard |

## Modes (`config.json`)

Each guard has a `"mode"`. All the patterns, globs and paths are in the same file.

| Mode | Claude Code | Codex | Git / CLI |
|------|-------------|-------|-----------|
| `block` | tool call refused (exit 2) | tool call refused (exit 2) | hook fails (exit 1) |
| `warn` | user is asked to confirm | message only, continues (Codex doesn't support "ask" yet) | message printed, continues |
| `off` | skipped | skipped | skipped |

Start with `warn` and move to `block` once the team trusts a guard. The hook folders are themselves protected, so agents can't quietly loosen them.

## Add a guard

1. Copy `_TEMPLATE.py` to `<name>.py` and implement `check()`.
2. Add `"<name>": {"mode": "warn", ...}` to `config.json`.
3. Wire it:
   - **Claude Code:** add a hook in `.claude/settings.json`:
     `{"type": "command", "command": "sh \"$CLAUDE_PROJECT_DIR/.claude/hooks/run.sh\" <name>.py"}`.
     The matcher is a tool-name regex, such as `Bash` or `Edit|Write`.
   - **Codex:** add the same handler to `.codex/hooks.json`, using `"$(git rev-parse --show-toplevel)/.codex/hooks/run.sh"` and a `commandWindows` variant. File edits use the matcher `^(apply_patch|Edit|Write)$`. Afterwards, re-trust the hook in `/hooks`, because changed hooks are skipped until they're trusted again.
   - **Git:** add `sh "$HOOKS/run.sh" <name>.py <args>` to the matching file in `.githooks/`.
4. Add tests to `test_guards.py` and run `python -m unittest discover -s .claude/hooks -p "test_*.py"`.
5. Copy the changed files into the other tool's hooks folder.

## Other hook events

Only `SessionStart` and `PreToolUse` are wired here. Both tools also support other events with the same names, including:
- `PostToolUse`, for example to run a formatter after an edit
- `UserPromptSubmit`
- `Stop`
- `SubagentStart` and `SubagentStop`
- `PreCompact`

Be careful with `Stop`: exiting 2 there makes the agent keep working, so a failing check can loop.

See the Claude Code and Codex hooks docs for each event's input JSON.
