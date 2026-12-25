"""A slow Sarvam, played by a small server on this computer, with the real SDK calling it."""

import json
import threading
import time
from collections.abc import Iterator
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

import pytest
from sarvamai import SarvamAI
from sarvamai.environment import SarvamAIEnvironment

from backend.sarvam import speech_to_text
from backend.sarvam.errors import NoAnswer

SLOW, QUICK = 1.0, 0.0  # seconds
CLIP = (b"sound", "recording.webm", "audio/webm")


@pytest.fixture
def delays(monkeypatch: pytest.MonkeyPatch) -> Iterator[list[float]]:
    """How long each answer takes, in order. The waiting times are shortened to match."""
    waits: list[float] = []

    class Sarvam(BaseHTTPRequestHandler):
        def do_POST(self) -> None:
            self.rfile.read(int(self.headers["Content-Length"]))
            time.sleep(waits.pop(0))
            body = json.dumps({"request_id": "1", "transcript": "சேலம்", "language_code": "ta-IN"}).encode()
            try:
                self.send_response(200)
                self.send_header("Content-Type", "application/json")
                self.send_header("Content-Length", str(len(body)))
                self.end_headers()
                self.wfile.write(body)
            except OSError:
                pass  # Padi had already stopped waiting

        def log_message(self, *_: object) -> None:
            pass

    server = ThreadingHTTPServer(("127.0.0.1", 0), Sarvam)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    here = f"http://127.0.0.1:{server.server_port}"
    client = SarvamAI(
        api_subscription_key="test", environment=SarvamAIEnvironment(base=here, creative=here, production=here)
    )
    monkeypatch.setattr(speech_to_text, "get_client", lambda: client)
    monkeypatch.setattr(speech_to_text, "QUICK_TIMEOUT_SECONDS", 0.3)
    monkeypatch.setattr(speech_to_text, "QUICK_RETRY_WAIT_SECONDS", 0.05)
    yield waits
    server.shutdown()
    server.server_close()


def test_a_slow_answer_is_asked_for_again(delays: list[float]) -> None:
    delays += [SLOW, QUICK]
    started = time.monotonic()
    assert speech_to_text.transcribe(*CLIP, True) == "சேலம்"
    assert time.monotonic() - started < SLOW
    assert delays == []


def test_padi_stops_waiting_after_two_slow_answers(delays: list[float]) -> None:
    delays += [SLOW, SLOW]
    started = time.monotonic()
    with pytest.raises(NoAnswer):
        speech_to_text.transcribe(*CLIP, True)
    assert time.monotonic() - started < SLOW


def test_the_real_limits_stay_under_eight_seconds() -> None:
    longest = 2 * speech_to_text.QUICK_TIMEOUT_SECONDS + speech_to_text.QUICK_RETRY_WAIT_SECONDS
    assert longest <= 7.5
