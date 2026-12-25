"""What happens after each try at one word. This is where misses are counted.

The browser sends back the counts it was given, so the server stores nothing.
"""

from dataclasses import dataclass
from enum import Enum

from backend import spoken_lines as lines
from backend.checker import Verdict
from backend.splitter import split_word

MOST_MISSES = 3
MOST_NOT_HEARD = 3  # in a row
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
    return (*ai_voice, Speech(lines.START), Speech(lines.SHOW_WORD))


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


def everything_for(word: str) -> tuple[Speech, ...]:
    """All the audio this word could need, so the browser can load it early."""
    single_lines = (lines.CORRECT, lines.FIRST_MISS, lines.COULD_NOT_HEAR, lines.THIRD_MISS)
    return (*(Speech(line) for line in single_lines), *slow_help(word))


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
