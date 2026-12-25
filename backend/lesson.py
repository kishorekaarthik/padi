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
MOST_MISSES_UNCHECKED = 2  # for a word the helper skipped, which Saaras may hear wrongly
MOST_NOT_HEARD = 3  # in a row
MOST_WORDS = 5  # in one lesson
PAUSE_BETWEEN_WORDS = 0.6  # seconds, when the words are read out at the end
PAUSE_BETWEEN_PARTS = 0.5  # seconds
PAUSE_BETWEEN_LINES = 0.4  # seconds, when a sign is read aloud


class Outcome(Enum):
    TRY_AGAIN = "try again"
    READ = "read"
    HARD = "hard"  # missed three times, so it comes back first next time
    CHECK_MIC = "check mic"  # never heard, which is not the learner's fault
    UNSURE = "unsure"  # missed, but the helper skipped the check, so Saaras may be wrong


@dataclass(frozen=True)
class Speech:
    """One thing for Padi to say."""

    text: str
    slow: bool = False
    part: int | None = None  # which part of the word, or line of the sign, to light up
    pause_after: float = 0.0  # seconds
    at_button: bool = False  # Kala akka points at the mic button


@dataclass(frozen=True)
class Progress:
    misses: int = 0
    not_heard: int = 0  # in a row


@dataclass(frozen=True)
class Turn:
    progress: Progress
    outcome: Outcome
    say: tuple[Speech, ...]


MIC_BUTTON = Speech(lines.MIC_BUTTON, at_button=True)


def opening(first_time: bool) -> tuple[Speech, ...]:
    """What Padi says before the first try. New users are told the voice is AI."""
    ai_voice = (Speech(lines.AI_VOICE),) if first_time else ()
    return (
        *ai_voice,
        Speech(lines.START),
        Speech(lines.SHOW_WORD),
        MIC_BUTTON,
    )


def reminder() -> tuple[Speech, ...]:
    """What Padi says when the learner has been quiet for a while."""
    return (MIC_BUTTON,)


def photo_guide() -> dict[str, tuple[Speech, ...]]:
    """What Padi says in photo lessons, apart from the words on the sign and the lesson."""
    return {
        "ai_voice": (Speech(lines.AI_VOICE),),
        "no_cards": (Speech(lines.NO_CARDS),),
        "take_photo": (Speech(lines.TAKE_PHOTO, at_button=True),),
        "looking": (Speech(lines.LOOKING),),
        "no_words": (Speech(lines.NO_WORDS, at_button=True),),
        "sign_says": (Speech(lines.SIGN_SAYS),),
        "danger": (Speech(lines.DANGER), Speech(lines.DANGER_PLACE)),
        "ask_meaning": (Speech(lines.ASK_MEANING),),
        "offer": (Speech(lines.OFFER, at_button=True),),
        "no_lesson": (Speech(lines.NO_LESSON),),
        "goodbye_buttons": (Speech(lines.GOODBYE_BUTTONS, at_button=True),),
        "offline": (Speech(lines.NO_INTERNET, at_button=True),),
        "other": (Speech(lines.OTHER_ERROR, at_button=True),),
        "limit_today": (Speech(lines.LIMIT_TODAY),),
        "limit_hour": (Speech(lines.LIMIT_HOUR),),
    }


def read_sign(sign_lines: Sequence[str], warning: str | None = None) -> tuple[Speech, ...]:
    """Every line of the sign, in order, then the warning if there is one.

    part says which line to light up.
    """
    read = tuple(
        Speech(line, part=number, pause_after=PAUSE_BETWEEN_LINES)
        for number, line in enumerate(sign_lines)
    )
    return (*read, Speech(warning)) if warning else read


def next_word() -> tuple[Speech, ...]:
    """What Padi says before every word after the first."""
    return (Speech(lines.SHOW_WORD),)


def goodbye(any_read: bool) -> tuple[Speech, ...]:
    return (Speech(lines.END_SOME_READ if any_read else lines.END_NONE_READ),)


def ending(first_try: Sequence[str], any_read: bool) -> tuple[Speech, ...]:
    """The words read on the first try, then the goodbye.

    any_read counts every correct reading, including those after help.
    """
    if not first_try:
        return goodbye(any_read)
    words = (Speech(word, pause_after=PAUSE_BETWEEN_WORDS) for word in first_try)
    return (Speech(lines.SUMMARY[len(first_try)]), *words, *goodbye(any_read))


def slow_help(word: str, try_again: bool = True) -> tuple[Speech, ...]:
    """The slow word, then each part, then the word at normal speed."""
    their_turn = (Speech(lines.THEIR_TURN),) if try_again else ()
    parts = tuple(
        Speech(part, part=number, pause_after=PAUSE_BETWEEN_PARTS)
        for number, part in enumerate(split_word(word))
    )
    return (
        Speech(lines.SLOW_HELP),
        Speech(word, slow=True, pause_after=PAUSE_BETWEEN_PARTS),
        *parts,
        Speech(word),
        *their_turn,
    )


def everything_for(words: Sequence[str]) -> tuple[Speech, ...]:
    """All the audio a lesson could need, each piece once, so it is ready beforehand."""
    after_a_try = (lines.CORRECT, lines.FIRST_MISS, lines.COULD_NOT_HEAR, lines.THIRD_MISS)
    summaries = (lines.SUMMARY[count] for count in range(1, len(words) + 1))
    errors = (lines.NO_INTERNET, lines.OTHER_ERROR, lines.LIMIT_TODAY, lines.LIMIT_HOUR)
    single_lines = (*after_a_try, *summaries, lines.END_SOME_READ, lines.END_NONE_READ, *errors)
    needed = [*opening(first_time=True), *(Speech(line) for line in single_lines)]
    for word in words:
        needed.extend(slow_help(word))
    # The same text at the same pace is the same audio, whichever part it lights up.
    return tuple({(speech.text, speech.slow): speech for speech in needed}.values())


def take_turn(word: str, verdict: Verdict, before: Progress, checked: bool = True) -> Turn:
    """Decide what Padi says next and whether the word is finished.

    checked is False if the helper skipped reading this word aloud.
    """
    if verdict is Verdict.NOT_HEARD:
        now = Progress(before.misses, before.not_heard + 1)
        if now.not_heard >= MOST_NOT_HEARD:
            return Turn(now, Outcome.CHECK_MIC, (Speech(lines.THIRD_MISS),))
        return Turn(now, Outcome.TRY_AGAIN, (Speech(lines.COULD_NOT_HEAR),))

    # Padi heard something, so the "in a row" count starts again.
    if verdict is Verdict.CORRECT:
        return Turn(Progress(before.misses), Outcome.READ, (Speech(lines.CORRECT),))

    now = Progress(before.misses + 1)
    if not checked and now.misses >= MOST_MISSES_UNCHECKED:
        return Turn(now, Outcome.UNSURE, slow_help(word, try_again=False))
    if now.misses >= MOST_MISSES:
        return Turn(now, Outcome.HARD, (Speech(lines.THIRD_MISS), Speech(word)))
    if now.misses == 2:
        return Turn(now, Outcome.TRY_AGAIN, slow_help(word))
    return Turn(now, Outcome.TRY_AGAIN, (Speech(lines.FIRST_MISS),))
