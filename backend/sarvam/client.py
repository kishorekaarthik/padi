"""Shared Sarvam client: one place for the API key, timeouts, retries and errors."""

import os
import time
from collections.abc import Callable
from functools import lru_cache
from typing import TypeVar

import httpx
from dotenv import load_dotenv
from sarvamai import SarvamAI
from sarvamai.core.api_error import ApiError
from sarvamai.core.request_options import RequestOptions

from backend.credits import spend
from backend.sarvam.errors import NoAnswer, SarvamError

T = TypeVar("T")

RETRY_WAIT_SECONDS = 1.0
# httpx closes a connection after 5 idle seconds. In a lesson, the tries are further apart than
# that, so each one had to connect again first. That took about as long as Saaras itself.
KEEP_CONNECTION_SECONDS = 300


def open_connections() -> httpx.Client:
    """Every call sets its own timeout, with options()."""
    limits = httpx.Limits(
        max_connections=100, max_keepalive_connections=20, keepalive_expiry=KEEP_CONNECTION_SECONDS
    )
    return httpx.Client(follow_redirects=True, limits=limits)


@lru_cache(maxsize=1)
def get_client() -> SarvamAI:
    load_dotenv()
    key = os.getenv("SARVAM_API_KEY", "").strip()
    if not key:
        raise SarvamError("SARVAM_API_KEY is missing. Add it to the .env file.")
    return SarvamAI(api_subscription_key=key, httpx_client=open_connections())


def options(timeout_seconds: float) -> RequestOptions:
    """Turn off the SDK's own retries, because call_with_retry handles them."""
    return {"timeout_in_seconds": timeout_seconds, "max_retries": 0}


def call_with_retry(product: str, call: Callable[[], T], cost: float = 0.0, wait: float | None = None, tries: int = 2) -> T:
    """Run a Sarvam call, retrying once if the failure looks temporary.

    The SDK alone does not retry timeouts or dropped connections, so we do it here.
    cost is in credits, and is checked against the limits before each try. It is 0 only for
    asking about a photo that is already paid for. wait is the pause in seconds before the
    second try.
    """
    for attempt in range(1, tries + 1):
        if cost:
            spend(cost)
        try:
            return call()
        except httpx.TransportError as error:  # timeouts and connection failures
            if attempt == tries:
                raise NoAnswer(
                    f"{product}: no answer from Sarvam ({type(error).__name__})."
                ) from None
        except ApiError as error:
            status = error.status_code or 0
            temporary = status == 429 or status >= 500
            if attempt == tries or not temporary:
                kind = NoAnswer if temporary else SarvamError
                raise kind(f"{product}: {_explain(status)}") from None
        time.sleep(RETRY_WAIT_SECONDS if wait is None else wait)
    raise AssertionError("unreachable")


def _explain(status: int) -> str:
    reasons = {
        400: "Sarvam could not use this input (400).",
        402: "Sarvam credits have run out (402).",
        403: "Sarvam rejected the API key (403).",
        413: "The file is too large (413).",
        422: "Sarvam rejected a setting in the request (422).",
        429: "Too many requests, try again shortly (429).",
    }
    return reasons.get(status, f"Sarvam returned an error ({status}).")
