"""Every path through one word."""

import pytest

from backend import spoken_lines as lines
from backend.checker import Verdict
from backend.lesson import Outcome, Progress, Turn, everything_for, opening, slow_help, take_turn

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
    assert [s.text for s in opening(True)] == [lines.AI_VOICE, lines.START, lines.SHOW_WORD]
    assert [s.text for s in opening(False)] == [lines.START, lines.SHOW_WORD]


def test_correct_first_time() -> None:
    turn = play(CORRECT)
    assert turn.outcome is Outcome.READ
    assert spoken(turn) == [lines.CORRECT]
    assert turn.progress.misses == 0


def test_first_miss_asks_again() -> None:
    turn = play(MISS)
    assert turn.outcome is Outcome.TRY_AGAIN
    assert spoken(turn) == [lines.FIRST_MISS]


def test_second_miss_gives_slow_help() -> None:
    turn = play(MISS, MISS)
    assert turn.outcome is Outcome.TRY_AGAIN
    assert spoken(turn) == [lines.SLOW_HELP, WORD, "சே", "லம்", WORD, lines.THEIR_TURN]
    assert [s.slow for s in turn.say] == [False, True, False, False, False, False]
    assert [s.part for s in turn.say] == [None, None, 0, 1, None, None]
    assert [s.pause_after for s in turn.say if s.part is not None] == [0.5, 0.5]


def test_third_miss_moves_on_and_marks_the_word_hard() -> None:
    turn = play(MISS, MISS, MISS)
    assert turn.outcome is Outcome.HARD
    assert spoken(turn) == [lines.THIRD_MISS, WORD]


@pytest.mark.parametrize("misses", [1, 2])
def test_correct_after_misses_still_counts_as_read(misses: int) -> None:
    turn = play(*[MISS] * misses, CORRECT)
    assert turn.outcome is Outcome.READ
    assert turn.progress.misses == misses  # so the summary knows it wasn't the first try


def test_not_heard_is_never_a_miss() -> None:
    turn = play(NOT_HEARD, NOT_HEARD)
    assert turn.outcome is Outcome.TRY_AGAIN
    assert spoken(turn) == [lines.COULD_NOT_HEAR]
    assert turn.progress == Progress(misses=0, not_heard=2)


def test_not_heard_three_times_moves_on_without_marking_the_word_hard() -> None:
    turn = play(NOT_HEARD, NOT_HEARD, NOT_HEARD)
    assert turn.outcome is Outcome.CHECK_MIC
    assert spoken(turn) == [lines.THIRD_MISS]
    assert turn.progress.misses == 0


def test_not_heard_count_is_only_for_tries_in_a_row() -> None:
    assert play(NOT_HEARD, NOT_HEARD, MISS, NOT_HEARD, NOT_HEARD).outcome is Outcome.TRY_AGAIN


def test_misses_are_kept_when_padi_cannot_hear() -> None:
    assert play(MISS, NOT_HEARD, MISS, NOT_HEARD, MISS).outcome is Outcome.HARD


def test_everything_padi_might_say_is_loaded_early() -> None:
    loaded = {(s.text, s.slow) for s in everything_for(WORD)}
    turns = [play(CORRECT), play(MISS), play(MISS, MISS), play(MISS, MISS, MISS), play(NOT_HEARD)]
    assert {(s.text, s.slow) for turn in turns for s in turn.say} <= loaded
    assert set(slow_help(WORD)) <= set(everything_for(WORD))
