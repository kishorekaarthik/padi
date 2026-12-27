"""Every path through one word."""

from fastapi.testclient import TestClient

from backend import spoken_lines as lines
from backend.spoken_lines_en import LINES as ENGLISH
from backend.checker import Verdict
from backend.lesson import (
    Outcome,
    Progress,
    Speech,
    Turn,
    ending,
    everything_for,
    next_word,
    opening,
    photo_guide,
    reminder,
    slow_help,
    take_turn,
)
from backend.main import app

WORD = "சேலம்"
CORRECT, MISS, NOT_HEARD = Verdict.CORRECT, Verdict.MISS, Verdict.NOT_HEARD


def play(*verdicts: Verdict) -> Turn:
    """Go through several tries and return the last turn."""
    progress = Progress()
    for number, verdict in enumerate(verdicts, start=1):
        turn = take_turn(WORD, verdict, progress)
        progress = turn.progress
        if number < len(verdicts):
            assert turn.outcome is Outcome.TRY_AGAIN, "the word finished too early"
    return turn


def spoken(turn: Turn) -> list[str]:
    return [speech.text for speech in turn.say]


def test_ai_voice_line_comes_first_and_only_the_first_time() -> None:
    usual = [lines.START, lines.SHOW_WORD, lines.MIC_BUTTON]
    assert [s.text for s in opening(False)] == usual
    assert [s.text for s in opening(True)] == [lines.AI_VOICE, *usual]


def test_ending_counts_and_plays_only_first_try_words() -> None:
    said = [s.text for s in ending(["சேலம்", "கடலூர்"], any_read=True)]
    assert said == [
        "இன்னைக்கு ரெண்டு வார்த்தை நீங்களே படிச்சீங்க", "சேலம்", "கடலூர்", lines.END_SOME_READ,
    ]


def test_ending_skips_the_summary_when_no_word_was_read_first_time() -> None:
    assert [s.text for s in ending([], any_read=True)] == [lines.END_SOME_READ]
    assert [s.text for s in ending([], any_read=False)] == [lines.END_NONE_READ]


def test_correct_first_time() -> None:
    turn = play(CORRECT)
    assert turn.outcome is Outcome.READ
    assert spoken(turn) == [lines.CORRECT]
    assert turn.progress.misses == 0


def test_first_miss_asks_again() -> None:
    turn = play(MISS)
    assert turn.outcome is Outcome.TRY_AGAIN
    assert spoken(turn) == [lines.FIRST_MISS]


def test_second_miss_gives_slow_help_and_moves_on() -> None:
    turn = play(MISS, MISS)
    assert turn.outcome is Outcome.UNSURE
    assert spoken(turn) == [lines.SLOW_HELP, WORD, "சே", "லம்", WORD]
    assert [s.slow for s in turn.say] == [False, True, False, False, False]
    assert [s.part for s in turn.say] == [None, None, 0, 1, None]
    assert [s.pause_after for s in turn.say if s.part is not None] == [0.5, 0.5]


def test_correct_after_a_miss_still_counts_as_read() -> None:
    turn = play(MISS, CORRECT)
    assert turn.outcome is Outcome.READ
    assert turn.progress.misses == 1  # so the summary knows it wasn't the first try


def test_only_the_mic_button_line_points_at_the_button() -> None:
    said = [*opening(True), *reminder(), *slow_help(WORD), *ending([WORD], True)]
    assert {s.text for s in said if s.at_button} == {lines.MIC_BUTTON}


def test_not_heard_is_never_a_miss() -> None:
    assert spoken(play(NOT_HEARD)) == [lines.COULD_NOT_HEAR]
    turn = play(NOT_HEARD, NOT_HEARD)
    assert turn.outcome is Outcome.TRY_AGAIN
    assert spoken(turn) == [lines.TOO_NOISY]
    assert turn.progress == Progress(misses=0, not_heard=2)


def test_not_heard_three_times_moves_on_and_is_not_a_miss() -> None:
    turn = play(NOT_HEARD, NOT_HEARD, NOT_HEARD)
    assert turn.outcome is Outcome.CHECK_MIC
    assert spoken(turn) == [lines.THIRD_MISS]
    assert turn.progress.misses == 0


def test_not_heard_count_is_only_for_tries_in_a_row() -> None:
    assert play(NOT_HEARD, NOT_HEARD, MISS, NOT_HEARD, NOT_HEARD).outcome is Outcome.TRY_AGAIN
    assert spoken(play(NOT_HEARD, MISS, NOT_HEARD)) == [lines.COULD_NOT_HEAR]


def test_misses_are_kept_when_padi_cannot_hear() -> None:
    assert play(MISS, NOT_HEARD, MISS).outcome is Outcome.UNSURE


def test_everything_padi_might_say_is_loaded_early() -> None:
    words = [WORD, "கடலூர்", "மதுரை"]
    loaded = {(s.text, s.slow) for s in everything_for(words)}
    turns = [play(CORRECT), play(MISS), play(MISS, MISS), play(NOT_HEARD), play(NOT_HEARD, NOT_HEARD)]
    turns.append(play(NOT_HEARD, NOT_HEARD, NOT_HEARD))
    assert {(s.text, s.slow) for turn in turns for s in turn.say} <= loaded
    others = [*opening(True), *next_word(), *reminder(), *ending([], False)]
    others += [Speech(lines.NO_INTERNET), Speech(lines.OTHER_ERROR)]
    for count in range(1, len(words) + 1):
        others.extend(ending(words[:count], True))
    for word in words:
        others.extend(slow_help(word))
    assert {(s.text, s.slow) for s in others} <= loaded
    assert {s.text for s in others} - set(words) <= lines.ALL_LINES | {
        s.text for w in words for s in slow_help(w)
    }


def test_every_line_has_an_english_subtitle() -> None:
    assert set(ENGLISH) == lines.ALL_LINES
    assert all(text.isascii() for text in ENGLISH.values())


def test_a_blocked_mic_or_camera_is_explained_with_another_way_to_go_on() -> None:
    guide = photo_guide()
    # First what is wrong, at the crossed-out picture. Then the way out, at its button.
    assert [(s.text, s.at_button) for s in guide["camera_blocked"]] == [(lines.CAMERA_BLOCKED, False), (lines.FROM_PHONE, True)]
    assert [(s.text, s.at_button) for s in guide["hear_only"]] == [(lines.HEAR_ONLY, True)]
    plan = TestClient(app).get("/api/lesson", params={"words": [WORD]}).json()
    assert [s["text"] for s in plan["errors"]["mic"]] == [lines.MIC_BLOCKED]
    assert lines.MIC_BLOCKED in {s["text"] for s in plan["load"]}  # ready before it is needed


def test_at_a_word_on_a_sign_padi_always_says_to_press_the_button() -> None:
    # Before 26 Dec she only said "read it yourself". A learner would read aloud without the
    # button, Padi couldn't hear it, and then she read over them.
    guide = photo_guide()
    assert [s.text for s in guide["you_know"]] == ["இந்த வார்த்தை உங்களுக்கு தெரியும், பட்டன அழுத்திட்டு நீங்களே படிங்க"]
    for name in ("you_know", "show_word"):
        assert guide[name][-1].at_button and "பட்டன அழுத்திட்டு" in guide[name][-1].text


def test_padi_has_a_line_for_text_she_is_not_sure_about() -> None:
    assert [s.text for s in photo_guide()["not_sure"]] == ["எனக்கு இப்படி தான் தெரியுது, சரியான்னு யார்கிட்டயாவது கேட்டுக்கோங்க"]
