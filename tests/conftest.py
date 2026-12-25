"""No test may depend on this computer's .env, or on the credits another test counted."""

import pytest

from backend import credits

SETTINGS = (
    "CREDITS_PER_DAY", "CREDITS_PER_VISITOR_HOUR", "MAX_PHOTO_KB", "MAX_AUDIO_SECONDS",
    "REDIS_URL", "PADI_LIVE", "RENDER",
)


@pytest.fixture(autouse=True)
def fresh_start(monkeypatch: pytest.MonkeyPatch) -> None:
    for name in SETTINGS:
        monkeypatch.setenv(name, "")  # set but empty, so .env can't fill it in
    credits.forget_everything()
