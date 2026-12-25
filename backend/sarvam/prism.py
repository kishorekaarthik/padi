"""Sarvam Prism: yes or no questions, answered with a probability.

It writes no text, so it can't make up a word or a sentence.
"""

from collections.abc import Sequence

from backend.credits import PER_TOKEN_PRISM, most_tokens
from backend.sarvam.client import SarvamError, call_with_retry, get_client, options

MODEL = "sarvam-prism"
PRODUCT = "Sarvam Prism"
TIMEOUT_SECONDS = 20


def chances(about: str | dict[str, str], questions: Sequence[str]) -> list[float]:
    """The chance, from 0 to 1, that each answer is yes. One request for all."""
    asked = {
        f"question_{number}": {"type": "noul", "instructions": question}
        for number, question in enumerate(questions)
    }
    tokens = most_tokens(str(about)) + sum(map(most_tokens, questions))
    response = call_with_retry(
        PRODUCT,
        lambda: get_client().decisions.create(
            model=MODEL,
            state=about,
            questions=asked,
            request_options=options(TIMEOUT_SECONDS),
        ),
        cost=tokens * PER_TOKEN_PRISM,
    )
    try:
        return [response.answers[name].noul for name in asked]
    except (KeyError, AttributeError, TypeError):
        raise SarvamError(f"{PRODUCT}: the answer could not be read.") from None
