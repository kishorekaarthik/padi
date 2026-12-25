"""The helper reads each picked word aloud before the lesson.

This finds words that Saaras can't hear well, so the learner is never told that
a correct reading was wrong. The browser sends the count back, as in the lesson.
"""

from enum import Enum

from backend.checker import Verdict

MOST_TRIES = 2


class Result(Enum):
    WORKS = "works"
    TRY_AGAIN = "try again"
    LEAVE_OUT = "leave out"
    NOT_HEARD = "not heard"  # a quiet or empty clip, which is not a try


def check_reading(verdict: Verdict, misses: int) -> tuple[int, Result]:
    """Return the new number of misses and what to do with the word."""
    if verdict is Verdict.NOT_HEARD:
        return misses, Result.NOT_HEARD
    if verdict is Verdict.CORRECT:
        return misses, Result.WORKS
    misses += 1
    return misses, Result.LEAVE_OUT if misses >= MOST_TRIES else Result.TRY_AGAIN
