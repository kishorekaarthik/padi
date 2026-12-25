"""Choosing lesson words from a sign without a helper."""

import pytest
from fastapi.testclient import TestClient

from backend import main, word_checks
from backend.sarvam.client import SarvamError

SIGN = ["சேலம்", "கடலூர்", "மதுரை", "கோவை"]


def pretend(
    monkeypatch: pytest.MonkeyPatch, chances: dict[str, float], heard: dict[str, tuple[str, str]] | None = None
) -> None:
    """heard holds what Saaras hears in the saved audio and in the fresh audio."""
    monkeypatch.setattr(word_checks, "spelling_chances", lambda words: [chances.get(w, 0.1) for w in words])
    monkeypatch.setattr(word_checks, "speak", lambda word, _pace, keep: f"{word}|{keep}".encode())

    def transcribe(audio: bytes, *_: object) -> str:
        word, keep = audio.decode().split("|")
        return (heard or {}).get(word, (word + ".", word))[keep == "False"]

    monkeypatch.setattr(word_checks, "transcribe", transcribe)


def chosen(on_sign: list[str]) -> list[str]:
    return [word.text for word in word_checks.choose_words(on_sign)]


def test_takes_the_three_surest_words_in_a_new_order(monkeypatch: pytest.MonkeyPatch) -> None:
    pretend(monkeypatch, {"சேலம்": 0.9, "கடலூர்": 0.6, "மதுரை": 0.8, "கோவை": 0.95})
    for _ in range(20):
        words = chosen(SIGN)
        assert set(words) == {"சேலம்", "மதுரை", "கோவை"}
        assert words != ["சேலம்", "மதுரை", "கோவை"]


def test_a_misspelt_word_is_left_out(monkeypatch: pytest.MonkeyPatch) -> None:
    pretend(monkeypatch, dict(zip(SIGN, [0.9, 0.2, 0.2, 0.9], strict=True)))
    assert chosen(SIGN) == ["கோவை", "சேலம்"]


def test_a_form_heard_twice_is_accepted_too(monkeypatch: pytest.MonkeyPatch) -> None:
    pretend(monkeypatch, {"விருத்தாசலம்": 0.9, "சேலம்": 0.9}, {"விருத்தாசலம்": ("விருத்தாச்சலம்.", "விருத்தாச்சலம்")})
    also = {word.text: word.also for word in word_checks.choose_words(["விருத்தாசலம்", "சேலம்"])}
    assert also == {"விருத்தாசலம்": "விருத்தாச்சலம்", "சேலம்": None}


def test_letters_that_sound_joined_are_the_printed_word(monkeypatch: pytest.MonkeyPatch) -> None:
    pretend(monkeypatch, {"வீட்டிலிரு": 0.9}, {"வீட்டிலிரு": ("வீட்டில் இரு", "வீட்டில் இரு.")})
    assert word_checks.check_hearing("வீட்டிலிரு") == word_checks.LessonWord("வீட்டிலிரு")


def test_hearing_the_printed_word_once_is_enough(monkeypatch: pytest.MonkeyPatch) -> None:
    pretend(monkeypatch, {"சேலை": 0.9}, {"சேலை": ("சேலையை", "சேலை")})
    # The other form was heard only once, so it does not count as correct.
    assert word_checks.check_hearing("சேலை") == word_checks.LessonWord("சேலை")


def test_a_word_is_skipped_if_the_heard_form_is_spelt_better(monkeypatch: pytest.MonkeyPatch) -> None:
    pretend(monkeypatch, {"வேளூர்": 0.95, "வேலூர்": 0.97}, {"வேளூர்": ("வேலூர்", "வேலூர்")})
    assert word_checks.check_hearing("வேளூர்") is None
    pretend(monkeypatch, {"வேளூர்": 0.95, "வேலூர்": 0.97}, {"வேளூர்": ("வேளூர்", "வேலூர்")})
    assert word_checks.check_hearing("வேளூர்") is None


@pytest.mark.parametrize("heard", [("", ""), ("மதிரை", "மதரை"), ("மதிரை", ""), ("Madurai", "Madurai")])
def test_a_word_saaras_is_not_sure_about_is_left_out(
    monkeypatch: pytest.MonkeyPatch, heard: tuple[str, str]
) -> None:
    pretend(monkeypatch, dict.fromkeys(SIGN[:3], 0.9), {"மதுரை": heard})
    assert set(chosen(SIGN[:3])) == {"சேலம்", "கடலூர்"}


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
