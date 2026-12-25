"""Sarvam 105B: suggest new words that use letters the learner has practised.

These are only suggestions. The helper checks and approves every word.
"""

import re
import unicodedata

from backend.sarvam.client import SarvamError, call_with_retry, get_client, options

MODEL = "sarvam-105b"
TIMEOUT_SECONDS = 30

INSTRUCTIONS = (
    "You help adults in Tamil Nadu practise reading Tamil. List common, correctly "
    "spelt, everyday Tamil words. Do not list people's names, medicines or the given "
    "words. Reply with one Tamil word on each line and nothing else."
)


def suggest_words(practised: list[str], count: int = 5) -> list[str]:
    """Return up to `count` new words. The list can be short or empty."""
    client = get_client()
    consonants = sorted({c for word in practised for c in word if unicodedata.category(c) == "Lo"})
    # In tests, long lists drifted into made-up words, so ask for a short one.
    request = (
        f"Known words: {', '.join(practised)}\n"
        f"Use only these letters, with any vowel signs from the known words: {' '.join(consonants)}\n"
        "Examples of the kind of word I want: கடல், மரம், படம்.\n"
        f"List {count * 3} short, real words."
    )
    response = call_with_retry(
        "Sarvam 105B",
        lambda: client.chat.completions(
            model=MODEL,
            messages=[
                {"role": "system", "content": INSTRUCTIONS},
                {"role": "user", "content": request},
            ],
            # None turns reasoning off. With "low" the model used 4,000 tokens on
            # thinking in our test and never gave an answer.
            reasoning_effort=None,
            max_tokens=500,
            request_options=options(TIMEOUT_SECONDS),
        ),
    )
    reply = response.choices[0].message.content if response.choices else None
    if not reply:
        raise SarvamError("Sarvam 105B: the model gave no answer.")
    return keep_known_letters(reply, practised)[:count]


def keep_known_letters(reply: str, practised: list[str]) -> list[str]:
    """Keep new words made only from practised letters and vowel signs.

    The model is asked to do this but doesn't always, so Python makes sure.
    """
    reply = unicodedata.normalize("NFC", reply)
    known = {unicodedata.normalize("NFC", word) for word in practised}
    known_characters = set("".join(known))
    lines = (line.strip(" \t\r-*.,0123456789") for line in reply.splitlines())
    whole_words = (line for line in lines if re.fullmatch(r"[\u0b80-\u0bff]{2,}", line))
    return [
        word
        for word in dict.fromkeys(whole_words)
        if word not in known and set(word) <= known_characters
    ]
