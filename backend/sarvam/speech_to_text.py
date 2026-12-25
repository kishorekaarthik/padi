"""Saaras: turn a short recording into Tamil text."""

from backend.audio_length import audio_seconds
from backend.credits import PER_SECOND_HEARD
from backend.sarvam.client import call_with_retry, get_client, options

MODEL = "saaras:v4"
MODE = "verbatim"  # keep what was said, without tidying it up
LANGUAGE = "ta-IN"
TIMEOUT_SECONDS = 20
# While a learner waits: the second try starts after 4 seconds, and Padi gives up after 7.5.
QUICK_TIMEOUT_SECONDS = 3.5
QUICK_RETRY_WAIT_SECONDS = 0.5


def transcribe(audio: bytes, filename: str, content_type: str, quick: bool = False) -> str:
    """Return exactly what Saaras heard. An empty string means it heard no words.

    Only the audio, model, mode and language are sent. The expected word is never
    sent, because that could push Saaras towards hearing the right answer.
    quick is for when a learner is waiting for the answer.
    """
    client = get_client()
    response = call_with_retry(
        "Saaras",
        lambda: client.speech_to_text.transcribe(
            file=(filename, audio, content_type),
            model=MODEL,
            mode=MODE,
            language_code=LANGUAGE,
            request_options=options(QUICK_TIMEOUT_SECONDS if quick else TIMEOUT_SECONDS),
        ),
        cost=audio_seconds(audio, content_type) * PER_SECOND_HEARD,
        wait=QUICK_RETRY_WAIT_SECONDS if quick else None,
    )
    return (response.transcript or "").strip()
