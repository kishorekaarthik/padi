import pytest

from backend.checker import Verdict, check


@pytest.mark.parametrize("heard", ["சேலம்", " சேலம் ", "சேலம்.", "சே லம்", "சேலம்?!", "சேலம்\u200c"])
def test_spaces_and_end_punctuation_are_ignored(heard: str) -> None:
    assert check(heard, "சேலம்") is Verdict.CORRECT


def test_two_ways_of_storing_the_same_letter_match() -> None:
    one_character = "க\u0bca"
    two_characters = "க\u0bc6\u0bbe"
    assert one_character != two_characters
    assert check(two_characters, one_character) is Verdict.CORRECT


@pytest.mark.parametrize("heard", ["", "   ", ".", "\u200b"])
def test_nothing_heard_is_not_a_miss(heard: str) -> None:
    assert check(heard, "சேலம்") is Verdict.NOT_HEARD


@pytest.mark.parametrize(
    ("heard", "printed"),
    [
        ("வில்லம்பூரம்", "விழுப்புரம்"),
        ("விருத்தாச்சலம்", "விருத்தாசலம்"),
        ("சேலம் சேலம்", "சேலம்"),
        ("சேல", "சேலம்"),
        ("பலனி", "பழனி"),
    ],
)
def test_different_words_are_misses(heard: str, printed: str) -> None:
    assert check(heard, printed) is Verdict.MISS


def test_only_listed_spellings_are_accepted() -> None:
    assert check("கோயம்புத்தூர்", "கோயமுத்தூர்", ["கோயம்புத்தூர்"]) is Verdict.CORRECT
    assert check("கோயம்புத்தூர்", "கோயமுத்தூர்") is Verdict.MISS
