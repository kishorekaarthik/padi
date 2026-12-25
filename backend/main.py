"""Padi's web API."""

from fastapi import FastAPI, HTTPException, Request
from fastapi.concurrency import run_in_threadpool

from backend.sarvam.client import SarvamError
from backend.sarvam.speech_to_text import transcribe

MAX_AUDIO_BYTES = 2_000_000  # far more than one spoken word needs

# Formats browsers record in, and the file ending Saaras expects for each.
AUDIO_TYPES = {"audio/webm": "webm", "audio/mp4": "mp4", "audio/ogg": "ogg"}

app = FastAPI(title="Padi")


@app.post("/api/listen")
async def listen(request: Request) -> dict[str, str]:
    """Take one recording as the raw request body and return what Saaras heard.

    The audio is held in memory only. It is never written to disk.
    """
    content_type = request.headers.get("content-type", "").split(";")[0].strip().lower()
    if content_type not in AUDIO_TYPES:
        raise HTTPException(415, "Unsupported audio format.")

    audio = bytearray()
    async for chunk in request.stream():
        audio.extend(chunk)
        if len(audio) > MAX_AUDIO_BYTES:
            raise HTTPException(413, "The recording is too long.")
    if not audio:
        raise HTTPException(400, "The recording is empty.")

    filename = f"recording.{AUDIO_TYPES[content_type]}"
    try:
        # The SDK call blocks, so it runs in a worker thread.
        heard = await run_in_threadpool(transcribe, bytes(audio), filename, content_type)
    except SarvamError as error:
        raise HTTPException(502, str(error)) from None
    return {"heard": heard}
