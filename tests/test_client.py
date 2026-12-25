"""The retry rule: retry temporary failures once, and never retry the rest."""

import httpx
import pytest
from sarvamai.core.api_error import ApiError

from backend.sarvam import client
from backend.sarvam.client import call_with_retry
from backend.sarvam.errors import NoAnswer, SarvamError


class FakeCall:
    def __init__(self, *results: object) -> None:
        self.results = list(results)
        self.count = 0

    def __call__(self) -> object:
        self.count += 1
        result = self.results.pop(0)
        if isinstance(result, Exception):
            raise result
        return result


@pytest.fixture(autouse=True)
def no_waiting(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(client, "RETRY_WAIT_SECONDS", 0)


@pytest.mark.parametrize(
    "failure",
    [httpx.ReadTimeout("slow"), httpx.ConnectError("down"), ApiError(status_code=429), ApiError(status_code=503)],
)
def test_temporary_failure_is_retried_once(failure: Exception) -> None:
    call = FakeCall(failure, "ok")
    assert call_with_retry("Saaras", call) == "ok"
    assert call.count == 2


def test_gives_up_after_the_second_failure() -> None:
    call = FakeCall(httpx.ReadTimeout("slow"), httpx.ReadTimeout("slow"))
    with pytest.raises(NoAnswer, match="no answer"):
        call_with_retry("Saaras", call)
    assert call.count == 2


@pytest.mark.parametrize("status", [400, 402, 403, 422])
def test_permanent_failure_is_not_retried(status: int) -> None:
    call = FakeCall(ApiError(status_code=status, body="private detail"))
    with pytest.raises(SarvamError) as caught:
        call_with_retry("Saaras", call)
    assert call.count == 1
    assert not isinstance(caught.value, NoAnswer)  # waiting would not help
    assert str(status) in str(caught.value)
    assert "private detail" not in str(caught.value)
