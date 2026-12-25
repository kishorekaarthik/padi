"""Sarvam Prism: how likely is it that a word is spelt correctly?

Prism answers yes or no questions with a probability. It writes no text, so it can't
make up a word or change a spelling.
"""

from backend.sarvam.client import SarvamError, call_with_retry, get_client, options

MODEL = "sarvam-prism"
PRODUCT = "Sarvam Prism"
TIMEOUT_SECONDS = 20
ABOUT = "Words read from a photo of a Tamil sign. Some may have been misread."


def spelling_chances(words: list[str]) -> list[float]:
    """The chance, from 0 to 1, that each word is spelt correctly. One request for all."""
    questions = {
        f"word_{number}": {
            "type": "noul",
            "instructions": f'Is "{word}" a correctly spelt Tamil word or a correctly '
            "spelt place name in Tamil Nadu?",
        }
        for number, word in enumerate(words)
    }
    response = call_with_retry(
        PRODUCT,
        lambda: get_client().decisions.create(
            model=MODEL,
            state=ABOUT,
            questions=questions,
            request_options=options(TIMEOUT_SECONDS),
        ),
    )
    try:
        return [response.answers[f"word_{number}"].noul for number in range(len(words))]
    except (KeyError, AttributeError, TypeError):
        raise SarvamError(f"{PRODUCT}: the answer could not be read.") from None
