"""Danger signs get a fixed warning. Normal signs, even with similar words, must not."""

import pytest
from fastapi.testclient import TestClient

from backend import main, sign_meaning
from backend import spoken_lines as lines
from backend.spoken_lines_en import LINES as ENGLISH
from backend.danger import danger_line, is_danger, photo_warning
from backend.sarvam.document_reader import Block
from backend.sarvam.word_suggester import load_word_list
from backend.sign_meaning import Kind, find_meaning

api = TestClient(main.app)
JPEG = b"\xff\xd8\xffpicture"

DANGER = [
    # The six words, with other endings
    "அபாயம்", "அபாயகரமான வளைவு", "எச்சரிக்கை", "எச்சரிக்கையாக இருக்கவும்", "ஆபத்து", "ஆபத்தான பள்ளம்",
    "மின்சாரம்", "மின்சாரம் பாயும் கம்பி", "விஷம்", "விஷ வாயு", "விஷத்தன்மை உள்ளது",
    "தொடாதீர்", "தொடாதீர்கள்", "தொடாதீங்க", "தொடாதே", "தொடக்கூடாது", "தொடக் கூடாது", "தொட வேண்டாம்",
    # Misspelt, misread, or split
    "எச்சரிகை", "எச்சறிக்கை", "ஆப்பத்து", "மின் சாரம்", "மின்\nசாரம்", "விசம்", "தொடதீர்", "அபா\u200cயம்",
    "தொடாதீர்",  # ொ stored as two characters
    # Close to them in meaning
    "உயர் மின்னழுத்தம்", "உயர் அழுத்த மின்கம்பி", "நச்சு வாயு", "அமிலம்", "அருகில் செல்லாதீர்", "நெருங்காதீர்",
    "DANGER", "Dangerous", "POISON", "High Voltage", "WARNING", "Do not touch", "KEEP AWAY",
    # Added on 26 Dec, after typed signs like these gave no warning
    "நாய்கள் ஜாக்கிரதை", "ஜாக்ரதை", "ஜாகிரதை", "நாய் உள்ளது", "வெறிநாய்", "BEWARE OF DOGS", "CAUTION",
    "கவனம்", "கவனமாக செல்லவும்", "கவனம் பள்ளம்", "குழி", "மரணக்குழி", "பள்ளத்தில் விழாதீர்",
    "இங்கே குளிக்காதீர்கள்", "குளிக்கக் கூடாது", "இங்கு குளிக்க தடை செய்யப்பட்டுள்ளது", "நீந்த தடை", "No Swimming",
    "குளிக்கவோ துணி துவைக்கவோ கூடாது", "ஆழம் அதிகம்", "ஆற்றில் இறங்க வேண்டாம்", "நீர்ச்சுழல்", "Deep Water",
    "தண்டவாளத்தை கடக்காதீர்", "ரயில் பாதையை கடப்பது குற்றம்", "ரயில்வே பாதை", "ஆளில்லா ரயில்வே கேட்", "Railway Track",
    "மின்கசிவு", "மின் வேலி", "440 வோல்ட்", "11,000 VOLTS", "11 கே.வி", "கரண்ட் கம்பி", "ஷாக் அடிக்கும்", "மின்சா\nஉயிருக்கு ஆம",
    "எளிதில் தீப்பற்றக்கூடியது", "தீ பிடிக்கும்", "வெடிபொருள்", "Highly Inflammable", "ஆசிட்",
    "குடிநீர் அல்ல", "இந்த தண்ணீர் குடிக்க உகந்தது அல்ல", "கழிவு நீர் குடிக்காதீர்", "Not for drinking",
    "பூச்சிக்கொல்லி", "பூச்சி மருந்து", "எலி மருந்து", "Pesticide", "தொட கூடாது",
    "வழுக்கும் தரை", "பாறைகள் விழும் பகுதி", "நிலச்சரிவு", "விபத்து பகுதி", "யானைகள் நடமாட்டம்", "முதலைகள் உள்ளன",
]
NORMAL = [
    "தொடக்கப் பள்ளி", "தொடர்புக்கு", "தொடரும்", "ஒரு விஷயம்", "விஷ்ணு ஸ்டோர்ஸ்", "விஷால் மெடிக்கல்ஸ்",
    "மின்சார ரயில் நிலையம்", "மின்சார வாரியம்", "மின்சார கட்டணம் செலுத்துமிடம்", "மின்சாரத்தை சேமிப்போம்",
    "ஆபத்து கால வழி", "ஆபத்துக் காலத்தில் அழைக்கவும்", "ஆபத்தில் உதவி எண்", "அபாய சங்கிலி", "விஷ முறிவு சிகிச்சை", "மின்விசிறி விற்பனை", "அபயம் அறக்கட்டளை",
    "தனித்திரு\nவிழித்திரு வீட்டிலிரு", "சேலம்\nகடலூர்", "இங்கு வாகனங்களை நிறுத்தாதீர்", "காலணிகளை வெளியே விடவும்",
    "புகைப்படம் எடுக்கக் கூடாது", "வரிசையில் நிற்கவும்", "பள்ளி பகுதி\nமெதுவாக செல்லவும்", "உள்ளே நுழையத் தடை",
    "மருந்து கடை", "அபராதம் 500", "Electric Train", "Ladies only", "21G தாம்பரம்",
    # False alarms until 26 Dec, and everyday words close to the new danger words
    "நச்சுனு ஒரு டீக்கடை", "அமிலா ஸ்டோர்ஸ்", "மின்னழுத்த சீராக்கி கடை", "ஸ்டெபிலைசர் விற்பனை", "Voltage Stabilizer",
    "தங்கள் கவனத்திற்கு", "விதிகளை கவனிக்கவும்", "குழித்துறை", "குழிப்பணியாரம்", "பள்ளத்தூர்", "ஆழ்வார்பேட்டை",
    "ஷாக் அப்சார்பர் கடை", "நாய் கடி சிகிச்சை", "நீச்சல் பயிற்சி", "குளியல் அறை", "குடிநீர்", "குடிக்க உகந்தது", "தண்ணீர் பாட்டில்",
    "தீயணைப்பு நிலையம்", "தீபாவளி பட்டாசு கடை", "இருசக்கர வாகனம்", "ரயில் நிலையம்", "புலி மார்க் புளி", "மின்சார பில்",
]


@pytest.mark.parametrize("sign", DANGER)
def test_danger_signs_are_found(sign: str) -> None:
    assert is_danger(sign)


@pytest.mark.parametrize("sign", NORMAL)
def test_normal_signs_are_not_danger_signs(sign: str) -> None:
    assert not is_danger(sign)


def test_only_real_danger_words_on_the_everyday_word_list_are_found() -> None:
    found = {word for word in load_word_list() if is_danger(word)}
    assert found == {"அபாயம்", "எச்சரிக்கை", "மின்சாரம்", "கவனம்"}


@pytest.mark.parametrize(
    "sign",
    [
        "மின்சாரம் பாயும் கம்பி", "உயர் மின்னழுத்தம்", "எலி விஷம்", "தொடாதீர்", "மின்மாற்றி அருகே செல்லாதீர்கள்",
        "அமிலம்", "High Voltage", "POISON",
        # Nothing says what kind of danger it is, so the stronger line is used.
        "அபாயம்", "எச்சரிக்கை", "ஆபத்து", "DANGER", "DANGER 440 VOLTS", "ஆபத்து தொழிற்சாலை",
        # A place, but also electricity, poison, gas or "don't touch"
        "ஆபத்தான பள்ளம்\nமின்சாரம்", "எச்சரிக்கை\nசாலை பணி\nமின்சார வாரியம்", "ஆபத்து ஆழமான பகுதி தொடாதீர்",
        "எச்சரிக்கை பள்ளம்\n11 KV", "எச்சரிக்கை குழி\nஎரிவாயு குழாய்",
    ],
)
def test_electricity_poison_touch_and_unsure_signs_say_do_not_touch(sign: str) -> None:
    assert danger_line(sign) == lines.DANGER


@pytest.mark.parametrize(
    "sign",
    [
        "எச்சரிக்கை\nஆழமான பகுதி\nகுளிக்க வேண்டாம்", "ஆபத்தான வளைவு\nமெதுவாக செல்லவும்", "ஆபத்தான பள்ளம்",
        "எச்சரிக்கை நாய்கள் உள்ளன", "அபாயம் வழுக்கும் பாறை", "விபத்து பகுதி எச்சரிக்கை", "DANGER Deep Water",
        "WARNING sharp bend",
        "ஆழமான கிணறு", "நாய்கள் ஜாக்கிரதை", "கவனம் பள்ளம்", "குளிக்காதீர்கள்", "தண்டவாளத்தை கடக்காதீர்", "BEWARE OF DOGS",
    ],
)
def test_dangerous_places_say_be_careful(sign: str) -> None:
    assert danger_line(sign) == lines.DANGER_PLACE


@pytest.mark.parametrize("sign", ["கிணறு", "சாலை பணி நடக்கிறது", "Sharp bend", "நாய் வளர்ப்பு", "கடல் உணவு"])
def test_a_place_word_alone_is_not_a_danger_sign(sign: str) -> None:
    assert danger_line(sign) is None


def read(monkeypatch: pytest.MonkeyPatch, text: str) -> dict:
    monkeypatch.setattr(main, "read_photo", lambda *_: [Block(text, None)])
    return api.post("/api/photo", content=JPEG).json()


def test_the_warning_comes_before_the_sign(monkeypatch: pytest.MonkeyPatch) -> None:
    body = read(monkeypatch, "அபாயம்\nதொடாதீர்")
    assert body["danger"] is True
    assert [speech["text"] for speech in body["say"]] == [lines.DANGER, "அபாயம்", "தொடாதீர்"]


@pytest.mark.parametrize("setting", ["", "off", "on"])
def test_the_warning_does_not_depend_on_the_setting(monkeypatch: pytest.MonkeyPatch, setting: str) -> None:
    monkeypatch.setenv("SIGN_MEANINGS", setting)
    body = read(monkeypatch, "ஆபத்தான வளைவு")
    assert body["say"][0]["text"] == lines.DANGER_PLACE


def test_a_danger_sign_gives_no_words_for_a_lesson(monkeypatch: pytest.MonkeyPatch) -> None:
    # Every lesson is built from these words.
    assert read(monkeypatch, "ஆபத்தான வளைவு\nமெதுவாக செல்லவும்")["words"] == []


def test_an_english_danger_sign_still_gives_the_warning(monkeypatch: pytest.MonkeyPatch) -> None:
    # Without this, Padi would find no Tamil and say she can't read it.
    body = read(monkeypatch, "DANGER 440 VOLTS")
    assert (body["lines"], [speech["text"] for speech in body["say"]]) == ([], [lines.DANGER])


def test_a_normal_sign_has_no_warning(monkeypatch: pytest.MonkeyPatch) -> None:
    body = read(monkeypatch, "வரிசையில் நிற்கவும்")
    assert (body["danger"], len(body["say"])) == (False, 1)


def test_danger_never_reaches_a_model(monkeypatch: pytest.MonkeyPatch) -> None:
    def must_not_run(*_: object) -> str:
        raise AssertionError("Sarvam was called")

    monkeypatch.setattr(sign_meaning, "chances", must_not_run)
    monkeypatch.setattr(sign_meaning, "explain_sign", must_not_run)
    # It also wins over the "ask someone" line.
    meaning = find_meaning(["விஷம்", "மருந்து"], careful=True)
    assert (meaning.kind, meaning.say[0].text) == (Kind.DANGER, lines.DANGER)


# What Document AI really sent back on 26 Dec for sharp photos of drawn danger signs. It tagged
# each whole photo as a picture, so Padi threw the text away and asked the learner to go closer.
TAGGED_AS_PICTURE = [
    'This image contains a red rectangular sign with white text in Tamil. The text on the sign reads "அபாயம் 11000 '
    'வோல்ட் தொடாதீர்," which translates to "Danger 11000 Volts, Do Not Touch."',
    "எச்சரிக்கை\nஆழமான பகுதி\nகுளிக்காதீர்",
    "மின்சாரம்\nஉயிருக்கு ஆபத்து",
]


@pytest.mark.parametrize("text", TAGGED_AS_PICTURE)
def test_danger_words_in_a_picture_block_give_the_warning(monkeypatch: pytest.MonkeyPatch, text: str) -> None:
    monkeypatch.setattr(main, "read_photo", lambda *_: [Block(text, None, picture=True)])
    body = api.post("/api/photo", content=JPEG).json()
    # The text may be invented, so only the warning is said, and it is never the softer one.
    assert (body["danger"], body["lines"], body["words"]) == (True, [], [])
    assert [speech["text"] for speech in body["say"]] == [lines.DANGER]


def test_a_picture_block_can_make_the_warning_stronger_but_never_weaker() -> None:
    assert photo_warning("ஆபத்தான வளைவு", "") == lines.DANGER_PLACE
    assert photo_warning("ஆபத்தான வளைவு", "மின்சாரம்") == lines.DANGER
    assert photo_warning("தொடாதீர்", "a street with a road") == lines.DANGER
    assert photo_warning("சேலம்", "a street with buses") is None


def test_padi_never_asks_anyone_to_go_closer() -> None:
    closer = ("கிட்ட போய்", "கிட்ட போங்க", "பக்கத்துல போ", "closer")
    for line, english in ENGLISH.items():
        assert not any(word in line or word in english for word in closer), line
    assert "கிட்ட போகாதீங்க" in lines.NO_WORDS
    guide = api.get("/api/photo-guide").json()["no_words"]
    assert [(speech["text"], speech["at_button"]) for speech in guide] == [(lines.NO_WORDS, False)]


# The first is what Document AI wrote about sign_02, an ordinary bus stand, on 26 Dec.
@pytest.mark.parametrize(
    "description",
    [
        "பல வாகனங்கள் காணப்படுகின்றன. பின்னணியில் மின்சார கம்பிகள் மற்றும் மரங்கள் உள்ளன.",
        "பின்னணியில் மின் கம்பிகள் மற்றும் சில மரங்கள் உள்ளன.",
        "பின்னணியில் மரங்கள், மின்சாரக் கம்பிகள் மற்றும் மின்கம்பிகள் உள்ளன.",
    ],
)
def test_wires_described_as_background_give_no_warning(description: str) -> None:
    assert photo_warning("", description) is None
    assert photo_warning("சேலம்", description) is None
    # Any danger word on the sign still warns, wherever Document AI put it.
    assert photo_warning("ஆபத்து", description) == lines.DANGER
    assert photo_warning("மின்கம்பி", description) == lines.DANGER
    assert photo_warning("", f"{description} பலகையில் அபாயம் என்று உள்ளது.") == lines.DANGER


@pytest.mark.parametrize(
    "text",
    [
        "மின்சாரக் கம்பிகள்",  # may be the sign itself
        "இருபுறமும் மின்சாரக் கம்பிகள் உள்ளன.",  # not called the background
        "பின்னணியில் மரங்கள் உள்ளன. மின் கம்பிகள் உள்ளன.",  # another sentence
        "மின் கம்பிகள் உள்ளன, பின்னணியில் மரங்கள் உள்ளன.",  # only the trees are behind
        'பின்னணியில் உள்ள பலகையில் "மின்கம்பி" என்று எழுதப்பட்டுள்ளது.',  # quotes a sign
        "பின்னணியில் மின்சாரம் பாயும் கம்பிகள்", "பின்னணியில் உயர் அழுத்த மின் கம்பிகள்", "பின்னணியில் தண்டவாளம்",
    ],
)
def test_other_wires_and_dangers_in_a_description_still_warn(text: str) -> None:
    assert photo_warning("", text) == lines.DANGER


def test_wires_on_the_sign_itself_always_warn() -> None:
    assert photo_warning("பின்னணியில் மின் கம்பிகள்", "") == lines.DANGER
