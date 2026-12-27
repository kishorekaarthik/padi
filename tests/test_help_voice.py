"""Help in English changes how Padi's own lines sound, and nothing else."""

import inspect
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from backend import help_voice, main
from backend import spoken_lines as lines
from backend.help_voice import LANGUAGES, saved_help, to_speak
from backend.sample import SAMPLE_WORDS, built_in_sounds
from backend.sarvam import text_to_speech
from backend.sarvam.text_to_speech import VOICE_FOLDER, file_name

api = TestClient(main.app)


def sound(text: str, **more: object) -> bytes:
    answer = api.get("/api/speech", params={"text": text, **more})
    assert answer.status_code == 200, text
    return answer.content


@pytest.fixture(autouse=True)
def no_credits(monkeypatch: pytest.MonkeyPatch, tmp_path: Path) -> None:
    monkeypatch.setenv("CREDITS_PER_DAY", "0")  # any Sarvam call would fail
    monkeypatch.setattr(text_to_speech, "CACHE_FOLDER", tmp_path)  # only the built-in sounds


@pytest.mark.parametrize("language", LANGUAGES)
def test_every_line_can_be_said_in_every_language(language: str) -> None:
    assert set(LANGUAGES[language].LINES) == lines.ALL_LINES
    missing = [line for line in lines.ALL_LINES if not saved_help(line, language)]
    assert not missing, "Run scripts/save_padi_voice.py"


def test_padis_lines_sound_different_in_english() -> None:
    for line in lines.ALL_LINES:
        assert sound(line, help_in="en") == saved_help(line, "en") != sound(line)


def test_words_and_slow_parts_are_always_in_tamil() -> None:
    for text, slow in built_in_sounds():
        if text not in lines.ALL_LINES:
            assert sound(text, slow=slow, help_in="en") == sound(text, slow=slow), text


def test_tamil_words_in_an_english_line_are_written_in_tamil_for_bulbul() -> None:
    assert "ஆதார்" in to_speak(lines.NO_CARDS, "en")
    assert "அக்கா" in to_speak(lines.ASK_MEANING, "en")


def test_danger_is_first_and_clear_in_english() -> None:
    english = LANGUAGES["en"].LINES
    assert "dangerous" in english[lines.DANGER] and "Don't touch" in english[lines.DANGER]
    assert "don't go near" in english[lines.DANGER] and "don't go near" in english[lines.NO_WORDS]
    assert "dangerous" in english[lines.DANGER_PLACE] and "careful" in english[lines.DANGER_PLACE]
    for sign, warning in (("அபாயம் தொடாதீர்", lines.DANGER), ("ஆழமான பகுதி", lines.DANGER_PLACE)):
        said = main.about_sign([main.Block(sign, None)])["say"]
        assert (said[0]["text"], said[0]["english"]) == (warning, english[warning])
        assert all(speech["english"] is None for speech in said[1:])  # the sign itself, in Tamil
        assert sound(said[0]["text"], help_in="en") == saved_help(warning, "en")


@pytest.mark.parametrize("damage", ["missing", "empty"])
def test_a_missing_english_sound_becomes_tamil(monkeypatch: pytest.MonkeyPatch, tmp_path: Path, damage: str) -> None:
    monkeypatch.setattr(help_voice, "VOICE_FOLDER", tmp_path)
    if damage == "empty":
        (tmp_path / file_name(to_speak(lines.DANGER, "en"))).write_bytes(b"")
    answer = api.get("/api/speech", params={"text": lines.DANGER, "help_in": "en"})
    assert answer.content == (VOICE_FOLDER / file_name(lines.DANGER)).read_bytes()
    assert answer.headers["cache-control"] == "no-store"  # so a repaired sound is used next time


def test_a_language_padi_does_not_have_becomes_tamil() -> None:
    assert sound(lines.START, help_in="xx") == sound(lines.START)


def test_the_reading_check_never_knows_the_language(monkeypatch: pytest.MonkeyPatch) -> None:
    for route in (main.attempt, main.plan_lesson, main.end_lesson, main.photo_words, main.choose_lesson_words):
        assert "help_in" not in inspect.signature(route).parameters
    monkeypatch.setattr(main, "transcribe", lambda audio, *_: audio.decode())
    clip = {"headers": {"Content-Type": "audio/webm"}}
    for word in SAMPLE_WORDS:
        for heard in (*SAMPLE_WORDS, ""):
            for misses in (0, 1):
                ask = {"word": word, "misses": misses, "background": -60}
                tamil = api.post("/api/attempt", params=ask, content=heard.encode(), **clip)
                english = api.post("/api/attempt", params={**ask, "help_in": "en"}, content=heard.encode(), **clip)
                assert tamil.status_code == 200 and tamil.json() == english.json()
                assert tamil.json()["outcome"] == "read" if heard == word else tamil.json()["outcome"] != "read"
