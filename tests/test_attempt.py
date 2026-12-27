"""The lesson routes, with Saaras and Bulbul replaced by stand-ins."""

import pytest
from fastapi.testclient import TestClient

from backend import main
from backend import spoken_lines as lines
from backend.sarvam.errors import NoAnswer, SarvamError

api = TestClient(main.app)
WEBM = {"content-type": "audio/webm;codecs=opus"}


def attempt(content: bytes = b"sound", **query: object) -> dict:
    response = api.post(
        "/api/attempt", params={"word": "சேலம்", **query}, content=content, headers=WEBM
    )
    assert response.status_code == 200, response.text
    return response.json()


@pytest.mark.parametrize(
    ("heard", "before", "outcome", "misses", "not_heard"),
    [
        ("சேலம்.", {}, "read", 0, 0),
        ("சேல", {}, "try again", 1, 0),
        ("சேல", {"misses": 1}, "unsure", 2, 0),
        ("", {"misses": 1}, "try again", 1, 1),
        ("", {"not_heard": 2}, "check mic", 0, 3),
        ("சேல", {"not_heard": 2}, "try again", 1, 0),
    ],
)
def test_each_result(
    monkeypatch: pytest.MonkeyPatch,
    heard: str, before: dict, outcome: str, misses: int, not_heard: int,
) -> None:
    monkeypatch.setattr(main, "transcribe", lambda *_: heard)
    result = attempt(**before)
    assert (result["outcome"], result["misses"], result["not_heard"]) == (outcome, misses, not_heard)
    assert result["say"]


def test_a_clip_with_no_word_is_not_sent_to_saaras(monkeypatch: pytest.MonkeyPatch) -> None:
    def must_not_run(*_: object) -> str:
        raise AssertionError("Saaras was called")

    monkeypatch.setattr(main, "transcribe", must_not_run)
    result = attempt(content=b"", misses=1)
    assert (result["outcome"], result["misses"], result["not_heard"]) == ("try again", 1, 1)


def test_no_answer_in_time_is_could_not_hear_and_changes_no_count(monkeypatch: pytest.MonkeyPatch) -> None:
    def too_slow(*_: object) -> str:
        raise NoAnswer("Saaras: no answer from Sarvam (ReadTimeout).")

    monkeypatch.setattr(main, "transcribe", too_slow)
    result = attempt(misses=1, not_heard=2)  # one more silence would end the word
    assert (result["outcome"], result["misses"], result["not_heard"]) == ("try again", 1, 2)
    assert [speech["text"] for speech in result["say"]] == [lines.COULD_NOT_HEAR]


def test_a_failed_saaras_call_is_an_error_not_a_miss(monkeypatch: pytest.MonkeyPatch) -> None:
    def fail(*_: object) -> str:
        raise SarvamError("Saaras: Sarvam rejected the API key (403).")

    monkeypatch.setattr(main, "transcribe", fail)
    response = api.post("/api/attempt", params={"word": "சேலம்"}, content=b"x", headers=WEBM)
    assert response.status_code == 502


def test_lesson_plan_has_every_word_and_loads_each_sound_once() -> None:
    body = api.get("/api/lesson", params={"words": ["சேலம்", "கடலூர்"]}).json()
    assert body["words"][0] == {"text": "சேலம்", "parts": ["சே", "லம்"]}
    assert [word["text"] for word in body["words"]] == ["சேலம்", "கடலூர்"]
    sounds = [(speech["text"], speech["slow"]) for speech in body["load"]]
    assert len(sounds) == len(set(sounds))
    # Errors and the goodbye must work without internet, so they are loaded early too.
    for speeches in [body["reminder"], *body["errors"].values(), *body["goodbye"].values()]:
        assert all((speech["text"], speech["slow"]) in sounds for speech in speeches)


@pytest.mark.parametrize("words", [[], ["OPEN"], ["சேலம்"] * 6])
def test_lesson_needs_one_to_five_tamil_words(words: list[str]) -> None:
    assert api.get("/api/lesson", params={"words": words}).status_code == 422


def test_ending_route() -> None:
    say = api.get("/api/ending", params={"first_try": ["சேலம்"], "any_read": True}).json()["say"]
    assert [speech["text"] for speech in say][1] == "சேலம்"
    assert len(api.get("/api/ending", params={"any_read": False}).json()["say"]) == 1


def test_speech_only_says_lines_and_tamil_words(monkeypatch: pytest.MonkeyPatch) -> None:
    paces: list[float] = []
    monkeypatch.setattr(main, "speak", lambda _text, pace, keep: paces.append(pace) or b"mp3")
    assert api.get("/api/speech", params={"text": "சேலம்", "slow": True}).content == b"mp3"
    assert api.get("/api/speech", params={"text": "சூப்பர், சரியா படிச்சீங்க"}).content == b"mp3"
    assert api.get("/api/speech", params={"text": "Hello, say this"}).status_code == 422
    assert paces == [0.5, 1.0]


def test_the_heard_form_counts_for_that_word_only(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(main, "transcribe", lambda *_: "விருத்தாச்சலம்")
    assert attempt(word="விருத்தாசலம்", also="விருத்தாச்சலம்")["outcome"] == "read"
    assert attempt(word="விருத்தாசலம்")["outcome"] == "try again"
    assert attempt(word="சேலம்")["outcome"] == "try again"


def test_other_peoples_words_never_count_and_are_not_sent_back(monkeypatch: pytest.MonkeyPatch) -> None:
    """The browser counts a try only if heard has text, so a learned word is safe too."""
    monkeypatch.setattr(main, "transcribe", lambda *_: "படம் எப்படி இருக்குது")
    result = attempt(misses=1, background=-8.5)
    assert (result["heard"], result["outcome"], result["misses"], result["not_heard"]) == ("", "try again", 1, 1)
    assert [speech["text"] for speech in result["say"]] == [lines.COULD_NOT_HEAR]
    result = attempt(misses=1, not_heard=1, background=-8.5)
    assert [speech["text"] for speech in result["say"]] == [lines.TOO_NOISY]
    assert attempt(misses=1, not_heard=2, background=-8.5)["outcome"] == "check mic"


def test_a_wrong_word_in_a_quiet_place_is_still_a_miss(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(main, "transcribe", lambda *_: "மதுரை")
    result = attempt(background=-45)
    assert (result["heard"], result["misses"]) == ("மதுரை", 1)
    assert attempt()["misses"] == 1  # the browser couldn't measure the clip
