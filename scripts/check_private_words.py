"""Block a push if a private word appears in the repo or its Git history.

Words come from private_words.txt (ignored by Git), one per line. Each line is
plain text, and upper and lower case are treated the same. The words are never
printed: a match is reported only by where it was found.

Exit codes: 0 = clean, 1 = match found, 2 = the check could not run.
"""

import subprocess
import sys
from pathlib import Path

WORDS_FILE = "private_words.txt"
MUST_NOT_BE_TRACKED = {".env", "claude.md", "claude.local.md", WORDS_FILE}


def git(*args: str) -> bytes:
    return subprocess.run(["git", *args], check=True, capture_output=True).stdout


def names(output: bytes) -> list[str]:
    """Split Git's NUL-separated list of paths."""
    return [n.decode("utf-8", "surrogateescape") for n in output.split(b"\0") if n]


def normalise(data: bytes) -> str:
    """Make text comparable. Dropping NUL bytes also makes UTF-16 readable."""
    return data.replace(b"\0", b"").decode("utf-8", "ignore").casefold()


def load_words(root: Path) -> list[str]:
    text = (root / WORDS_FILE).read_text(encoding="utf-8-sig")
    return [line.strip().casefold() for line in text.splitlines() if line.strip()]


def find_problems(root: Path, words: list[str]) -> list[str]:
    problems: list[str] = []

    def check(data: bytes, place: str) -> None:
        for number, line in enumerate(normalise(data).split("\n"), start=1):
            if any(word in line for word in words):
                problems.append(f"{place}, line {number}")

    def label(path: str) -> str:
        """Hide a path that itself contains a private word."""
        hidden = any(word in path.casefold() for word in words)
        return "<name hidden>" if hidden else ascii(path)

    # Files on disk: tracked, plus untracked ones that Git does not ignore.
    tracked = names(git("ls-files", "-z"))
    untracked = names(git("ls-files", "-z", "--others", "--exclude-standard"))
    for path in dict.fromkeys(tracked + untracked):
        check(path.encode("utf-8", "surrogateescape"), f"file name of {label(path)}")
        if (root / path).is_file():
            check((root / path).read_bytes(), f"file {label(path)}")

    # Staged versions, which can differ from what is on disk.
    for entry in names(git("ls-files", "-z", "--stage")):
        info, path = entry.split("\t", 1)
        mode, object_id, _ = info.split()
        if Path(path).name.casefold() in MUST_NOT_BE_TRACKED:
            problems.append(f"{label(path)} is tracked but must stay private")
        if mode != "160000":  # skip submodule links, which hold no text
            check(git("cat-file", "blob", object_id), f"staged {label(path)}")

    # History: every commit, tag, folder listing and file version on any ref.
    # Commit objects include the message and author. Listings include names.
    check(git("for-each-ref", "--format=%(refname)"), "branch or tag name")
    has_commits = subprocess.run(
        ["git", "rev-parse", "--verify", "--quiet", "HEAD"], capture_output=True
    ).returncode == 0
    revisions = ["--all", "HEAD"] if has_commits else ["--all"]
    for row in git("rev-list", "--objects", *revisions).splitlines():
        object_id, _, raw_path = row.partition(b" ")
        path = raw_path.decode("utf-8", "surrogateescape")
        kind = git("cat-file", "-t", object_id.decode()).decode().strip()
        place = f"history {kind} {object_id.decode()[:10]} {label(path) if path else ''}"
        check(git("cat-file", kind, object_id.decode()), place.strip())
        if kind == "blob" and Path(path).name.casefold() in MUST_NOT_BE_TRACKED:
            problems.append(f"{label(path)} is in history but must stay private")
    return problems


def main() -> int:
    # Any failure must block the push, without a traceback that could show words.
    try:
        root = Path(git("rev-parse", "--show-toplevel").decode().strip())
        words = load_words(root)
        if not words:
            print(f"BLOCKED: {WORDS_FILE} has no words in it.")
            return 2
        problems = find_problems(root, words)
    except Exception as error:
        print(f"BLOCKED: the private word check could not run ({type(error).__name__}).")
        return 2

    if problems:
        print("BLOCKED: private content found. The words are not shown.")
        for problem in problems:
            print(f"  - {problem}")
        return 1
    print(f"OK: no private words found ({len(words)} checked).")
    return 0


if __name__ == "__main__":
    sys.exit(main())
