"""The front of a bus. The words are typed from four real buses, so nothing is sent to Sarvam."""

import pytest
from fastapi.testclient import TestClient

from backend import lesson, main
from backend.sarvam.document_reader import Block

api = TestClient(main.app)
JPEG = b"\xff\xd8\xff" + b"picture"

# What is written on each bus, and what Padi should read
BUSES = {
    "310": (
        "அரசு போக்குவரத்துக்கழகம் + விழுப்புரம்\n310\nவழி வடலூர் | விருத்தாசலம் | பெரம்பலூர்\nகடலூர் 310 திருச்சி",
        ["310", "வழி வடலூர் விருத்தாசலம் பெரம்பலூர்", "கடலூர் 310 திருச்சி"],
    ),
    "15": (
        "மகளிர் விடியல் பயணம்\n15 விருத்தாசலம்\n15\nவிருத்தாசலம்\nதிருவண்ணாமலை\n"
        "அரசு போக்குவரத்துக்கழகம் - விழுப்புரம்\nASHOK LEYLAND\nTN32\nN 5006",
        ["மகளிர் விடியல் பயணம்", "15 விருத்தாசலம்", "15", "விருத்தாசலம்", "திருவண்ணாமலை"],
    ),
    "176": (
        "176 மாதவரம் - MMBT\nகுளிர்சாதனப்பேருந்து A/C COACH\nஅரியலூர் ஜெயங்கொண்டம் விருத்தாசலம் மாதவரம்\n"
        "தமிழ்நாடு அரசு போக்குவரத்துக் கழகம் - விழுப்புரம்",
        ["176 மாதவரம்", "குளிர்சாதனப்பேருந்து", "அரியலூர் ஜெயங்கொண்டம் விருத்தாசலம் மாதவரம்"],
    ),
    "Spl": (
        "Spl தேனி\nகடலூர்\nசெம்பட்டி\nஒட்டன்சத்திரம்\nதாராபுரம்\nதிருப்பூர்\nதமிழ்நாடு அரசு போக்குவரத்துக் கழகம் - மதுரை",
        ["தேனி", "கடலூர்", "செம்பட்டி", "ஒட்டன்சத்திரம்", "தாராபுரம்", "திருப்பூர்"],
    ),
}


@pytest.fixture
def look(monkeypatch: pytest.MonkeyPatch):
    def photo(*texts: str | Block) -> dict:
        blocks = [text if isinstance(text, Block) else Block(text, None) for text in texts]
        monkeypatch.setattr(main, "read_photo", lambda *_: blocks)
        return api.post("/api/photo", content=JPEG).json()

    return photo


def read(sign: dict) -> list[str]:
    return [line["text"] for line in sign["lines"]]


@pytest.mark.parametrize("name", BUSES)
def test_padi_reads_the_boards_but_not_the_company_or_its_town(look, name: str) -> None:
    written, boards = BUSES[name]
    sign = look(written)
    assert (sign["bus"], sign["danger"]) == (True, False)
    assert read(sign) == boards
    assert [speech["text"] for speech in sign["say"]] == boards
    # Nor can the company's name or town turn up in a lesson.
    assert set(sign["words"]) <= set(" ".join(boards).split())
    assert not {"விழுப்புரம்", "மதுரை", "கழகம்"} & set(sign["words"])


def test_the_companys_town_is_read_if_it_is_on_another_board_too(look) -> None:
    sign = look("மதுரை\nதேனி\nதமிழ்நாடு அரசு போக்குவரத்துக் கழகம் - மதுரை")
    assert read(sign) == ["மதுரை", "தேனி"]
    assert sign["words"] == ["மதுரை", "தேனி"]


@pytest.mark.parametrize(
    "company",
    [
        "அரசு போக்குவரத்துக்கழகம் விழுப்புரம்",
        "அரசு போக்குவரத்துக் கழகம் விழுப்புரம்",
        "அரசு போக்குவரத்து கழகம் - விழு",  # as Document AI wrote it
        "தமிழ்நாடு அரசு யோககுவரத்துக் கழகம் - மதுரை",  # misread by Document AI
        "தமிழ்நாடு அரசு\nபோக்குவரத்துக் கழகம் - மதுரை",
        "தமிழ்நாடு அரசு போக்குவரத்துக்\nகழகம் - மதுரை",
        "அரசு போக்குவரத்துக் கழகம்\nமதுரை",
    ],
)
def test_the_company_is_known_however_its_name_is_written(look, company: str) -> None:
    for written in (f"தேனி\n21\n{company}", f"தேனி\n{company}\n21"):
        sign = look(written)
        assert (sign["bus"], sorted(read(sign))) == (True, ["21", "தேனி"])


@pytest.mark.parametrize(
    ("number", "heard"),
    [
        ("310", ["310"]), ("21G", ["21G"]), ("M70", ["M70"]), ("310-A", ["310A"]),
        ("310\n310", ["310", "310"]),  # on two boards, so not a long number
        ("98765 43210", []), ("98765\n43210", []), ("1800 425 6151", []), ("5006", []),
        ("TN 32 N 5006", []), ("TN32\nN 5006", []),
    ],
)
def test_route_numbers_are_read_but_not_phones_or_number_plates(look, number: str, heard: list[str]) -> None:
    sign = look(f"தேனி\n{number}\nஅரசு போக்குவரத்துக் கழகம் மதுரை")
    assert read(sign) == ["தேனி", *heard]


def test_a_danger_warning_still_comes_first_on_a_bus(look) -> None:
    sign = look("தேனி\nஆபத்து\nஅரசு போக்குவரத்துக் கழகம் மதுரை")
    assert (sign["bus"], sign["danger"], sign["words"]) == (True, True, [])
    assert sign["say"][0]["part"] is None and "ஆபத்து" in sign["say"][0]["text"]
    assert [speech["text"] for speech in sign["say"][1:]] == ["தேனி", "ஆபத்து"]


def test_padi_says_to_ask_the_conductor_and_never_explains_a_bus(look, monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("SIGN_MEANINGS", "on")
    assert look(BUSES["310"][0])["can_explain"] is False  # 105B could name a destination
    line = "ஏறுறதுக்கு முன்னாடி கண்டக்டர்கிட்ட ஒரு தடவை கேட்டுக்கோங்க"
    assert [speech.text for speech in lesson.photo_guide()["ask_conductor"]] == [line]


def test_a_bus_seen_only_in_picture_text_is_a_bus_but_nothing_in_it_is_read(look) -> None:
    whole = (0.0, 0.0, 1.0, 1.0)
    sign = look(Block(BUSES["310"][0], whole, True))
    assert (sign["bus"], sign["lines"], sign["words"], sign["picture"]) == (True, [], [], list(whole))


def test_other_signs_do_not_change(look) -> None:
    sign = look("மத்திய பேருந்து நிலையம்\nவிழுப்புரம்\n21G மதுரை\n98765 43210")
    assert (sign["bus"], read(sign)) == (False, ["மத்திய பேருந்து நிலையம்", "விழுப்புரம்", "21G மதுரை"])
