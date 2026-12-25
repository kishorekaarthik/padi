"""The log line for a sound that froze on the phone."""

import logging

import pytest
from fastapi.testclient import TestClient

from backend.main import app

client = TestClient(app)


def test_logs_which_sound_froze(caplog: pytest.LogCaptureFixture) -> None:
    with caplog.at_level(logging.WARNING, logger="uvicorn.error"):
        reply = client.post("/api/stall", params={"text": "சேலம்", "slow": True, "at": 0.4})
    assert reply.status_code == 204
    assert "சேலம்" in caplog.text and "0.40" in caplog.text


@pytest.mark.parametrize("params", [{"text": "hello\nfake line", "at": 1}, {"text": "சேலம்", "at": -1}])
def test_refuses_anything_padi_does_not_say(params: dict[str, object]) -> None:
    assert client.post("/api/stall", params=params).status_code == 422
