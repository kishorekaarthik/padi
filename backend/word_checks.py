"""Choose lesson words from a sign when there is no helper to check the spelling.

Document AI can misread a sign, so each word goes through two checks:
1. Spelling: Sarvam Prism says how likely it is that the word is spelt correctly.
2. Hearing: Bulbul says the word twice, and Saaras listens. The word is kept if Saaras
   hears the printed word at least once, or the same other form both times. That other
   form then counts as correct too, but only for that word. Otherwise a learner who
   reads it correctly would be marked wrong.
   If Prism likes something Saaras heard better than the printed word, the sign was
   probably misread, so the word is skipped. For example வேளூர், heard as வேலூர்.

They lower the risk but don't remove it (scripts/evaluate_word_checks.py).
"""

import random
import re
from collections.abc import Sequence
from concurrent.futures import ThreadPoolExecutor
from contextvars import copy_context
from dataclasses import dataclass

from backend.checker import normalise
from backend.sarvam.client import SarvamError
from backend.sarvam.speech_to_text import transcribe
from backend.sarvam.spelling import spelling_chances
from backend.sarvam.text_to_speech import NORMAL_PACE, speak
from backend.splitter import letters

LESSON_WORDS = 3
FEWEST_WORDS = 2  # with fewer, Padi only reads the sign aloud
MOST_TO_CHECK = 8  # enough to find three good words, without a long wait
# Chosen on 25 Dec to keep all 5 correct words of the one real sign we have tested, so it
# may not suit others. Check it again with more photos.
SPELT_CORRECTLY = 0.25
AT_ONCE = 3
TAMIL = re.compile(r"[\u0b80-\u0bff]{1,40}")


@dataclass(frozen=True)
class LessonWord:
    text: str
    also: str | None = None  # what Saaras hears both times, if never the printed form


def check_hearing(word: str) -> LessonWord | None:
    """Returns None if the word should be skipped, or could not be checked.

    The second audio is made fresh, so this is not the same clip sent twice.
    """
    printed = normalise(word)
    try:
        tries = [
            normalise(transcribe(speak(word, NORMAL_PACE, keep), "word.mp3", "audio/mpeg"))
            for keep in (True, False)
        ]
        same_other_form = tries[0] == tries[1] and TAMIL.fullmatch(tries[0])
        if printed not in tries and not same_other_form:
            return None
        others = [form for form in dict.fromkeys(tries) if form != printed and TAMIL.fullmatch(form)]
        if others:
            as_printed, *as_heard = spelling_chances([word, *others])
            if max(as_heard) > as_printed:
                return None
    except SarvamError:
        return None
    return LessonWord(word, None if printed in tries else tries[0])


def choose_words(on_sign: Sequence[str]) -> list[LessonWord]:
    """Up to three words that pass both checks, or none if fewer than two pass."""
    words = [word for word in dict.fromkeys(on_sign) if len(letters(word)) >= 2]
    if len(words) < FEWEST_WORDS:
        return []
    with ThreadPoolExecutor(AT_ONCE + 1) as pool:
        # copy_context tells the new threads who the visitor is, for the hourly limit.
        asked = pool.submit(copy_context().run, spelling_chances, words)
        hearing = {word: pool.submit(copy_context().run, check_hearing, word) for word in words}
        heard = {word: check.result() for word, check in hearing.items()}
        try:
            chances = dict(zip(words, asked.result(), strict=True))
        except SarvamError:
            return []
    passed = [word for word in words if heard[word] and chances[word] >= SPELT_CORRECTLY]
    if len(passed) < FEWEST_WORDS:
        return []
    surest = set(sorted(passed, key=lambda word: chances[word], reverse=True)[:LESSON_WORDS])
    return [heard[word] for word in in_new_order([word for word in words if word in surest])]


def in_new_order(words: list[str]) -> list[str]:
    """Never the order on the sign, so the learner can't just repeat what Padi read."""
    mixed = list(words)
    while len(set(words)) > 1 and mixed == words:
        random.shuffle(mixed)
    return mixed
