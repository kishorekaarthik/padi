"""What Padi says in a lesson, and what happens after each try. Misses are counted here.

The browser sends back the counts it was given, so the server stores nothing.
"""

from collections.abc import Sequence
from dataclasses import dataclass
from enum import Enum

from backend import spoken_lines as lines
from backend.checker import Verdict
from backend.splitter import split_word

MOST_MISSES = 2
TOO_NOISY_AFTER = 2  # not heard, in a row
MOST_NOT_HEARD = 3  # in a row
MOST_WORDS = 5  # in one lesson
PAUSE_BETWEEN_WORDS = 0.6  # seconds, when the words are read out at the end
PAUSE_BETWEEN_PARTS = 0.5  # seconds
PAUSE_BETWEEN_LINES = 0.4  # seconds, when a sign is read aloud


class Outcome(Enum):
    TRY_AGAIN = "try again"
    READ = "read"
    CHECK_MIC = "check mic"  # never heard, which is not the learner's fault
    UNSURE = "unsure"  # missed twice, but Saaras may have heard it wrongly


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
        "in_the_frame": (Speech(lines.IN_THE_FRAME),),
        "camera_blocked": (Speech(lines.CAMERA_BLOCKED), Speech(lines.FROM_PHONE, at_button=True)),
        "hear_only": (Speech(lines.HEAR_ONLY, at_button=True),),
        "looking": (Speech(lines.LOOKING),),
        "no_words": (Speech(lines.NO_WORDS),),
        "not_sure": (Speech(lines.NOT_SURE),),
        "some_missing": (Speech(lines.SOME_MISSING),),
        "ask_conductor": (Speech(lines.ASK_CONDUCTOR),),
        "unread_bus": (Speech(lines.CANNOT_READ), Speech(lines.ASK_CONDUCTOR)),
        "sign_says": (Speech(lines.SIGN_SAYS),),
        "danger": (Speech(lines.DANGER), Speech(lines.DANGER_PLACE)),
        "ask_meaning": (Speech(lines.ASK_MEANING),),
        "offer": (Speech(lines.OFFER, at_button=True),),
        "no_lesson": (Speech(lines.NO_LESSON),),
        "goodbye_buttons": (Speech(lines.GOODBYE_BUTTONS, at_button=True),),
        "you_know": (Speech(lines.YOU_KNOW_THIS, at_button=True),),
        "show_word": (Speech(lines.SHOW_WORD), MIC_BUTTON),
        "correct": (Speech(lines.CORRECT),),
        "seen_before": (Speech(lines.SEEN_BEFORE),),
        "welcome_back": (Speech(lines.WELCOME_BACK),),
        "read_well": (Speech(lines.END_SOME_READ),),
        "offline": (Speech(lines.NO_INTERNET, at_button=True),),
        "other": (Speech(lines.OTHER_ERROR, at_button=True),),
        "limit_today": (Speech(lines.LIMIT_TODAY),),
        "limit_hour": (Speech(lines.LIMIT_HOUR),),
    }


def read_sign(sign_lines: Sequence[str], warning: str | None = None) -> tuple[Speech, ...]:
    """Every line of the sign, in order. If there is a warning, it comes first.

    part says which line to light up. The warning has none.
    """
    read = tuple(
        Speech(line, part=number, pause_after=PAUSE_BETWEEN_LINES)
        for number, line in enumerate(sign_lines)
    )
    return (Speech(warning), *read) if warning else read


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
    )


def everything_for(words: Sequence[str]) -> tuple[Speech, ...]:
    """All the audio a lesson could need, each piece once, so it is ready beforehand."""
    after_a_try = (lines.CORRECT, lines.FIRST_MISS, lines.COULD_NOT_HEAR, lines.TOO_NOISY, lines.THIRD_MISS)
    summaries = (lines.SUMMARY[count] for count in range(1, len(words) + 1))
    errors = (lines.NO_INTERNET, lines.OTHER_ERROR, lines.MIC_BLOCKED, lines.LIMIT_TODAY, lines.LIMIT_HOUR)
    single_lines = (*after_a_try, *summaries, lines.END_SOME_READ, lines.END_NONE_READ, *errors)
    needed = [*opening(first_time=True), *(Speech(line) for line in single_lines)]
    for word in words:
        needed.extend(slow_help(word))
    # The same text at the same pace is the same audio, whichever part it lights up.
    return tuple({(speech.text, speech.slow): speech for speech in needed}.values())


def no_answer(before: Progress) -> Turn:
    """Sarvam didn't answer in time. That isn't the learner's fault, so no count changes."""
    return Turn(before, Outcome.TRY_AGAIN, (Speech(lines.COULD_NOT_HEAR),))


def take_turn(word: str, verdict: Verdict, before: Progress) -> Turn:
    """Decide what Padi says next and whether the word is finished."""
    if verdict is Verdict.NOT_HEARD:
        now = Progress(before.misses, before.not_heard + 1)
        if now.not_heard >= MOST_NOT_HEARD:
            return Turn(now, Outcome.CHECK_MIC, (Speech(lines.THIRD_MISS),))
        line = lines.TOO_NOISY if now.not_heard >= TOO_NOISY_AFTER else lines.COULD_NOT_HEAR
        return Turn(now, Outcome.TRY_AGAIN, (Speech(line),))

    # Padi heard something, so the "in a row" count starts again.
    if verdict is Verdict.CORRECT:
        return Turn(Progress(before.misses), Outcome.READ, (Speech(lines.CORRECT),))

    now = Progress(before.misses + 1)
    if now.misses >= MOST_MISSES:
        return Turn(now, Outcome.UNSURE, slow_help(word))
    return Turn(now, Outcome.TRY_AGAIN, (Speech(lines.FIRST_MISS),))
