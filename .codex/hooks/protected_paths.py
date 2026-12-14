"""Warn or block edits to protected files (secrets, lockfiles, migrations, approved requirements, the guards themselves).

Claude Code hook (PreToolUse, matcher Edit|Write|MultiEdit|NotebookEdit) or Codex hook (matcher apply_patch): stdin JSON.
Git pre-commit / CLI: python <hooks>/protected_paths.py <file> [<file> ...]
"""
import sys

from _guard import finish, hook_paths, load_config, matches, read_hook_input, rel_path


def check(paths, cfg):
    return [f"protected path: {p}" for p in map(rel_path, paths)
            if matches(p, cfg.get("globs", [])) and not matches(p, cfg.get("allow", []))]


def main(argv):
    cfg = load_config("protected_paths")
    hook = None if argv else read_hook_input()
    paths = argv or hook_paths(hook)
    finish("protected_paths", cfg["mode"], check(paths, cfg), hook)


if __name__ == "__main__":
    main(sys.argv[1:])
