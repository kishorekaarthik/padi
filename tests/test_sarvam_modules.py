"""The other Sarvam modules, with the SDK replaced by stand-ins."""

import base64
from pathlib import Path
from types import SimpleNamespace

import pytest

from backend.sarvam import document_reader, text_to_speech
from backend.sarvam.document_reader import Block, Line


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
    monkeypatch.setattr(text_to_speech, "VOICE_FOLDER", tmp_path / "none built in")

    assert text_to_speech.speak("சேலம்") == b"sound"
    assert text_to_speech.speak("சேலம்") == b"sound"
    assert len(calls) == 1
    text_to_speech.speak("சேலம்", pace=0.5)
    assert len(calls) == 2


def test_lines_from_a_photo_are_never_saved(monkeypatch: pytest.MonkeyPatch, tmp_path: Path) -> None:
    sound = SimpleNamespace(audios=[base64.b64encode(b"sound").decode()])
    fake = SimpleNamespace(text_to_speech=SimpleNamespace(convert=lambda **settings: sound))
    monkeypatch.setattr(text_to_speech, "get_client", lambda: fake)
    monkeypatch.setattr(text_to_speech, "CACHE_FOLDER", tmp_path)
    monkeypatch.setattr(text_to_speech, "VOICE_FOLDER", tmp_path / "none built in")
    assert text_to_speech.speak("முருகன் கடை", keep=False) == b"sound"
    assert list(tmp_path.iterdir()) == []


def test_sign_is_read_line_by_line_without_english_or_phone_numbers() -> None:
    box = (0.0, 0.0, 1.0, 0.5)
    blocks = [
        Block("## COVID-19\n**21G** தாம்பரம் BUS\n42", box),
        Block("போன்: 98765 43210\nTEL 044-2345 6789\n![படம்](a.png)", None),
    ]
    assert document_reader.tamil_lines(blocks) == [
        Line("21G தாம்பரம்", box), Line("42", box), Line("போன்", None),
    ]


def test_each_table_row_is_one_line() -> None:
    table = "<table><tr><td>21G</td><td>தாம்பரம்</td></tr><tr><td>5C</td><td>அடையார்</td></tr></table>"
    lines = document_reader.tamil_lines([Block(table, None)])
    assert [line.text for line in lines] == ["21G தாம்பரம்", "5C அடையார்"]


def test_numbers_alone_are_not_a_sign() -> None:
    assert document_reader.tamil_lines([Block("OPEN\n24", None)]) == []


def test_a_very_long_line_is_split_between_words() -> None:
    lines = document_reader.tamil_lines([Block("தாம்பரம் " * 30, None)])
    assert all(len(line.text) <= document_reader.LONGEST_LINE for line in lines)
    assert " ".join(line.text for line in lines).split() == ["தாம்பரம்"] * 30


@pytest.mark.parametrize("corners", [None, [], [0.5, 0.1, 0.5, 0.9], [0.9, 0.1, 0.2, 0.9]])
def test_a_box_that_makes_no_sense_is_dropped(corners: list[float] | None) -> None:
    assert document_reader._box(corners) is None


def test_only_tamil_words_are_kept() -> None:
    text = (
        "## COVID-19\n# முருகன் கடை\n![ஒரு படம்](a.png)\nபோன்: 98765 43210, ௧௨௩௪ OPEN\n"
        "|தனித்திரு!|**விழித்திரு**|\nக\u200cடல்"
    )
    assert document_reader.tamil_words(text) == [
        "முருகன்", "கடை", "போன்", "தனித்திரு", "விழித்திரு", "கடல்",
    ]


def test_tamil_words_are_listed_once() -> None:
    assert document_reader.tamil_words("# சேலம் BUS 42\nகடலூர், சேலம்") == ["சேலம்", "கடலூர்"]
