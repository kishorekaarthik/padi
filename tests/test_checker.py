import pytest

from backend.checker import Verdict, check


@pytest.mark.parametrize("heard", ["சேலம்", " சேலம் ", "சேலம்.", "சே லம்", "சேலம்?!", "சேலம்\u200c"])
def test_spaces_and_end_punctuation_are_ignored(heard: str) -> None:
    assert check(heard, "சேலம்") is Verdict.CORRECT


@pytest.mark.parametrize(
    ("heard", "printed"),
    [
        ("வீட்டில் இரு", "வீட்டிலிரு"),
        ("ஊரில் உள்ள", "ஊரிலுள்ள"),
        ("கடன் அட்டை", "கடனட்டை"),
        ("தமிழ் ஆசிரியர்", "தமிழாசிரியர்"),
    ],
)
def test_words_that_sound_joined_match(heard: str, printed: str) -> None:
    assert check(heard, printed) is Verdict.CORRECT
    assert check(printed, heard) is Verdict.CORRECT


def test_every_vowel_can_join() -> None:
    joined = ["ல", "லா", "லி", "லீ", "லு", "லூ", "லெ", "லே", "லை", "லொ", "லோ", "லௌ"]
    for vowel, letter in zip("அஆஇஈஉஊஎஏஐஒஓஔ", joined, strict=True):
        assert check("ல் " + vowel, letter) is Verdict.CORRECT


def test_joining_does_not_hide_a_mistake() -> None:
    assert check("வீட்டில் ஈரு", "வீட்டிலிரு") is Verdict.MISS
    assert check("வீட்டிள் இரு", "வீட்டிலிரு") is Verdict.MISS
    assert check("வீட்டில் கிரு", "வீட்டிலிரு") is Verdict.MISS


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
        ("சேல", "சேலம்"),
        ("பலனி", "பழனி"),
    ],
)
def test_different_words_are_misses(heard: str, printed: str) -> None:
    assert check(heard, printed) is Verdict.MISS


def test_only_listed_spellings_are_accepted() -> None:
    assert check("கோயம்புத்தூர்", "கோயமுத்தூர்", ["கோயம்புத்தூர்"]) is Verdict.CORRECT
    assert check("கோயம்புத்தூர்", "கோயமுத்தூர்") is Verdict.MISS


# What Saaras really wrote for our clips with voices mixed in, and how loud the background was.
LOUD, QUIET = -8, -45


@pytest.mark.parametrize(
    ("heard", "printed"),
    [
        ("படம்", "கரூர்"),
        ("அப்படியே", "தாம்பரம்"),
        ("பயங்கரமா இருக்கு", "திருச்சி"),
        ("கடலோரப் பகுதிகள்", "கடலூர்"),
        ("அறியாமல் படகில் உள்ள காளிகளின்", "ஈரோடு"),
    ],
)
def test_other_peoples_words_are_not_a_miss(heard: str, printed: str) -> None:
    assert check(heard, printed, background_db=LOUD) is Verdict.NOT_HEARD


@pytest.mark.parametrize("background", [LOUD, QUIET, None])
@pytest.mark.parametrize(("heard", "printed"), [("சேரம்", "சேலம்"), ("கடலார்.", "கடலூர்"), ("கார்", "கரூர்")])
def test_a_misreading_is_a_miss_in_any_place(heard: str, printed: str, background: float | None) -> None:
    assert check(heard, printed, background_db=background) is Verdict.MISS


@pytest.mark.parametrize("background", [QUIET, None])
def test_one_clear_wrong_word_is_a_miss(background: float | None) -> None:
    assert check("மதுரை", "சேலம்", background_db=background) is Verdict.MISS


def test_several_wrong_words() -> None:
    assert check("அது மதுரை", "சேலம்", background_db=QUIET) is Verdict.MISS  # nobody else was talking
    assert check("அது மதுரை", "சேலம்", background_db=None) is Verdict.NOT_HEARD


@pytest.mark.parametrize("background", [LOUD, QUIET, None])
def test_the_right_word_is_right_in_any_place(background: float | None) -> None:
    for heard in ("சேலம்", "சே லம்.", "சேலம், சேலம்."):
        assert check(heard, "சேலம்", background_db=background) is Verdict.CORRECT


@pytest.mark.parametrize("background", [LOUD, QUIET, None])
@pytest.mark.parametrize("heard", ["மதுரை சேலம்", "சேரம், சேலம்", "படம் சேலம் எப்படி"])
def test_the_right_word_among_others_is_neither_right_nor_a_miss(heard: str, background: float | None) -> None:
    """It could be a second guess, or somebody telling them the answer."""
    assert check(heard, "சேலம்", background_db=background) is Verdict.NOT_HEARD


def test_the_other_accepted_form_works_in_a_loud_place() -> None:
    assert check("விருத்தாச்சலம்", "விருத்தாசலம்", ["விருத்தாச்சலம்"], LOUD) is Verdict.CORRECT
