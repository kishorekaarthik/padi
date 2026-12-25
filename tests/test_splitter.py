import pytest

from backend.splitter import split_word


@pytest.mark.parametrize(
    ("word", "parts"),
    [
        # The three examples I approved.
        ("சேலம்", ["சே", "லம்"]),
        ("சிதம்பரம்", ["சி", "தம்", "ப", "ரம்"]),
        ("விருத்தாசலம்", ["வி", "ருத்", "தா", "ச", "லம்"]),
        # Other shapes a sign can have.
        ("ஈரோடு", ["ஈ", "ரோ", "டு"]),
        ("ஸ்ரீ", ["ஸ்ரீ"]),
        ("அஃது", ["அஃ", "து"]),
        ("பால் கடை", ["பால்", "க", "டை"]),
        ("", []),
    ],
)
def test_split_word(word: str, parts: list[str]) -> None:
    assert split_word(word) == parts


def test_two_part_vowel_sign_stays_with_its_letter() -> None:
    assert split_word("க\u0bc7\u0bbeவை") == ["கோ", "வை"]
