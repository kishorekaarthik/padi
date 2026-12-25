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

T = TypeVar("T")

RETRY_WAIT_SECONDS = 1.0


class SarvamError(Exception):
    """A Sarvam call failed. The message is safe to show and never holds the key."""


@lru_cache(maxsize=1)
def get_client() -> SarvamAI:
    load_dotenv()
    key = os.getenv("SARVAM_API_KEY", "").strip()
    if not key:
        raise SarvamError("SARVAM_API_KEY is missing. Add it to the .env file.")
    return SarvamAI(api_subscription_key=key)


def options(timeout_seconds: int) -> RequestOptions:
    """Turn off the SDK's own retries, because call_with_retry handles them."""
    return {"timeout_in_seconds": timeout_seconds, "max_retries": 0}


def call_with_retry(product: str, call: Callable[[], T]) -> T:
    """Run a Sarvam call, retrying once if the failure looks temporary.

    The SDK alone does not retry timeouts or dropped connections, so we do it here.
    """
    for attempt in (1, 2):
        try:
            return call()
        except httpx.TransportError as error:  # timeouts and connection failures
            if attempt == 2:
                raise SarvamError(
                    f"{product}: no answer from Sarvam ({type(error).__name__})."
                ) from None
        except ApiError as error:
            status = error.status_code or 0
            temporary = status == 429 or status >= 500
            if attempt == 2 or not temporary:
                raise SarvamError(f"{product}: {_explain(status)}") from None
        time.sleep(RETRY_WAIT_SECONDS)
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
