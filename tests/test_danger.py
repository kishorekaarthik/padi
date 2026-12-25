"""Danger signs get a fixed warning. Normal signs, even with similar words, must not."""

import pytest
from fastapi.testclient import TestClient

from backend import main, sign_meaning
from backend import spoken_lines as lines
from backend.danger import is_danger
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
]
NORMAL = [
    "தொடக்கப் பள்ளி", "தொடர்புக்கு", "தொடரும்", "ஒரு விஷயம்", "விஷ்ணு ஸ்டோர்ஸ்", "விஷால் மெடிக்கல்ஸ்",
    "மின்சார ரயில் நிலையம்", "மின்சார வாரியம்", "மின்சார கட்டணம் செலுத்துமிடம்", "மின்சாரத்தை சேமிப்போம்",
    "ஆபத்து கால வழி", "ஆபத்துக் காலத்தில் அழைக்கவும்", "ஆபத்தில் உதவி எண்", "அபாய சங்கிலி", "விஷ முறிவு சிகிச்சை", "மின்விசிறி விற்பனை", "அபயம் அறக்கட்டளை",
    "தனித்திரு\nவிழித்திரு வீட்டிலிரு", "சேலம்\nகடலூர்", "இங்கு வாகனங்களை நிறுத்தாதீர்", "காலணிகளை வெளியே விடவும்",
    "புகைப்படம் எடுக்கக் கூடாது", "வரிசையில் நிற்கவும்", "பள்ளி பகுதி\nமெதுவாக செல்லவும்", "உள்ளே நுழையத் தடை",
    "மருந்து கடை", "அபராதம் 500", "Electric Train", "Ladies only", "21G தாம்பரம்",
]


@pytest.mark.parametrize("sign", DANGER)
def test_danger_signs_are_found(sign: str) -> None:
    assert is_danger(sign)


@pytest.mark.parametrize("sign", NORMAL)
def test_normal_signs_are_not_danger_signs(sign: str) -> None:
    assert not is_danger(sign)


def test_only_real_danger_words_on_the_everyday_word_list_are_found() -> None:
    found = {word for word in load_word_list() if is_danger(word)}
    assert found == {"அபாயம்", "எச்சரிக்கை", "மின்சாரம்"}


def read(monkeypatch: pytest.MonkeyPatch, text: str) -> dict:
    monkeypatch.setattr(main, "read_photo", lambda *_: [Block(text, None)])
    return api.post("/api/photo", content=JPEG).json()


def test_the_warning_comes_right_after_the_sign(monkeypatch: pytest.MonkeyPatch) -> None:
    body = read(monkeypatch, "அபாயம்\nதொடாதீர்")
    assert body["danger"] is True
    assert [speech["text"] for speech in body["say"]] == ["அபாயம்", "தொடாதீர்", lines.DANGER]


def test_an_english_danger_sign_still_gives_the_warning(monkeypatch: pytest.MonkeyPatch) -> None:
    # Without this, Padi would find no Tamil and ask the learner to go closer.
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
    assert (meaning.kind, meaning.say[-1].text) == (Kind.DANGER, lines.DANGER)
