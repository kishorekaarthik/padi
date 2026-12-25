"""105B may only pick words that are on Padi's own list."""

import re
from types import SimpleNamespace

import pytest

from backend.sarvam import word_suggester
from backend.sarvam.word_suggester import find_candidates, load_word_list, suggest_words

LESSON = ["சேலம்", "கடலூர்", "சிதம்பரம்"]


def answer_with(monkeypatch: pytest.MonkeyPatch, reply: str | None) -> None:
    choice = SimpleNamespace(message=SimpleNamespace(content=reply))
    chat = SimpleNamespace(completions=lambda **_: SimpleNamespace(choices=[choice]))
    monkeypatch.setattr(word_suggester, "get_client", lambda: SimpleNamespace(chat=chat))


def test_word_list_is_clean() -> None:
    words = load_word_list()
    assert 180 <= len(words) <= 230
    assert len(set(words)) == len(words)
    assert all(re.fullmatch(r"[\u0b80-\u0bff]+", word) for word in words)


def test_candidates_share_letters_and_skip_lesson_words() -> None:
    word_list = ("ஞாயிறு", "மரம்", "படம்", "சேலம்")
    # All of படம் is in the lesson, but only two letters of three in மரம்.
    assert find_candidates(LESSON, word_list) == ["படம்", "மரம்"]


def test_words_not_on_the_list_are_rejected(monkeypatch: pytest.MonkeyPatch) -> None:
    # ரம்சம் is a made-up word that 105B really gave us.
    answer_with(monkeypatch, "ரம்சம்\n1. படம்\nமரம்\nமரம்\nBus")
    assert suggest_words(LESSON) == ["படம்", "மரம்"]


@pytest.mark.parametrize("reply", [None, "", "ரம்சம்"])
def test_a_useless_answer_gives_no_words(monkeypatch: pytest.MonkeyPatch, reply: str | None) -> None:
    answer_with(monkeypatch, reply)
    assert suggest_words(LESSON) == []
