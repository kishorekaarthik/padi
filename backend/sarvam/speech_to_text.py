"""Saaras: turn a short recording into Tamil text."""

from backend.audio_length import audio_seconds
from backend.credits import PER_SECOND_HEARD
from backend.sarvam.client import call_with_retry, get_client, options

MODEL = "saaras:v4"
MODE = "verbatim"  # keep what was said, without tidying it up
LANGUAGE = "ta-IN"
TIMEOUT_SECONDS = 20


def transcribe(audio: bytes, filename: str, content_type: str) -> str:
    """Return exactly what Saaras heard. An empty string means it heard no words.

    Only the audio, model, mode and language are sent. The expected word is never
    sent, because that could push Saaras towards hearing the right answer.
    """
    client = get_client()
    response = call_with_retry(
        "Saaras",
        lambda: client.speech_to_text.transcribe(
            file=(filename, audio, content_type),
            model=MODEL,
            mode=MODE,
            language_code=LANGUAGE,
            request_options=options(TIMEOUT_SECONDS),
        ),
        cost=audio_seconds(audio, content_type) * PER_SECOND_HEARD,
    )
    return (response.transcript or "").strip()
