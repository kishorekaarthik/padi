"""Look for leaked keys and passwords in the repo and its whole Git history.

It knows what common keys look like, Sarvam's included. On a computer with a .env file, it also
looks for the exact secrets in there. A key is never printed, only where it was found.

    python scripts/check_api_keys.py

Exit codes: 0 = clean, 1 = something found, 2 = the check could not run.
"""

import re
import subprocess
import sys
from pathlib import Path

LOOKS_LIKE_A_KEY = {
    "Sarvam key": rb"\bsk_[A-Za-z0-9]{6,12}_[A-Za-z0-9]{20,}",
    "value for SARVAM_API_KEY": rb"SARVAM_API_KEY[\"']?\s*[:=]\s*[\"']?[A-Za-z0-9_-]{16,}",
    "key starting with sk-": rb"\bsk-[A-Za-z0-9_-]{20,}",
    "GitHub token": rb"\b(?:gh[pousr]_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{30,})",
    "AWS key": rb"\b(?:AKIA|ASIA)[A-Z0-9]{16}\b",
    "Google key": rb"\bAIza[A-Za-z0-9_-]{35}",
    "Redis address with a password": rb"rediss?://[^\s:@/\"']*:[^\s@/\"']{8,}@",
    "private key": rb"-----BEGIN [A-Z ]*PRIVATE KEY-----",
}
SECRETS_IN_ENV = ("SARVAM_API_KEY", "REDIS_URL")


def git(*args: str, send: bytes | None = None) -> bytes:
    return subprocess.run(["git", *args], input=send, check=True, capture_output=True).stdout


def kinds_of_key(data: bytes, own: list[bytes]) -> list[str]:
    """What kinds of key are in here. own holds the secrets from .env."""
    data = data.replace(b"\0", b"")  # makes UTF-16 readable
    found = [name for name, pattern in LOOKS_LIKE_A_KEY.items() if re.search(pattern, data)]
    return [*found, "secret from .env"] if any(secret in data for secret in own) else found


def own_secrets(env: Path) -> list[bytes]:
    """The secrets in .env, if there is one. GitHub has none."""
    if not env.is_file():
        return []
    pairs = (line.partition("=") for line in env.read_text(encoding="utf-8-sig").splitlines())
    values = [value.strip().strip("\"'") for name, _, value in pairs if name.strip() in SECRETS_IN_ENV]
    return [value.encode() for value in values if len(value) >= 8]


def everything_in_history() -> list[tuple[str, bytes]]:
    """Every commit, folder listing and file version on any branch or tag."""
    names: dict[bytes, bytes] = {}
    for row in git("rev-list", "--objects", "--all", "HEAD").splitlines():
        object_id, _, path = row.partition(b" ")
        names[object_id] = path
    # One Git process for all of them. Each answer is "id kind size", a new line, then the data.
    data = git("cat-file", "--batch", send=b"\n".join(names) + b"\n")
    found, at = [], 0
    while at < len(data):
        end = data.index(b"\n", at)
        object_id, kind, size = data[at:end].split()
        start, at = end + 1, end + 2 + int(size)
        place = f"history {kind.decode()} {object_id.decode()[:10]} {ascii(names[object_id].decode('utf-8', 'replace'))}"
        found.append((place, data[start : at - 1]))
    return found


def main() -> int:
    try:
        root = Path(git("rev-parse", "--show-toplevel").decode().strip())
        own = own_secrets(root / ".env")
        files = git("-C", str(root), "ls-files", "-z", "--cached", "--others", "--exclude-standard").split(b"\0")
        paths = [path.decode("utf-8", "surrogateescape") for path in files if path]
        places = [(f"file {ascii(path)}", (root / path).read_bytes()) for path in paths if (root / path).is_file()]
        # A staged version can differ from the file on disk.
        places.append(("staged changes", git("-C", str(root), "diff", "--cached", "--text")))
        places += everything_in_history()
        problems = [f"{place}: {kind}" for place, data in places for kind in kinds_of_key(data, own)]
        problems += [f"{ascii(path)} must stay private" for path in paths if Path(path).name == ".env"]
    except Exception as error:  # without a traceback, which could show a key
        print(f"BLOCKED: the key check could not run ({type(error).__name__}).")
        return 2
    if problems:
        print("BLOCKED: this looks like a key. It is not shown here.", *problems, sep="\n  - ")
        return 1
    print(f"OK: no keys found in {len(places)} places.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
