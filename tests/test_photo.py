"""The /api/photo route, with Document AI replaced by a stand-in."""

import io
import os
import sys
import zipfile
from types import SimpleNamespace

import httpx
import pytest
from fastapi.testclient import TestClient

from backend import main
from backend.sarvam import document_reader
from backend.sarvam.client import SarvamError

api = TestClient(main.app)
JPEG = b"\xff\xd8\xff" + b"picture"
PNG = b"\x89PNG\r\n\x1a\n" + b"picture"


@pytest.mark.parametrize(("photo", "kind"), [(JPEG, "jpeg"), (PNG, "png")])
def test_returns_only_tamil_words(monkeypatch: pytest.MonkeyPatch, photo: bytes, kind: str) -> None:
    received: list[object] = []

    def fake(*args: object) -> str:
        received.extend(args)
        return "## COVID-19\nதனித்திரு!\n98765 43210"

    monkeypatch.setattr(main, "read_photo", fake)
    assert api.post("/api/photo", content=photo).json() == {"words": ["தனித்திரு"]}
    assert received == [photo, f"sign.{kind}", f"image/{kind}"]


@pytest.mark.parametrize(
    ("body", "status"),
    [(b"", 415), (b"GIF89a", 415), (JPEG + b"x" * main.MAX_PHOTO_BYTES, 413)],
)
def test_bad_photos_never_reach_sarvam(
    monkeypatch: pytest.MonkeyPatch, body: bytes, status: int
) -> None:
    def must_not_run(*args: object) -> str:
        raise AssertionError("Document AI was called")

    monkeypatch.setattr(main, "read_photo", must_not_run)
    assert api.post("/api/photo", content=body).status_code == status


def test_no_tamil_gives_an_empty_list(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(main, "read_photo", lambda *args: "OPEN 24 HOURS")
    assert api.post("/api/photo", content=JPEG).json() == {"words": []}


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
    result = io.BytesIO()
    with zipfile.ZipFile(result, "w") as archive:
        archive.writestr("page.md", "சேலம்")
    doc_ai = SimpleNamespace(
        parse=lambda **settings: SimpleNamespace(job_id="1"),
        get_status=lambda *args, **settings: SimpleNamespace(status="completed"),
        get_download_url=lambda *args, **settings: SimpleNamespace(
            method="GET", url="https://example.invalid", headers={}
        ),
    )
    monkeypatch.setattr(document_reader, "get_client", lambda: SimpleNamespace(doc_ai=doc_ai))
    monkeypatch.setattr(
        document_reader.httpx, "request",
        lambda *args, **settings: httpx.Response(200, content=result.getvalue()),
    )
    # A large photo, because some web tools move big uploads into a temporary file.
    photo = JPEG + b"x" * (main.MAX_PHOTO_BYTES - len(JPEG))
    _written = []
    try:
        response = api.post("/api/photo", content=photo)
        during_request = list(_written)
        (tmp_path / "check.txt").write_text("the hook really works")
        assert len(_written) == len(during_request) + 1
    finally:
        _written = None
    assert response.json() == {"words": ["சேலம்"]}
    assert during_request == []
