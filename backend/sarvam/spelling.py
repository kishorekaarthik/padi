"""How likely is it that a word is spelt correctly? Sarvam Prism answers."""

from backend.sarvam.prism import chances

ABOUT = "Words read from a photo of a Tamil sign. Some may have been misread."


def spelling_chances(words: list[str]) -> list[float]:
    """The chance, from 0 to 1, that each word is spelt correctly. One request for all."""
    return chances(
        ABOUT,
        [
            f'Is "{word}" a correctly spelt Tamil word or a correctly '
            "spelt place name in Tamil Nadu?"
            for word in words
        ],
    )
