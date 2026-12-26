"""Protects the Sarvam credits: a limit per visitor per hour, and one a day for the whole app.

Every paid call asks spend() first, with what it will cost. If that would pass a limit,
the call is never made. A call that fails still counts, so the total is never too low.

The visitor's address is only kept in memory, for an hour. The day's total is also kept in
Render Key Value if REDIS_URL is set, because Render's free plan forgets everything else
whenever the app sleeps or restarts.
"""

import logging
import os
import time
from collections import deque
from contextvars import ContextVar
from datetime import datetime, timedelta, timezone
from threading import Lock

import redis

from backend.sarvam.errors import LimitReached, SarvamError
from backend.settings import limit

log = logging.getLogger("uvicorn.error")

# Prices on 25 Dec 2026, pay as you go. One credit is one rupee.
# https://docs.sarvam.ai/api/getting-started/pricing
PHOTO = 0.50  # Document AI, one page
PHOTO_COPIED = 0.05  # gemma4, one photo: at most this. About 0.014 in our tests
PER_SECOND_HEARD = 0.49 / 60  # Saaras
PER_LETTER_SPOKEN = 2.00 / 1000  # Bulbul v4 Flash
PER_TOKEN_PRISM = 4 / 1_000_000
PER_TOKEN_105B = 10 / 1_000_000
PER_TOKEN_WRITTEN_105B = 25 / 1_000_000

UNITS = 10_000  # totals are whole numbers of 1/10,000 credit, so nothing is lost to rounding
HOUR = 3600
INDIA = timezone(timedelta(hours=5, minutes=30))
KEEP_TOTAL_SECONDS = 3 * 24 * HOUR
STORE_TIMEOUT_SECONDS = 2
STORE_RETRY_SECONDS = 30  # after a failure, don't make everyone wait for it again

# Set for each web request in visitors.py. Empty for scripts, which only have the daily limit.
visitor: ContextVar[str] = ContextVar("visitor", default="")


def most_tokens(text: str) -> int:
    """More than the text can be. A token is at least one byte, and a Tamil letter is three."""
    return len(text.encode())


def cost_of_105b(messages: list[dict[str, str]], most_written: int) -> float:
    read = sum(most_tokens(message["content"]) for message in messages)
    return read * PER_TOKEN_105B + most_written * PER_TOKEN_WRITTEN_105B


def today() -> str:
    return datetime.now(INDIA).date().isoformat()


class DayTotal:
    """What the whole app has used today, in units."""

    def __init__(self, store: "redis.Redis | None") -> None:
        self.store = store
        self.day = ""
        self.used = 0
        self.store_read = False  # whether today's total has been read from the store
        self.store_failed_at = -float(STORE_RETRY_SECONDS)

    def add(self, cost: int, most: int) -> bool:
        """Add the cost and return True, or change nothing and return False."""
        if self.day != today():
            self.day, self.used, self.store_read = today(), 0, False
        self._catch_up()
        if self.used + cost > most:
            return False
        self.used += cost
        self._write(cost)
        return True

    def _catch_up(self) -> None:
        """Read the total, which may be from before a restart."""
        if self.store is None or self.store_read:
            return
        if time.monotonic() - self.store_failed_at >= STORE_RETRY_SECONDS:
            try:
                self.used = max(self.used, int(self.store.get(self._key) or 0))
                self.store_read = True
                return
            except (redis.RedisError, ValueError) as error:
                self._failed(error)
        # Without the total we can't know if there are credits left for today.
        raise SarvamError("Padi can't check today's credit limit right now.")

    def _write(self, cost: int) -> None:
        if self.store is None or time.monotonic() - self.store_failed_at < STORE_RETRY_SECONDS:
            return
        try:
            stored = int(self.store.incrby(self._key, cost))
            if stored < self.used:  # the store was restarted, or missed some while it was away
                stored = int(self.store.incrby(self._key, self.used - stored))
            self.used = max(self.used, stored)  # another copy of the app may be running too
            self.store.expire(self._key, KEEP_TOTAL_SECONDS)
        except (redis.RedisError, ValueError) as error:
            self._failed(error)  # our own count goes on

    def _failed(self, error: Exception) -> None:
        self.store_failed_at = time.monotonic()
        # Only the kind of error, because the message can hold the address of the store.
        log.warning("Key Value is not answering (%s).", type(error).__name__)

    @property
    def _key(self) -> str:
        return f"padi:units:{self.day}"


def open_store() -> "redis.Redis | None":
    address = os.getenv("REDIS_URL", "").strip()
    if not address:
        return None
    return redis.Redis.from_url(
        address, socket_timeout=STORE_TIMEOUT_SECONDS, socket_connect_timeout=STORE_TIMEOUT_SECONDS
    )


_lock = Lock()
_day: DayTotal | None = None
_visitors: dict[str, deque[tuple[float, int]]] = {}  # when, and how much


def forget_everything() -> None:
    """Start again, as after a restart. For tests."""
    global _day
    _day = None
    _visitors.clear()


def _used_this_hour(who: str, now: float) -> int:
    for name in list(_visitors):
        calls = _visitors[name]
        while calls and now - calls[0][0] >= HOUR:
            calls.popleft()
        if not calls:
            del _visitors[name]
    return sum(cost for _, cost in _visitors.get(who, ()))


def spend(credits: float) -> None:
    """Count a call that is about to be made. Raises LimitReached if it must not be made."""
    global _day
    cost = max(1, round(credits * UNITS))
    who, now = visitor.get(), time.monotonic()
    with _lock:
        _day = _day or DayTotal(open_store())
        this_hour = _used_this_hour(who, now) if who else 0
        over_hour = bool(who) and this_hour + cost > limit("CREDITS_PER_VISITOR_HOUR") * UNITS
        if over_hour:
            raise LimitReached("hour")
        if not _day.add(cost, int(limit("CREDITS_PER_DAY") * UNITS)):
            log.warning("The daily credit limit is reached. No more Sarvam calls today.")
            raise LimitReached("today")
        if who:
            _visitors.setdefault(who, deque()).append((now, cost))


def used_today() -> float:
    """Credits this app has counted today. For the cost estimate."""
    return _day.used / UNITS if _day else 0.0
