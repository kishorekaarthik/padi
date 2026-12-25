"""Bulbul: turn Tamil text into spoken audio, and reuse audio already made."""

import base64
import hashlib
import os
import uuid
from pathlib import Path

from backend.sarvam.client import SarvamError, call_with_retry, get_client, options

DEFAULT_MODEL = "bulbul:v4-flash"
DEFAULT_SPEAKER = "meenakshi_ta_narration"
LANGUAGE = "ta-IN"
SLOWEST_PACE = 0.5  # the lowest value Bulbul allows
NORMAL_PACE = 1.0
TIMEOUT_SECONDS = 30
CACHE_FOLDER = Path(__file__).resolve().parents[2] / ".cache" / "speech"


def speak(text: str, pace: float = NORMAL_PACE, keep: bool = True) -> bytes:
    """Return MP3 audio of the text. The same text, voice and pace is made once.

    keep is False for lines from someone's photo, so they are never saved here.
    """
    client = get_client()  # also loads .env, which holds the model and speaker
    model = os.getenv("TTS_MODEL") or DEFAULT_MODEL
    speaker = os.getenv("TTS_SPEAKER") or DEFAULT_SPEAKER

    key = "|".join([model, speaker, str(float(pace)), text])
    cached = CACHE_FOLDER / f"{hashlib.sha256(key.encode()).hexdigest()}.mp3"
    if keep and cached.exists():
        return cached.read_bytes()

    response = call_with_retry(
        "Bulbul",
        lambda: client.text_to_speech.convert(
            text=text,
            language_code=LANGUAGE,
            model=model,
            speaker=speaker,
            pace=pace,
            output_audio_codec="mp3",
            request_options=options(TIMEOUT_SECONDS),
        ),
    )
    audio = base64.b64decode("".join(response.audios or []))
    if not audio:
        raise SarvamError("Bulbul: Sarvam returned no audio.")
    if not keep:
        return audio

    CACHE_FOLDER.mkdir(parents=True, exist_ok=True)
    # Write then rename, so a crash can't leave half a file in the cache.
    unfinished = cached.with_suffix(f".{uuid.uuid4().hex}.part")
    unfinished.write_bytes(audio)
    try:
        unfinished.replace(cached)
    except PermissionError:
        # Windows refuses if another request is reading the same finished file.
        unfinished.unlink(missing_ok=True)
    return audio
