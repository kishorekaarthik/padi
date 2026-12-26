"""The /api/photo route, with Document AI replaced by a stand-in."""

import os
import sys
from types import SimpleNamespace

import pytest
from fastapi.testclient import TestClient

from backend import main
from backend.sarvam import document_reader
from backend.sarvam.client import SarvamError
from backend.settings import limit
from backend.sarvam.document_reader import Block

api = TestClient(main.app)
JPEG = b"\xff\xd8\xff" + b"picture"
PNG = b"\x89PNG\r\n\x1a\n" + b"picture"


@pytest.mark.parametrize(("photo", "kind"), [(JPEG, "jpeg"), (PNG, "png")])
def test_returns_only_tamil_words(monkeypatch: pytest.MonkeyPatch, photo: bytes, kind: str) -> None:
    received: list[object] = []

    def fake(*args: object) -> list[Block]:
        received.extend(args)
        return [Block("## COVID-19\nதனித்திரு!\n98765 43210", (0.1, 0.0, 1.0, 0.9))]

    monkeypatch.setattr(main, "read_photo", fake)
    body = api.post("/api/photo", content=photo).json()
    assert body["words"] == ["தனித்திரு"]
    assert body["lines"] == [{"text": "தனித்திரு", "box": [0.1, 0.0, 1.0, 0.9]}]
    assert [(speech["text"], speech["part"]) for speech in body["say"]] == [("தனித்திரு", 0)]
    assert received == [photo, f"sign.{kind}", f"image/{kind}"]


@pytest.mark.parametrize(
    ("body", "status"),
    [(b"", 415), (b"GIF89a", 415), (JPEG + b"x" * int(limit("MAX_PHOTO_KB") * 1000), 413)],
)
def test_bad_photos_never_reach_sarvam(
    monkeypatch: pytest.MonkeyPatch, body: bytes, status: int
) -> None:
    def must_not_run(*args: object) -> str:
        raise AssertionError("Document AI was called")

    monkeypatch.setattr(main, "read_photo", must_not_run)
    assert api.post("/api/photo", content=body).status_code == status


def test_no_tamil_gives_an_empty_list(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("SIGN_MEANINGS", "")
    monkeypatch.setattr(main, "read_photo", lambda *args: [Block("OPEN 24 HOURS", None)])
    assert api.post("/api/photo", content=JPEG).json() == {
        "words": [], "lines": [], "say": [], "danger": False, "careful": False,
        "picture": None, "bus": False, "partial": False, "can_explain": False,
    }


def test_a_picture_without_a_sign_to_read_can_be_looked_at_again(monkeypatch: pytest.MonkeyPatch) -> None:
    small, large = (0.0, 0.0, 0.2, 0.2), (0.0, 0.1, 1.0, 1.0)
    invented = [Block("ஒரு தெரு", small, True), Block("ஒரு பேருந்து நிலையம்", large, True)]

    def look(*blocks: Block) -> dict:
        monkeypatch.setattr(main, "read_photo", lambda *_: list(blocks))
        return api.post("/api/photo", content=JPEG).json()

    body = look(*invented)
    # Text that Document AI tagged as a picture is never read out, or used for a lesson.
    assert (body["words"], body["lines"], body["say"]) == ([], [], [])
    assert body["picture"] == list(large)
    assert look(*invented, Block("சேலம்", None))["picture"] is None  # there is something to read
    assert look(Block("மின்சாரம்", large, True))["picture"] is None  # a warning can't wait


def test_failure_gives_a_clear_error(monkeypatch: pytest.MonkeyPatch) -> None:
    def fail(*args: object) -> str:
        raise SarvamError("Document AI: reading the photo took too long.")

    monkeypatch.setattr(main, "read_photo", fail)
    response = api.post("/api/photo", content=JPEG)
    assert (response.status_code, "too long" in response.json()["detail"]) == (502, True)


# Python reports every file it opens to this hook, which can't be removed again,
# so it only takes notes while a test is watching.
_written: list[str] | None = None


def _note_writes(event: str, args: tuple) -> None:
    if _written is None or event != "open":
        return
    path, mode, flags = args
    changes_file = any(c in mode for c in "wax+") if mode else flags & (os.O_WRONLY | os.O_RDWR)
    if changes_file:
        _written.append(str(path))


sys.addaudithook(_note_writes)


def test_the_photo_is_never_saved(monkeypatch: pytest.MonkeyPatch, tmp_path) -> None:
    """Runs all of our own code, with only Sarvam and the network replaced."""
    global _written
    box = [0.0, 0.0, 1.0, 1.0]
    # Document AI describes pictures in Tamil. That is not text on the sign.
    blocks = [
        SimpleNamespace(text="படத்தில் எதுவும் இல்லை", layout_tag="image", reading_order=1, bbox_norm=box),
        SimpleNamespace(text="சேலம்", layout_tag="section-title", reading_order=2, bbox_norm=box),
    ]
    page = SimpleNamespace(blocks=blocks)
    results = SimpleNamespace(documents=[SimpleNamespace(pages=[page])])
    doc_ai = SimpleNamespace(
        parse=lambda **settings: SimpleNamespace(job_id="1"),
        get_status=lambda *args, **settings: SimpleNamespace(status="completed"),
        get_results=lambda *args, **settings: results,
    )
    monkeypatch.setattr(document_reader, "get_client", lambda: SimpleNamespace(doc_ai=doc_ai))
    # A large photo, because some web tools move big uploads into a temporary file.
    photo = JPEG + b"x" * (int(limit("MAX_PHOTO_KB") * 1000) - len(JPEG))
    _written = []
    try:
        response = api.post("/api/photo", content=photo)
        during_request = list(_written)
        (tmp_path / "check.txt").write_text("the hook really works")
        assert len(_written) == len(during_request) + 1
    finally:
        _written = None
    assert response.json()["words"] == ["சேலம்"]
    assert during_request == []
