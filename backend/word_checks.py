"""Choose lesson words from a sign when there is no helper to check the spelling.

Document AI can misread a sign. A word is used only if it passes both checks:
1. Sarvam Prism thinks it is spelt correctly.
2. Bulbul says it, and Saaras hears exactly the printed word. This also leaves out
   words that Saaras would mark wrong when the learner reads them correctly.

They lower the risk but don't remove it. In our test, 4 of 40 misspelt words still
passed both, and 3 of 40 correct words were skipped (scripts/evaluate_word_checks.py).
"""

import random
from collections.abc import Sequence
from concurrent.futures import ThreadPoolExecutor

from backend.checker import Verdict, check
from backend.sarvam.client import SarvamError
from backend.sarvam.speech_to_text import transcribe
from backend.sarvam.spelling import spelling_chances
from backend.sarvam.text_to_speech import speak
from backend.splitter import letters

LESSON_WORDS = 3
FEWEST_WORDS = 2  # with fewer, Padi only reads the sign aloud
MOST_TO_CHECK = 8  # enough to find three good words, without a long wait
SPELT_CORRECTLY = 0.5  # set before the test, not to fit its results
AT_ONCE = 3


def sounds_right(word: str) -> bool:
    """Bulbul says the word. Does Saaras hear the printed word?"""
    try:
        heard = transcribe(speak(word), "word.mp3", "audio/mpeg")
    except SarvamError:
        return False  # not checked, so not used
    return check(heard, word) is Verdict.CORRECT


def choose_words(on_sign: Sequence[str]) -> list[str]:
    """Up to three words that pass both checks, or none if fewer than two pass."""
    words = [word for word in dict.fromkeys(on_sign) if len(letters(word)) >= 2]
    if len(words) < FEWEST_WORDS:
        return []
    with ThreadPoolExecutor(AT_ONCE + 1) as pool:
        asked = pool.submit(spelling_chances, words)
        heard = dict(zip(words, pool.map(sounds_right, words), strict=True))
        try:
            chances = dict(zip(words, asked.result(), strict=True))
        except SarvamError:
            return []
    passed = [word for word in words if heard[word] and chances[word] >= SPELT_CORRECTLY]
    if len(passed) < FEWEST_WORDS:
        return []
    surest = set(sorted(passed, key=lambda word: chances[word], reverse=True)[:LESSON_WORDS])
    return in_new_order([word for word in words if word in surest])


def in_new_order(words: list[str]) -> list[str]:
    """Never the order on the sign, so the learner can't just repeat what Padi read."""
    mixed = list(words)
    while len(set(words)) > 1 and mixed == words:
        random.shuffle(mixed)
    return mixed
