"""Things that only matter once Padi is on the internet."""

import subprocess
import sys
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from backend import main
from backend.audio_length import audio_seconds, webm_seconds
from backend.sample import LATER_WORDS, SAMPLE_WORDS, built_in_sounds
from backend.sarvam import text_to_speech
from backend.sarvam.text_to_speech import NORMAL_PACE, SLOWEST_PACE, VOICE_FOLDER, file_name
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


def test_padis_own_lines_and_the_sample_are_all_built_in() -> None:
    files = {text: file_name(text, SLOWEST_PACE if slow else NORMAL_PACE) for text, slow in built_in_sounds()}
    missing = [text for text, name in files.items() if not (VOICE_FOLDER / name).exists()]
    assert not missing, "Run scripts/save_padi_voice.py"


def test_the_sample_lesson_needs_no_credits_except_for_the_voice(monkeypatch: pytest.MonkeyPatch, tmp_path: Path) -> None:
    monkeypatch.setenv("CREDITS_PER_DAY", "0")  # so any Sarvam call would fail
    monkeypatch.setenv("SIGN_MEANINGS", "on")
    monkeypatch.setattr(text_to_speech, "CACHE_FOLDER", tmp_path)  # only the built-in sounds
    heard = ["சேலம்", "wrong", "wrong"]
    monkeypatch.setattr(main, "transcribe", lambda *_: heard.pop(0))

    sample = api.get("/api/sample-sign").json()
    assert [line["text"] for line in sample["lines"]] == sample["words"] == list(SAMPLE_WORDS)
    assert (sample["danger"], sample["can_explain"]) == (False, False)
    words = [word["text"] for word in sample["chosen"]]
    assert sorted(words) == sorted(SAMPLE_WORDS) and words != list(SAMPLE_WORDS)

    speeches = [*sample["say"], *api.get("/api/lesson", params={"words": words}).json()["load"]]
    clip = {"content": b"x", "headers": {"Content-Type": "audio/webm"}}
    right = api.post("/api/attempt", params={"word": "சேலம்"}, **clip).json()
    first = api.post("/api/attempt", params={"word": "மதுரை"}, **clip).json()
    second = api.post("/api/attempt", params={"word": "மதுரை", "misses": 1}, **clip).json()
    silent = api.post("/api/attempt", params={"word": "மதுரை"}).json()
    assert [turn["outcome"] for turn in (right, first, second, silent)] == ["read", "try again", "unsure", "try again"]
    assert any(speech["slow"] for speech in second["say"])  # slow help comes after the second miss
    for turn in (right, first, second, silent):
        speeches += turn["say"]
    for count in range(4):
        speeches += api.get("/api/ending", params={"first_try": words[:count], "any_read": count > 0}).json()["say"]
    for speech in speeches:
        query = {"text": speech["text"], "slow": speech["slow"]}
        assert api.get("/api/speech", params=query).status_code == 200, speech


def test_the_demo_sign_needs_no_credits(monkeypatch: pytest.MonkeyPatch, tmp_path: Path) -> None:
    monkeypatch.setenv("CREDITS_PER_DAY", "0")
    monkeypatch.setattr(text_to_speech, "CACHE_FOLDER", tmp_path)
    later = api.get("/api/later-sign").json()
    assert later["words"] == list(LATER_WORDS) and later["chosen"] == []
    known = set(LATER_WORDS) & set(SAMPLE_WORDS)
    assert len(known) == 2 and LATER_WORDS[0] not in known  # Padi reads first, then goes quiet
    for speech in later["say"]:
        assert api.get("/api/speech", params={"text": speech["text"]}).status_code == 200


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
