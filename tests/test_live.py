"""Things that only matter once Padi is on the internet."""

import subprocess
import sys

import pytest
from fastapi.testclient import TestClient

from backend import main
from backend.audio_length import audio_seconds, webm_seconds
from backend.sarvam.text_to_speech import VOICE_FOLDER, file_name
from backend.spoken_lines import ALL_LINES
from backend.visitors import visitor_address

api = TestClient(main.app)


def scope(client: str = "10.0.0.1", **headers: str) -> dict:
    pairs = [(name.replace("_", "-").encode(), value.encode()) for name, value in headers.items()]
    return {"type": "http", "client": (client, 1), "headers": pairs}


def test_headers_are_only_trusted_on_render(monkeypatch: pytest.MonkeyPatch) -> None:
    told = scope(cf_connecting_ip="1.2.3.4", x_forwarded_for="9.9.9.9, 1.2.3.4")
    assert visitor_address(told) == "10.0.0.1"
    monkeypatch.setenv("RENDER", "true")
    assert visitor_address(told) == "1.2.3.4"
    assert visitor_address(scope(x_forwarded_for="1.2.3.4, 5.6.7.8")) == "1.2.3.4"
    assert visitor_address(scope(cf_connecting_ip="made up")) == "unknown"


def test_one_ipv6_home_is_one_visitor(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("RENDER", "true")
    first, second = (visitor_address(scope(cf_connecting_ip=f"2401:4900:1:2::{end}")) for end in ("1", "ffff"))
    assert first == second


def test_padis_own_lines_are_all_built_in() -> None:
    missing = [line for line in ALL_LINES if not (VOICE_FOLDER / file_name(line)).exists()]
    assert not missing, "Run scripts/save_padi_voice.py"


def webm(*times: int) -> bytes:
    """A tiny WebM like the ones Chrome records: sizes unknown, no length written down."""
    unknown = b"\x01" + b"\xff" * 7
    data = b"\x1a\x45\xdf\xa3\x80" + b"\x18\x53\x80\x67" + unknown
    for time in times:
        data += b"\x1f\x43\xb6\x75" + unknown + b"\xe7\x84" + time.to_bytes(4)
        data += b"\xa3\x86\x81" + (40).to_bytes(2) + b"\x80hi"
    return data


def test_webm_length() -> None:
    assert webm_seconds(webm(0, 5000, 10000)) == pytest.approx(10.1)
    assert webm_seconds(webm(0, 5000)[:-6]) == pytest.approx(0.1)  # cut off, so only the first block counts
    assert webm_seconds(b"not a video") is None
    assert audio_seconds(b"not a video", "audio/webm") == audio_seconds(b"?", "audio/mp4") == 30


def test_a_long_recording_is_refused_before_saaras(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(main, "transcribe", lambda *_: "சேலம்")
    headers = {"Content-Type": "audio/webm"}
    assert api.post("/api/attempt?word=சேலம்", content=webm(0, 19000), headers=headers).status_code == 200
    assert api.post("/api/attempt?word=சேலம்", content=webm(0, 21000), headers=headers).status_code == 413


def test_a_sign_is_never_written_to_the_log(caplog: pytest.LogCaptureFixture) -> None:
    api.post("/api/stall", params={"text": "கடலூர் சேலம் 21", "at": 1})
    assert "froze" in caplog.text and "கடலூர்" not in caplog.text


def test_test_routes_are_off_when_live(tmp_path: object) -> None:
    # In a new process, because the page and /docs are decided when the app starts.
    code = f"""
import os; os.environ["PADI_LIVE"] = "on"
import pathlib, starlette.staticfiles as files
page = pathlib.Path(r"{tmp_path}"); (page / "index.html").write_text("Padi page")
real = files.StaticFiles.__init__
files.StaticFiles.__init__ = lambda self, directory, html: real(self, directory=page, html=html)
from fastapi.testclient import TestClient
from backend.main import app
api = TestClient(app)
print([api.get(path).status_code for path in ("/", "/docs", "/openapi.json", "/redoc", "/api/health")],
      api.post("/api/listen", content=b"x").status_code)
"""
    ran = subprocess.run([sys.executable, "-c", code], capture_output=True, text=True, check=False)
    assert ran.stdout.strip() == "[200, 404, 404, 404, 200] 404", ran.stderr
