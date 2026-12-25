"""105B may only pick words that are on Padi's own list."""

import re
from types import SimpleNamespace

import pytest
from fastapi.testclient import TestClient

from backend import main
from backend.sarvam import word_suggester
from backend.sarvam.word_suggester import find_candidates, load_word_list, suggest_words

api = TestClient(main.app)
HARD = ["ட", "ம்"]


def answer_with(monkeypatch: pytest.MonkeyPatch, reply: str | None) -> None:
    choice = SimpleNamespace(message=SimpleNamespace(content=reply))
    chat = SimpleNamespace(completions=lambda **_: SimpleNamespace(choices=[choice]))
    monkeypatch.setattr(word_suggester, "get_client", lambda: SimpleNamespace(chat=chat))


def test_word_list_is_clean() -> None:
    words = load_word_list()
    assert 180 <= len(words) <= 230
    assert len(set(words)) == len(words)
    assert all(re.fullmatch(r"[\u0b80-\u0bff]+", word) for word in words)


def test_candidates_have_the_hard_letters() -> None:
    word_list = ("ஞாயிறு", "மாவட்டம்", "மரம்", "படம்")
    # படம் has both letters. ட and ட் are not the same letter, but மாவட்டம் has ட too.
    assert find_candidates(HARD, word_list) == ["படம்", "மாவட்டம்", "மரம்"]


def test_the_page_can_only_ask_with_letters(monkeypatch: pytest.MonkeyPatch) -> None:
    answer_with(monkeypatch, "படம்\nBus\nரம்சம்")
    ask = lambda letters: api.get("/api/practice-words", params={"letters": letters})
    assert ask(HARD).json() == {"words": ["படம்"]}
    assert [ask(bad).status_code for bad in ([], ["bus"], ["சேலம்"], HARD * 4)] == [422] * 4


def test_words_not_on_the_list_are_rejected(monkeypatch: pytest.MonkeyPatch) -> None:
    # ரம்சம் is a made-up word that 105B really gave us.
    answer_with(monkeypatch, "ரம்சம்\n1. படம்\nமரம்\nமரம்\nBus")
    assert suggest_words(HARD) == ["படம்", "மரம்"]


@pytest.mark.parametrize("reply", [None, "", "ரம்சம்"])
def test_a_useless_answer_gives_no_words(monkeypatch: pytest.MonkeyPatch, reply: str | None) -> None:
    answer_with(monkeypatch, reply)
    assert suggest_words(HARD) == []
