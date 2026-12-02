"""Hide or show local changes to ALL tracked .yml/.yaml files via git skip-worktree.

The pipeline rewrites Bruno request files on every run (prompts, chat names,
upload paths), which floods `git status`. This toggles git's skip-worktree flag
on every tracked YAML file at once - all or nothing.

Usage:
    python toggle_yml_tracking.py hide     # git stops showing changes to the yml files
    python toggle_yml_tracking.py show     # changes are visible again (to commit them)
    python toggle_yml_tracking.py status   # how many yml files are hidden right now

Notes:
    - The flag is local to this clone. Run it on every machine (PC, server) separately.
    - While hidden, `git pull` fails if an incoming commit touches one of these files.
      Then: run `show`, commit or stash your yml changes, pull, and `hide` again.
"""

import subprocess
import sys
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parent
YML_PATTERNS = ["*.yml", "*.yaml"]
CHUNK_SIZE = 100  # keep command lines short (Windows has a length limit)


def git(*args: str) -> str:
    result = subprocess.run(
        ["git", *args],
        cwd=REPO_ROOT,
        capture_output=True,
        text=True,
        encoding="utf-8",
    )
    if result.returncode != 0:
        sys.exit(f"git {' '.join(args[:2])} failed:\n{result.stderr.strip()}")
    return result.stdout


def tracked_yml_files() -> list[tuple[bool, str]]:
    """Return (is_hidden, path) for every tracked yml file.

    `git ls-files -v` prefixes skip-worktree files with 'S' (or 's').
    `-z` keeps paths with spaces/umlauts intact.
    """
    out = git("ls-files", "-v", "-z", "--", *YML_PATTERNS)
    files = []
    for entry in out.split("\0"):
        if not entry:
            continue
        tag, path = entry[0], entry[2:]
        files.append((tag in ("S", "s"), path))
    return files


def set_skip_worktree(paths: list[str], hide: bool) -> None:
    flag = "--skip-worktree" if hide else "--no-skip-worktree"
    for i in range(0, len(paths), CHUNK_SIZE):
        git("update-index", flag, "--", *paths[i : i + CHUNK_SIZE])


def main() -> None:
    command = sys.argv[1].lower() if len(sys.argv) > 1 else ""
    if command not in ("hide", "show", "status"):
        sys.exit(__doc__)

    files = tracked_yml_files()
    if not files:
        sys.exit("No tracked .yml/.yaml files found.")

    hidden = sum(is_hidden for is_hidden, _ in files)

    if command == "status":
        if hidden == 0:
            state = "VISIBLE (git shows changes)"
        elif hidden == len(files):
            state = "HIDDEN (git ignores local changes)"
        else:
            state = "MIXED - run 'hide' or 'show' to make them consistent"
        print(f"{hidden}/{len(files)} yml files hidden -> {state}")
        return

    set_skip_worktree([path for _, path in files], hide=(command == "hide"))

    if command == "hide":
        print(f"Hidden: git now ignores local changes to all {len(files)} yml files.")
        print("Run 'python toggle_yml_tracking.py show' before committing yml changes.")
    else:
        print(f"Visible: git shows changes to all {len(files)} yml files again.")
        changed = git("status", "--short", "--", *YML_PATTERNS).rstrip()
        print(changed if changed else "(no yml files are currently modified)")


if __name__ == "__main__":
    main()
