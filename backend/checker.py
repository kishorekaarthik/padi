"""Decides whether the learner read the word correctly. No language model is used.

When people talk nearby, Saaras writes down their words instead of the learner's: படம் for கரூர்.
The text alone can't show whose words they are, so the browser also measures how loud the
background is. In a quiet place, every wrong word is a mistake. In a loud one, only a word that is
close to the printed one is, because the rest may be somebody else's. That is "couldn't hear".
"""

import unicodedata
from collections.abc import Iterable
from enum import Enum

# Characters that take no space on screen, so nobody can see or hear them.
INVISIBLE = {"\u200b", "\u200c", "\u200d", "\ufeff"}

PULLI = "்"
# Each full vowel, and the sign it becomes after a consonant. அ has no sign.
VOWEL_SIGNS = {
    "அ": "", "ஆ": "ா", "இ": "ி", "ஈ": "ீ", "உ": "ு", "ஊ": "ூ",
    "எ": "ெ", "ஏ": "ே", "ஐ": "ை", "ஒ": "ொ", "ஓ": "ோ", "ஔ": "ௌ",
}


# How far the quietest parts of a clip are below its word, in dB (clip.ts). In our 30 quiet clips it
# was -38 or lower. With voices mixed in, it was -18 or higher.
LOUD_BACKGROUND_DB = -20
# The share of letters and signs that may differ in a misreading, such as கார் for கரூர்.
MOST_DIFFERENT = 0.5


class Verdict(Enum):
    CORRECT = "correct"
    MISS = "miss"
    NOT_HEARD = "not heard"  # silence, or perhaps other people's words. Not a miss


def join_letters(text: str) -> str:
    """Join a consonant with pulli and the full vowel after it: ல் + இ = லி.

    They sound the same. Saaras writes வீட்டிலிரு as வீட்டில் இரு, which is not a mistake.
    """
    for vowel, sign in VOWEL_SIGNS.items():
        text = text.replace(PULLI + vowel, sign)
    return text


def normalise(text: str) -> str:
    """Remove differences that are not reading mistakes.

    NFC matters for Tamil: ொ can be stored as one character or as two, and both
    look the same. Spaces and end punctuation are added by Saaras, not the reader.
    """
    text = unicodedata.normalize("NFC", text)
    text = "".join(c for c in text if not c.isspace() and c not in INVISIBLE)
    while text and unicodedata.category(text[-1]).startswith("P"):
        text = text[:-1]
    return join_letters(text)


def is_close(heard: str, target: str) -> bool:
    """Whether heard could be a misreading of target, counted in letters and signs (edit distance)."""
    row = list(range(len(target) + 1))
    for i, one in enumerate(heard, start=1):
        before, row = row, [i]
        for j, other in enumerate(target, start=1):
            row.append(min(before[j] + 1, row[j - 1] + 1, before[j - 1] + (one != other)))
    return row[-1] <= MOST_DIFFERENT * max(len(heard), len(target))


def check(
    heard: str, printed: str, accepted: Iterable[str] = (), background_db: float | None = None
) -> Verdict:
    """Compare what Saaras heard with the printed word and its accepted spellings.

    background_db is None if the browser couldn't measure it. Then one wrong word is a mistake, and
    several words that aren't like the printed one are not.
    """
    words = heard.split()
    heard = normalise(heard)
    if not heard:
        return Verdict.NOT_HEARD
    targets = {normalise(word) for word in (printed, *accepted)}
    each = {normalise(word) for word in words}
    if heard in targets or each <= targets:  # each: they said it twice
        return Verdict.CORRECT
    if each & targets:
        # The right word among others. It could be a second guess, or someone nearby telling them
        # the answer, so it is not right. It is not a mistake either.
        return Verdict.NOT_HEARD
    quiet = background_db is not None and background_db < LOUD_BACKGROUND_DB
    one_word = len(words) == 1
    if quiet or (background_db is None and one_word):
        return Verdict.MISS
    return Verdict.MISS if any(is_close(heard, target) for target in targets) else Verdict.NOT_HEARD
