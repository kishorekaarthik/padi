"""Decides whether the learner read the word correctly. No language model is used."""

import unicodedata
from collections.abc import Iterable
from enum import Enum

# Characters that take no space on screen, so nobody can see or hear them.
INVISIBLE = {"\u200b", "\u200c", "\u200d", "\ufeff"}


class Verdict(Enum):
    CORRECT = "correct"
    MISS = "miss"
    NOT_HEARD = "not heard"  # silence or an empty result, which is not a miss


def normalise(text: str) -> str:
    """Remove differences that are not reading mistakes.

    NFC matters for Tamil: ொ can be stored as one character or as two, and both
    look the same. Spaces and end punctuation are added by Saaras, not the reader.
    """
    text = unicodedata.normalize("NFC", text)
    text = "".join(c for c in text if not c.isspace() and c not in INVISIBLE)
    while text and unicodedata.category(text[-1]).startswith("P"):
        text = text[:-1]
    return text


def check(heard: str, printed: str, accepted: Iterable[str] = ()) -> Verdict:
    """Compare what Saaras heard with the printed word and its accepted spellings."""
    heard = normalise(heard)
    if not heard:
        return Verdict.NOT_HEARD
    targets = {normalise(word) for word in (printed, *accepted)}
    return Verdict.CORRECT if heard in targets else Verdict.MISS
