"""What Padi says in a lesson, and what happens after each try. Misses are counted here.

The browser sends back the counts it was given, so the server stores nothing.
"""

from collections.abc import Sequence
from dataclasses import dataclass
from enum import Enum

from backend import spoken_lines as lines
from backend.checker import Verdict
from backend.splitter import split_word

MOST_MISSES = 3
MOST_NOT_HEARD = 3  # in a row
MOST_WORDS = 5  # in one lesson
PAUSE_BETWEEN_WORDS = 0.6  # seconds, when the words are read out at the end
PAUSE_BETWEEN_PARTS = 0.5  # seconds


class Outcome(Enum):
    TRY_AGAIN = "try again"
    READ = "read"
    HARD = "hard"  # missed three times, so it comes back first next time
    CHECK_MIC = "check mic"  # never heard, which is not the learner's fault


@dataclass(frozen=True)
class Speech:
    """One thing for Padi to say."""

    text: str
    slow: bool = False
    part: int | None = None  # which part of the word to light up
    pause_after: float = 0.0  # seconds


@dataclass(frozen=True)
class Progress:
    misses: int = 0
    not_heard: int = 0  # in a row


@dataclass(frozen=True)
class Turn:
    progress: Progress
    outcome: Outcome
    say: tuple[Speech, ...]


def opening(first_time: bool) -> tuple[Speech, ...]:
    """What Padi says before the first try. New users are told the voice is AI."""
    ai_voice = (Speech(lines.AI_VOICE),) if first_time else ()
    return (
        *ai_voice,
        Speech(lines.START),
        Speech(lines.SHOW_WORD),
        Speech(lines.MIC_BUTTON),
    )


def next_word() -> tuple[Speech, ...]:
    """What Padi says before every word after the first."""
    return (Speech(lines.SHOW_WORD),)


def ending(first_try: Sequence[str], any_read: bool) -> tuple[Speech, ...]:
    """The words read on the first try, then the goodbye.

    any_read counts every correct reading, including those after help.
    """
    goodbye = Speech(lines.END_SOME_READ if any_read else lines.END_NONE_READ)
    if not first_try:
        return (goodbye,)
    words = (Speech(word, pause_after=PAUSE_BETWEEN_WORDS) for word in first_try)
    return (Speech(lines.SUMMARY[len(first_try)]), *words, goodbye)


def slow_help(word: str) -> tuple[Speech, ...]:
    """The slow word, then each part, then the word at normal speed."""
    parts = tuple(
        Speech(part, part=number, pause_after=PAUSE_BETWEEN_PARTS)
        for number, part in enumerate(split_word(word))
    )
    return (
        Speech(lines.SLOW_HELP),
        Speech(word, slow=True, pause_after=PAUSE_BETWEEN_PARTS),
        *parts,
        Speech(word),
        Speech(lines.THEIR_TURN),
    )


def everything_for(words: Sequence[str]) -> tuple[Speech, ...]:
    """All the audio a lesson could need, each piece once, so it is ready beforehand."""
    after_a_try = (lines.CORRECT, lines.FIRST_MISS, lines.COULD_NOT_HEAR, lines.THIRD_MISS)
    summaries = (lines.SUMMARY[count] for count in range(1, len(words) + 1))
    single_lines = (*after_a_try, *summaries, lines.END_SOME_READ, lines.END_NONE_READ)
    needed = [*opening(first_time=True), *(Speech(line) for line in single_lines)]
    for word in words:
        needed.extend(slow_help(word))
    # The same text at the same pace is the same audio, whichever part it lights up.
    return tuple({(speech.text, speech.slow): speech for speech in needed}.values())


def take_turn(word: str, verdict: Verdict, before: Progress) -> Turn:
    """Decide what Padi says next and whether the word is finished."""
    if verdict is Verdict.NOT_HEARD:
        now = Progress(before.misses, before.not_heard + 1)
        if now.not_heard >= MOST_NOT_HEARD:
            return Turn(now, Outcome.CHECK_MIC, (Speech(lines.THIRD_MISS),))
        return Turn(now, Outcome.TRY_AGAIN, (Speech(lines.COULD_NOT_HEAR),))

    # Padi heard something, so the "in a row" count starts again.
    if verdict is Verdict.CORRECT:
        return Turn(Progress(before.misses), Outcome.READ, (Speech(lines.CORRECT),))

    now = Progress(before.misses + 1)
    if now.misses >= MOST_MISSES:
        return Turn(now, Outcome.HARD, (Speech(lines.THIRD_MISS), Speech(word)))
    if now.misses == 2:
        return Turn(now, Outcome.TRY_AGAIN, slow_help(word))
    return Turn(now, Outcome.TRY_AGAIN, (Speech(lines.FIRST_MISS),))
