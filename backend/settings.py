"""The limits and switches for the live app, read from environment variables."""

import logging
import math
import os

from dotenv import load_dotenv

log = logging.getLogger("uvicorn.error")

# One photo lesson used about 1.1 credits on 25 Dec, measured with scripts/estimate_lesson_cost.py.
DEFAULTS = {
    "CREDITS_PER_DAY": 100.0,  # the whole app, from midnight to midnight in India
    "CREDITS_PER_VISITOR_HOUR": 10.0,
    "MAX_PHOTO_KB": 2000.0,  # the browser shrinks photos to well under this
    "MAX_AUDIO_SECONDS": 20.0,  # the browser stops a recording after 15 seconds
}


def limit(name: str) -> float:
    """A limit from the environment. A missing or unusable value gives the default, never "no limit"."""
    load_dotenv()
    text = os.getenv(name, "").strip()
    if not text:
        return DEFAULTS[name]
    try:
        value = float(text)
    except ValueError:
        value = math.nan
    if math.isfinite(value) and value >= 0:
        return value
    log.warning("%s is not a usable number, so %g is used.", name, DEFAULTS[name])
    return DEFAULTS[name]


def is_live() -> bool:
    """True in the Docker image. Turns the test routes off and serves the built page."""
    return os.getenv("PADI_LIVE", "").strip().lower() == "on"
