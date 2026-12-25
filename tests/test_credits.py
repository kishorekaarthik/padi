"""The credit limits. A mistake here could use up all the credits."""

from concurrent.futures import ThreadPoolExecutor

import httpx
import pytest
import redis
from fastapi.testclient import TestClient

from backend import credits, main, word_checks
from backend import spoken_lines as lines
from backend.credits import UNITS, spend
from backend.sarvam import client
from backend.sarvam.client import call_with_retry
from backend.sarvam.errors import LimitReached, SarvamError
from backend.settings import DEFAULTS, limit

api = TestClient(main.app)


class FakeStore:
    """Enough of Key Value for these tests. broken makes every call fail."""

    def __init__(self) -> None:
        self.kept: dict[str, int] = {}
        self.broken = False

    def _check(self) -> None:
        if self.broken:
            raise redis.ConnectionError("redis://secret-address is down")

    def get(self, key: str) -> bytes | None:
        self._check()
        return str(self.kept[key]).encode() if key in self.kept else None

    def incrby(self, key: str, amount: int) -> int:
        self._check()
        self.kept[key] = self.kept.get(key, 0) + amount
        return self.kept[key]

    def expire(self, _key: str, _seconds: int) -> None:
        self._check()

    @property
    def total(self) -> int:
        return sum(self.kept.values())


@pytest.fixture
def store(monkeypatch: pytest.MonkeyPatch) -> FakeStore:
    fake = FakeStore()
    monkeypatch.setattr(credits, "open_store", lambda: fake)
    return fake


def spend_until_stopped(cost: float) -> tuple[float, str]:
    used = 0.0
    while True:
        try:
            spend(cost)
        except LimitReached as stopped:
            return used, stopped.until
        used += cost


def test_the_daily_limit_is_never_passed(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("CREDITS_PER_DAY", "5")
    assert spend_until_stopped(0.5) == (5.0, "today")


def test_the_daily_limit_holds_with_many_calls_at_once(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("CREDITS_PER_DAY", "5")

    def one(_: int) -> bool:
        try:
            spend(0.5)
        except LimitReached:
            return False
        return True

    with ThreadPoolExecutor(20) as pool:
        assert sum(pool.map(one, range(200))) == 10


def test_a_limit_of_zero_stops_everything(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("CREDITS_PER_DAY", "0")
    with pytest.raises(LimitReached):
        spend(0.000001)


@pytest.mark.parametrize("value", ["", "lots", "nan", "inf", "-1"])
def test_a_bad_setting_never_means_no_limit(monkeypatch: pytest.MonkeyPatch, value: str) -> None:
    monkeypatch.setenv("CREDITS_PER_DAY", value)
    assert limit("CREDITS_PER_DAY") == DEFAULTS["CREDITS_PER_DAY"]


def test_one_visitor_is_stopped_but_others_are_not(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("CREDITS_PER_VISITOR_HOUR", "2")
    clock = [1000.0]
    monkeypatch.setattr(credits.time, "monotonic", lambda: clock[0])
    credits.visitor.set("first")
    assert spend_until_stopped(0.5) == (2.0, "hour")
    credits.visitor.set("second")
    spend(0.5)
    credits.visitor.set("first")
    clock[0] += 3601
    spend(0.5)
    credits.visitor.set("")


def test_the_total_starts_again_the_next_day(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("CREDITS_PER_DAY", "1")
    day = ["2026-12-27"]
    monkeypatch.setattr(credits, "today", lambda: day[0])
    assert spend_until_stopped(1) == (1, "today")
    day[0] = "2026-12-28"
    spend(1)


def test_the_total_is_remembered_after_a_restart(monkeypatch: pytest.MonkeyPatch, store: FakeStore) -> None:
    monkeypatch.setenv("CREDITS_PER_DAY", "5")
    for _ in range(6):
        spend(0.5)
    credits.forget_everything()  # Render put the app to sleep
    assert spend_until_stopped(0.5) == (2.0, "today")
    assert store.total == 5 * UNITS


def test_a_restarted_store_gets_the_total_back(monkeypatch: pytest.MonkeyPatch, store: FakeStore) -> None:
    monkeypatch.setenv("CREDITS_PER_DAY", "5")
    spend(3)
    store.kept.clear()
    spend(1)
    assert store.total == 4 * UNITS


def test_no_calls_if_the_total_cannot_be_read(store: FakeStore, caplog: pytest.LogCaptureFixture) -> None:
    store.broken = True
    with pytest.raises(SarvamError) as stopped:
        spend(0.5)
    assert not isinstance(stopped.value, LimitReached)
    assert "secret-address" not in str(stopped.value) + caplog.text


def test_a_store_that_breaks_later_does_not_stop_a_lesson(monkeypatch: pytest.MonkeyPatch, store: FakeStore) -> None:
    monkeypatch.setenv("CREDITS_PER_DAY", "5")
    clock = [1000.0]
    monkeypatch.setattr(credits.time, "monotonic", lambda: clock[0])
    spend(1)
    store.broken = True
    spend(1)
    spend(1)
    store.broken = False
    clock[0] += 31
    spend(1)
    assert store.total == 4 * UNITS  # what it missed was added
    assert spend_until_stopped(1) == (1, "today")


def test_no_call_is_made_after_the_limit_and_retries_count(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("CREDITS_PER_DAY", "3")
    monkeypatch.setattr(client, "RETRY_WAIT_SECONDS", 0)
    calls = []

    def slow() -> None:
        calls.append(1)
        raise httpx.ReadTimeout("slow")

    for _ in range(4):
        with pytest.raises(SarvamError):
            call_with_retry("Test", slow, cost=1)
    assert len(calls) == 3


@pytest.mark.parametrize(("setting", "until"), [("CREDITS_PER_DAY", "today"), ("CREDITS_PER_VISITOR_HOUR", "hour")])
def test_routes_say_which_limit_and_padis_own_lines_still_play(
    monkeypatch: pytest.MonkeyPatch, setting: str, until: str
) -> None:
    monkeypatch.setenv(setting, "0")
    photo = api.post("/api/photo", content=b"\xff\xd8\xffpicture")
    word = api.get("/api/speech", params={"text": "எலுமிச்சைமரம்"})
    clip = api.post("/api/attempt?word=சேலம்", content=b"x", headers={"Content-Type": "audio/webm"})
    for answer in (photo, word, clip):
        assert (answer.status_code, answer.json()) == (429, {"detail": until})
    for line in (lines.LIMIT_TODAY, lines.LIMIT_HOUR, lines.DANGER, lines.OTHER_ERROR):
        assert api.get("/api/speech", params={"text": line}).status_code == 200
    assert api.get("/api/health").json() == {"ok": True}


def test_word_checks_count_for_the_visitor(monkeypatch: pytest.MonkeyPatch) -> None:
    # They run in other threads, which must still know who asked.
    seen: list[str] = []
    monkeypatch.setattr(word_checks, "spelling_chances", lambda words: seen.append(credits.visitor.get()) or [1.0] * len(words))
    monkeypatch.setattr(word_checks, "check_hearing", lambda word: seen.append(credits.visitor.get()))
    api.get("/api/choose-words", params={"words": ["சேலம்", "கடலூர்"]})
    assert len(seen) == 3 and set(seen) == {"unknown"}  # the test client has no real address
