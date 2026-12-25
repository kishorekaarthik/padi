"""The helper's read-aloud check, with Saaras replaced by a stand-in."""

import pytest
from fastapi.testclient import TestClient

from backend import main
from backend.checker import Verdict
from backend.helper_check import Result, check_reading

api = TestClient(main.app)


@pytest.mark.parametrize(
    ("verdict", "misses", "expected"),
    [
        (Verdict.CORRECT, 0, (0, Result.WORKS)),
        (Verdict.CORRECT, 1, (1, Result.WORKS)),
        (Verdict.MISS, 0, (1, Result.TRY_AGAIN)),
        (Verdict.MISS, 1, (2, Result.LEAVE_OUT)),
        (Verdict.NOT_HEARD, 1, (1, Result.NOT_HEARD)),
    ],
)
def test_two_misses_leave_the_word_out(
    verdict: Verdict, misses: int, expected: tuple[int, Result]
) -> None:
    assert check_reading(verdict, misses) == expected


def test_route_leaves_out_a_word_saaras_hears_differently(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(main, "transcribe", lambda *args: "விருத்தாச்சலம்")
    response = api.post(
        "/api/helper-check",
        params={"word": "விருத்தாசலம்", "misses": 1},
        content=b"sound",
        headers={"content-type": "audio/webm"},
    )
    assert response.json() == {"misses": 2, "result": "leave out"}


def test_empty_clip_is_not_sent_and_not_a_try(monkeypatch: pytest.MonkeyPatch) -> None:
    def must_not_run(*args: object) -> str:
        raise AssertionError("Saaras was called")

    monkeypatch.setattr(main, "transcribe", must_not_run)
    response = api.post("/api/helper-check", params={"word": "சேலம்", "misses": 1})
    assert response.json() == {"misses": 1, "result": "not heard"}
