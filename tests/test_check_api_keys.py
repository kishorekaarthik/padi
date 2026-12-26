"""The check for leaked keys. The keys here are made up, and put together while the test runs."""

import subprocess
import sys
from pathlib import Path

import pytest

from scripts.check_api_keys import kinds_of_key, own_secrets

SCRIPT = Path(__file__).resolve().parents[1] / "scripts" / "check_api_keys.py"
FAKE = "sk" + "_abcd1234_" + "A1b2C3d4E5f6G7h8I9j0K1l2"


@pytest.mark.parametrize(
    "text",
    [
        FAKE, f'key = "{FAKE}"', "SARVAM_API_KEY" + "=" + "x" * 32, "gh" + "p_" + "a" * 36, "AK" + "IA" + "A" * 16,
        "sk" + "-" + "a" * 40, "redis" + "://default:" + "p" * 20 + "@host:6379", "-----BEGIN " + "RSA PRIVATE KEY-----",
    ],
)
def test_keys_are_found(text: str) -> None:
    assert kinds_of_key(text.encode(), [])
    assert kinds_of_key(text.encode("utf-16"), [])


@pytest.mark.parametrize(
    "text",
    ["SARVAM_API_KEY=", "SARVAM_API_KEY: ''", "REDIS_URL=", "redis://localhost:6379", "sk_short_key", "task-" + "a" * 40, "சேலம்"],
)
def test_ordinary_text_is_fine(text: str) -> None:
    assert not kinds_of_key(text.encode(), [])


def test_the_exact_secret_in_env_is_found_in_any_form(tmp_path: Path) -> None:
    env = tmp_path / ".env"
    env.write_text("SARVAM_API_KEY='another-form'\nTTS_MODEL=bulbul:v4-flash\n", encoding="utf-8")
    own = own_secrets(env)
    assert own == [b"another-form"]
    assert kinds_of_key(b"see another-form here", own) == ["secret from .env"]
    assert own_secrets(tmp_path / "missing") == []


def test_a_key_that_was_deleted_later_is_still_found_and_never_printed(tmp_path: Path) -> None:
    def git(*args: str) -> None:
        subprocess.run(["git", "-c", "user.name=t", "-c", "user.email=t@example.com", *args], cwd=tmp_path, check=True, capture_output=True)

    def check() -> subprocess.CompletedProcess[str]:
        return subprocess.run([sys.executable, str(SCRIPT)], cwd=tmp_path, capture_output=True, text=True, check=False)

    file = tmp_path / "notes.txt"
    git("init")
    file.write_text("nothing here")
    git("add", "notes.txt")
    git("commit", "-m", "one")
    assert check().returncode == 0
    file.write_text(FAKE)
    git("commit", "-am", "two")
    file.write_text("gone again")
    git("commit", "-am", "three")
    result = check()
    assert (result.returncode, "history blob" in result.stdout) == (1, True)
    assert FAKE not in result.stdout + result.stderr
