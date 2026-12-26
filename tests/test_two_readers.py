"""Document AI and gemma4 together, with both replaced by stand-ins."""

import time
from types import SimpleNamespace

import pytest
from fastapi.testclient import TestClient

from backend import credits, lesson, main, two_readers
from backend import spoken_lines as lines
from backend.sarvam import image_reader
from backend.sarvam.document_reader import Block
from backend.sarvam.errors import LimitReached, SarvamError
from backend.two_readers import SAYS_NO, SAYS_NO_IN_ENGLISH

api = TestClient(main.app)
JPEG = b"\xff\xd8\xff" + b"picture"
WHOLE = (0.0, 0.0, 1.0, 1.0)
COMPANY = "அரசு போக்குவரத்துக்கழகம் - விழுப்புரம்"


@pytest.fixture
def look(monkeypatch: pytest.MonkeyPatch):
    """What the page gets. hidden means that Document AI took the photo for a picture."""
    monkeypatch.setenv("TWO_READERS", "")

    def photo(document_ai: str | list[Block], gemma: str | Exception, hidden: bool = False) -> dict:
        blocks = document_ai if isinstance(document_ai, list) else [Block(document_ai, WHOLE, hidden)]

        def copy(*_: object) -> str:
            if isinstance(gemma, Exception):
                raise gemma
            return gemma

        monkeypatch.setattr(main, "read_photo", lambda *_: blocks)
        monkeypatch.setattr(main, "copy_text", copy)
        response = api.post("/api/photo", content=JPEG)
        assert response.status_code == 200
        return response.json()

    return photo


def read(sign: dict) -> list[str]:
    return [line["text"] for line in sign["lines"]]


# 1. The switch

def test_the_switch_turns_the_second_reader_off(look, monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("TWO_READERS", "off")
    sign = look("சேலம்\nகடலூர்", AssertionError("gemma4 was asked"))
    assert (read(sign), sign["partial"]) == (["சேலம்", "கடலூர்"], False)


# 2. Speed

def test_both_are_asked_at_the_same_time() -> None:
    def slow(answer: str) -> str:
        time.sleep(0.3)
        return answer

    start = time.monotonic()
    assert two_readers.read_both(lambda: slow("one"), lambda: slow("two")) == ("one", "two")
    assert time.monotonic() - start < 0.55


def test_padi_does_not_wait_for_a_slow_second_reader(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(two_readers, "WAIT_SECONDS", 0.1)
    start = time.monotonic()
    assert two_readers.read_both(lambda: "one", lambda: time.sleep(1) or "two") == ("one", None)
    assert time.monotonic() - start < 0.6


@pytest.mark.parametrize("problem", [SarvamError("down"), LimitReached("today"), ValueError("odd answer")])
def test_without_the_second_reader_everything_is_as_before(look, problem: Exception) -> None:
    sign = look("சேலம்\nகடலூர்", problem)
    assert (read(sign), sign["words"], sign["partial"]) == (["சேலம்", "கடலூர்"], ["சேலம்", "கடலூர்"], False)
    hidden = look("சேலம்", problem, hidden=True)
    assert (read(hidden), hidden["picture"]) == ([], list(WHOLE))  # the second look, as before


def test_a_problem_with_document_ai_is_still_reported(monkeypatch: pytest.MonkeyPatch) -> None:
    def fail(*_: object) -> None:
        raise SarvamError("down")

    monkeypatch.setenv("TWO_READERS", "on")
    monkeypatch.setattr(main, "read_photo", fail)
    monkeypatch.setattr(main, "copy_text", lambda *_: "சேலம்")
    assert api.post("/api/photo", content=JPEG).status_code == 502


def test_gemma4_is_asked_once_and_paid_for(monkeypatch: pytest.MonkeyPatch) -> None:
    sent: list[dict] = []
    answer = SimpleNamespace(choices=[SimpleNamespace(message=SimpleNamespace(content="NONE"))])
    chat = SimpleNamespace(completions_v2=lambda **settings: sent.append(settings) or answer)
    monkeypatch.setattr(image_reader, "get_client", lambda: SimpleNamespace(chat=chat))
    assert image_reader.copy_text(JPEG, "image/jpeg") == ""
    assert (len(sent), sent[0]["model"]) == (1, "gemma4")
    assert sent[0]["messages"][0]["content"][1]["image_url"]["url"].startswith("data:image/jpeg;base64,")
    assert credits.used_today() == pytest.approx(credits.PHOTO_COPIED)


# What both saw

def test_only_words_that_both_saw_are_read(look) -> None:
    sign = look("ஸ்ரீபாலாஜி\nபேன்சி ஸ்டோர் & ஜெராக்ஸ்", "ஸ்ரீ பாலாஜி\nபென்சில் ஸ்டோர் & ஜெராக்ஸ்")
    assert read(sign) == ["ஸ்ரீ பாலாஜி", "ஸ்டோர் ஜெராக்ஸ்"]  # spaces may differ, letters may not


def test_hidden_text_counts_but_is_never_read_alone(look) -> None:
    sign = look("மாதவரம்\nதஞ்சாவூர்", "மாதவரம்", hidden=True)
    assert (read(sign), sign["partial"]) == (["மாதவரம்"], True)
    invented = look("ஒரு தெரு", "ஆரோக்கியம் காப்போம்", hidden=True)
    assert (read(invented), invented["words"], invented["picture"]) == ([], [], list(WHOLE))


def test_only_what_a_description_quotes_is_on_the_sign(look) -> None:
    described = 'இந்த படம் ஒரு தெருவை காட்டுகிறது. அதில் "கடலூர்" என்று உள்ளது. வேறு எழுத்து இல்லை.'
    sign = look(described, "கடலூர்", hidden=True)
    assert (read(sign), sign["partial"]) == (["கடலூர்"], True)  # it may have left out words
    assert read(look(described, "தெருவை", hidden=True)) == []


def test_initials_are_read_whole_or_not_at_all(look) -> None:
    assert read(look("டாக்டர் எம்.ஜி.ஆர்", "டாக்டர் எம்.ஜி.ஆர்")) == ["டாக்டர் எம்ஜிஆர்"]
    assert read(look("டாக்டர் எம்.ஜி.ஆர்", "டாக்டர் எம்.ஜே.ஆர்")) == ["டாக்டர்"]


def test_numbers_must_be_exactly_the_same(look) -> None:
    assert read(look("கடை 3 10", "கடை 310")) == ["கடை"]
    for other in ("100டி", "100மீ"):  # மீ means nothing without its number, which Padi can't read
        sign = look("பள்ளி 100மீ", f"பள்ளி {other}")
        assert (read(sign), sign["partial"]) == (["பள்ளி"], True)


# 3. Danger

@pytest.mark.parametrize(("ours", "theirs"), [("ஆபத்து", ""), ("", "ஆபத்து"), ("சேலம்", "மின்சாரம் தொடாதே"), ("சேலம்", "DANGER")])
@pytest.mark.parametrize("hidden", [False, True])
def test_a_danger_word_that_only_one_reader_saw_is_enough(look, ours: str, theirs: str, hidden: bool) -> None:
    sign = look(ours, theirs, hidden)
    assert (sign["danger"], sign["words"], sign["picture"]) == (True, [], None)
    assert (sign["say"][0]["text"], sign["say"][0]["part"]) == (lines.DANGER, None)


def test_the_stronger_of_two_warnings_is_given(look) -> None:
    for sign in (look("ஆழமான பகுதி", "மின்சாரம்"), look("மின்சாரம்", "ஆழமான பகுதி")):
        assert sign["say"][0]["text"] == lines.DANGER
    assert look("ஆழமான பகுதி", "ஆழமான பகுதி")["say"][0]["text"] == lines.DANGER_PLACE


# 4. Words for "no"

@pytest.mark.parametrize(
    ("ours", "theirs"),
    [
        ("உள்ளே நுழையக் கூடாது", "உள்ளே நுழைய"),  # do not enter, and one reader misses "not"
        ("உள்ளே நுழையாதீர்", "உள்ளே நுழையவும்"),
        ("உள்ளே நுழையாதே", "உள்ளே நுழைய"),
        ("அனுமதி இல்லை", "அனுமதி"),
        ("வண்டி நிறுத்த தடை", "வண்டி நிறுத்த"),
        ("வண்டி நிறுத்த வேண்டாம்", "வண்டி நிறுத்த வேண்டும்"),
        ("நுழையக் கூடாது\nபூ பறிக்கக் கூடாது", "நுழையக் கூடாது\nபூ பறிக்க"),  # only one of the two is missed
        ("வண்டி நிறுத்த\nNO PARKING", "வண்டி நிறுத்த"),  # both missed the Tamil word
    ],
)
@pytest.mark.parametrize("hidden", [False, True])
def test_if_they_disagree_on_a_no_word_nothing_is_read(look, ours: str, theirs: str, hidden: bool) -> None:
    for sign in (look(ours, theirs, hidden), look(theirs, ours, hidden)):
        assert (read(sign), sign["say"], sign["words"], sign["danger"]) == ([], [], [], False)
        assert sign["picture"] is None  # a second look could miss the word again


def test_a_no_word_that_both_saw_is_read(look) -> None:
    for text in ("உள்ளே நுழையக் கூடாது", "புகை பிடிக்காதீர்\nNO SMOKING", "அனுமதி இல்லை"):
        assert " ".join(read(look(text, text))) == text.split("\n")[0]
    assert read(look("நுழையக்கூடாது", "நுழையக் கூடாது")) == ["நுழையக் கூடாது"]


def test_if_they_disagree_on_a_no_word_a_warning_is_still_given(look) -> None:
    sign = look("மின்சாரம் தொடாதே", "மின்சாரம் தொட")
    assert (sign["danger"], read(sign)) == (True, [])


def test_which_words_mean_no() -> None:
    for word in "கூடாது தடை தடைசெய்யப்பட்டுள்ளது இல்லை இல்லாமல் வேண்டாம் அல்ல நுழையாதே நுழையாதீர் நுழையாதீர்கள் நிறுத்தாதீங்க".split():
        assert SAYS_NO.search(word), word
    for word in "வேகத்தடை அல்லது இல்லம் வேண்டும் காது மாதவரம் கடை கூடம் நுழையவும்".split():
        assert not SAYS_NO.search(word), word
    for text in ("NO ENTRY", "Do not enter", "Parking prohibited", "don't"):
        assert SAYS_NO_IN_ENGLISH.search(text), text
    for text in ("No. 5, Main Road", "Phone No: 98765", "NOKIA", "north"):
        assert not SAYS_NO_IN_ENGLISH.search(text), text


# 5. Missing words

def test_padi_knows_when_she_read_only_a_part(look) -> None:
    assert look("சேலம் கடலூர்", "சேலம் கடலூர்")["partial"] is False
    assert look("சேலம் கடலூர்", "சேலம்")["partial"] is True
    assert look("சேலம்", "சேலம் கடலூர்")["partial"] is True
    assert look("சேலம்", "கடலூர்")["partial"] is False  # nothing was read, which has its own line
    assert [speech.text for speech in lesson.photo_guide()["some_missing"]] == ["சில எழுத்து எனக்கு தெரியல, யார்கிட்டயாவது கேட்டுக்கோங்க"]


def test_a_part_of_a_sign_is_never_explained(look, monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("SIGN_MEANINGS", "on")
    assert look("சேலம் கடலூர்", "சேலம் கடலூர்")["can_explain"] is True
    assert look("சேலம் கடலூர்", "சேலம்")["can_explain"] is False


# 6. Lessons

def test_lessons_only_get_words_that_both_saw(look) -> None:
    assert look("சேலம் கடலூர் மதுரை", "சேலம் கடலுர் மதுரை")["words"] == ["சேலம்", "மதுரை"]


# 7. Buses

def test_the_companys_town_is_not_read_even_if_only_one_reader_saw_the_company(look) -> None:
    assert read(look(f"{COMPANY}\nவடலூர்", "அரசு - விழுப்புரம்\nவடலூர்")) == ["வடலூர்"]
    sign = look(f"{COMPANY}\nவிழுப்புரம்\nவடலூர்", f"{COMPANY}\nவிழுப்புரம்\nவடலூர்")
    assert (sign["bus"], read(sign), sign["partial"]) == (True, ["விழுப்புரம்", "வடலூர்"], False)


def test_a_wrong_town_from_one_reader_is_not_read(look) -> None:
    sign = look("176 மாதவரம்\nதஞ்சாவூர்", f"176 மாதவரம்\n{COMPANY}", hidden=True)
    assert (sign["bus"], read(sign), sign["partial"]) == (True, ["176 மாதவரம்"], True)


def test_a_piece_of_the_companys_name_is_not_read(look) -> None:
    sign = look("15\nஅரசு போக்குவரத்து", "15\nஅரசு பேருந்து\n" + COMPANY)
    assert (sign["bus"], read(sign)) == (True, ["15"])


def test_a_bus_that_cannot_be_read(look) -> None:
    for sign in (look(COMPANY, "", hidden=True), look("தெரு", COMPANY, hidden=True)):
        assert (sign["bus"], read(sign), sign["danger"]) == (True, [], False)
    said = [speech.text for speech in lesson.photo_guide()["unread_bus"]]
    assert said == ["எழுத்து சரியா தெரியல", "ஏறுறதுக்கு முன்னாடி கண்டக்டர்கிட்ட ஒரு தடவை கேட்டுக்கோங்க"]
    assert not any("போகாதீங்க" in line for line in said)


def test_a_photo_described_as_a_bus_front_is_a_bus(look) -> None:
    for text in ("இந்த படம் ஒரு பேருந்தின் முன்பக்கத்தைக் காட்டுகிறது.", "The image shows the front view of a public transport bus."):
        assert look(text, "", hidden=True)["bus"] is True
    for text in ("The image shows the front of a bus stand.", "A busy street with several buses."):
        assert look(text, "மத்திய பேருந்து நிலையம்", hidden=True)["bus"] is False
