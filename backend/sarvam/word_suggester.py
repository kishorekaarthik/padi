"""Suggest words for the next lesson, only ever from Padi's own word list.

Python finds the listed words that share letters with the lesson. Sarvam 105B
then picks the most useful ones. It can't add words: left to write its own in our
tests, it made some up. The helper still approves every word.
"""

import re
import unicodedata
from functools import lru_cache
from pathlib import Path

from backend.credits import cost_of_105b
from backend.sarvam.client import call_with_retry, get_client, options
from backend.splitter import letters

MODEL = "sarvam-105b"
TIMEOUT_SECONDS = 30
MOST_TOKENS = 300
WORD_LIST = Path(__file__).resolve().parents[1] / "word_list.txt"
SHORTLIST_SIZE = 20
SMALLEST_SHARE = 0.5  # at least half of a word's letters must be from the lesson

INSTRUCTIONS = (
    "You help adults in Tamil Nadu practise reading Tamil. From the list you are given, "
    "pick the words that are most useful to read in daily life, such as on signs. Copy "
    "each word exactly. Reply with one word on each line and nothing else."
)


@lru_cache(maxsize=1)
def load_word_list() -> tuple[str, ...]:
    lines = WORD_LIST.read_text(encoding="utf-8").splitlines()
    words = (unicodedata.normalize("NFC", line.strip()) for line in lines)
    return tuple(word for word in words if word and not word.startswith("#"))


def find_candidates(practised: list[str], word_list: tuple[str, ...]) -> list[str]:
    """Return listed words that share letters with the lesson, best match first.

    A letter includes its vowel sign, so சே and ச count as different letters.
    """
    lesson = {unicodedata.normalize("NFC", word) for word in practised}
    known = {letter for word in lesson for letter in letters(word)}

    def share(word: str) -> float:
        parts = letters(word)
        return sum(letter in known for letter in parts) / len(parts)

    matches = [w for w in word_list if w not in lesson and share(w) >= SMALLEST_SHARE]
    return sorted(matches, key=share, reverse=True)[:SHORTLIST_SIZE]


def keep_listed(reply: str, candidates: list[str], count: int) -> list[str]:
    """Reject anything in the model's reply that is not one of the candidates."""
    found = re.findall(r"[\u0b80-\u0bff]+", unicodedata.normalize("NFC", reply))
    return [word for word in dict.fromkeys(found) if word in candidates][:count]


def suggest_words(practised: list[str], count: int = 5) -> list[str]:
    """Return up to `count` words from the list. It can be empty."""
    candidates = find_candidates(practised, load_word_list())
    if len(candidates) <= count:
        return candidates  # nothing to choose between, so don't spend credits

    asked = [
        {"role": "system", "content": INSTRUCTIONS},
        {"role": "user", "content": f"Pick {count} words from:\n" + "\n".join(candidates)},
    ]
    client = get_client()
    response = call_with_retry(
        "Sarvam 105B",
        lambda: client.chat.completions(
            model=MODEL,
            messages=asked,
            # None turns reasoning off. With "low" the model used 4,000 tokens on
            # thinking in our test and never gave an answer.
            reasoning_effort=None,
            max_tokens=MOST_TOKENS,
            request_options=options(TIMEOUT_SECONDS),
        ),
        cost=cost_of_105b(asked, MOST_TOKENS),
    )
    reply = response.choices[0].message.content if response.choices else ""
    return keep_listed(reply or "", candidates, count)
