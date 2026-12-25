"""The /api/listen route, with Saaras replaced by a stand-in."""

import pytest
from fastapi.testclient import TestClient

from backend import main
from backend.sarvam.client import SarvamError
from backend.settings import limit

api = TestClient(main.app)
WEBM = {"content-type": "audio/webm;codecs=opus"}


def test_returns_what_saaras_heard(monkeypatch: pytest.MonkeyPatch) -> None:
    received: list[object] = []

    def fake(audio: bytes, filename: str, content_type: str, quick: bool) -> str:
        received.extend([audio, filename, content_type, quick])
        return "சேலம்"

    monkeypatch.setattr(main, "transcribe", fake)
    response = api.post("/api/listen", content=b"sound", headers=WEBM)
    assert response.json() == {"heard": "சேலம்"}
    assert received == [b"sound", "recording.webm", "audio/webm", True]


@pytest.mark.parametrize(
    ("body", "content_type", "status"),
    [
        (b"", "audio/webm", 400),
        (b"x", "text/plain", 415),
        (b"x" * (int(limit("MAX_AUDIO_SECONDS") * main.AUDIO_BYTES_PER_SECOND) + 1), "audio/webm", 413),
    ],
)
def test_bad_recordings_never_reach_saaras(
    monkeypatch: pytest.MonkeyPatch, body: bytes, content_type: str, status: int
) -> None:
    def must_not_run(*args: object) -> str:
        raise AssertionError("Saaras was called")

    monkeypatch.setattr(main, "transcribe", must_not_run)
    response = api.post("/api/listen", content=body, headers={"content-type": content_type})
    assert response.status_code == status


def test_saaras_failure_gives_a_clear_error(monkeypatch: pytest.MonkeyPatch) -> None:
    def fail(*args: object) -> str:
        raise SarvamError("Saaras: Sarvam credits have run out (402).")

    monkeypatch.setattr(main, "transcribe", fail)
    response = api.post("/api/listen", content=b"sound", headers=WEBM)
    assert response.status_code == 502
    assert "credits" in response.json()["detail"]
