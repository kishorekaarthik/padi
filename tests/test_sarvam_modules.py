"""The other Sarvam modules, with the SDK replaced by stand-ins."""

import base64
import io
import zipfile
from pathlib import Path
from types import SimpleNamespace

import pytest

from backend.sarvam import document_reader, text_to_speech
from backend.sarvam.client import SarvamError
from backend.sarvam.word_suggester import keep_known_letters


def test_speech_is_made_once_for_the_same_text_and_pace(
    monkeypatch: pytest.MonkeyPatch, tmp_path: Path
) -> None:
    calls: list[dict] = []

    def convert(**settings: object) -> SimpleNamespace:
        calls.append(settings)
        return SimpleNamespace(audios=[base64.b64encode(b"sound").decode()])

    fake = SimpleNamespace(text_to_speech=SimpleNamespace(convert=convert))
    monkeypatch.setattr(text_to_speech, "get_client", lambda: fake)
    monkeypatch.setattr(text_to_speech, "CACHE_FOLDER", tmp_path)

    assert text_to_speech.speak("சேலம்") == b"sound"
    assert text_to_speech.speak("சேலம்") == b"sound"
    assert len(calls) == 1
    text_to_speech.speak("சேலம்", pace=0.5)
    assert len(calls) == 2


def make_zip(**files: str) -> bytes:
    buffer = io.BytesIO()
    with zipfile.ZipFile(buffer, "w") as archive:
        for name, text in files.items():
            archive.writestr(name.replace("_", "."), text)
    return buffer.getvalue()


def test_only_markdown_is_read_from_the_result() -> None:
    assert document_reader._text_from_zip(make_zip(page_md="சேலம்", page_json="{}")) == "சேலம்"


def test_broken_result_gives_a_clear_error() -> None:
    with pytest.raises(SarvamError, match="could not be opened"):
        document_reader._text_from_zip(b"not a zip")


def test_tamil_words_are_listed_once() -> None:
    assert document_reader.tamil_words("# சேலம் BUS 42\nகடலூர், சேலம்") == ["சேலம்", "கடலூர்"]


def test_suggestions_must_use_practised_letters() -> None:
    reply = "1. கடல்\n- மதுரை\nகடலூர்\nSalem\nகடல்"
    assert keep_known_letters(reply, ["கடலூர்"]) == ["கடல்"]
