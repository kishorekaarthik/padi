"""Choosing lesson words from a sign without a helper."""

import pytest
from fastapi.testclient import TestClient

from backend import main, word_checks
from backend.sarvam.client import SarvamError

SIGN = ["சேலம்", "கடலூர்", "மதுரை", "கோவை"]


def pretend(
    monkeypatch: pytest.MonkeyPatch, chances: dict[str, float], misheard: tuple[str, ...] = ()
) -> None:
    monkeypatch.setattr(word_checks, "spelling_chances", lambda words: [chances[w] for w in words])
    monkeypatch.setattr(word_checks, "speak", lambda word: word.encode())
    monkeypatch.setattr(
        word_checks, "transcribe",
        lambda audio, *_: "வேற" if audio.decode() in misheard else audio.decode() + ".",
    )


def test_takes_the_three_surest_words_in_a_new_order(monkeypatch: pytest.MonkeyPatch) -> None:
    pretend(monkeypatch, {"சேலம்": 0.9, "கடலூர்": 0.6, "மதுரை": 0.8, "கோவை": 0.95})
    for _ in range(20):
        chosen = word_checks.choose_words(SIGN)
        assert set(chosen) == {"சேலம்", "மதுரை", "கோவை"}
        assert chosen != ["சேலம்", "மதுரை", "கோவை"]


def test_a_word_must_pass_both_checks(monkeypatch: pytest.MonkeyPatch) -> None:
    pretend(monkeypatch, dict(zip(SIGN, [0.9, 0.2, 0.9, 0.9], strict=True)), misheard=("மதுரை",))
    assert word_checks.choose_words(SIGN) == ["கோவை", "சேலம்"]


def test_no_lesson_with_fewer_than_two_good_words(monkeypatch: pytest.MonkeyPatch) -> None:
    pretend(monkeypatch, dict(zip(SIGN, [0.9, 0.2, 0.1, 0.1], strict=True)))
    assert word_checks.choose_words(SIGN) == []
    assert word_checks.choose_words(["சேலம்", "சேலம்", "பூ"]) == []


def test_a_failed_check_never_lets_a_word_through(monkeypatch: pytest.MonkeyPatch) -> None:
    pretend(monkeypatch, dict.fromkeys(SIGN, 0.9))

    def fail(*_: object) -> str:
        raise SarvamError("no answer")

    monkeypatch.setattr(word_checks, "transcribe", fail)
    assert word_checks.choose_words(SIGN) == []
    pretend(monkeypatch, dict.fromkeys(SIGN, 0.9))
    monkeypatch.setattr(word_checks, "spelling_chances", fail)
    assert word_checks.choose_words(SIGN) == []


def test_sign_lines_can_be_spoken_but_are_not_kept(monkeypatch: pytest.MonkeyPatch) -> None:
    kept: list[bool] = []
    monkeypatch.setattr(main, "speak", lambda _text, _pace, keep: kept.append(keep) or b"mp3")
    api = TestClient(main.app)
    for text in ("சேலம்", "21G தாம்பரம்", "முருகன் கடை"):
        assert api.get("/api/speech", params={"text": text}).status_code == 200
    assert kept == [True, False, False]
    assert api.get("/api/speech", params={"text": "please say this"}).status_code == 422
