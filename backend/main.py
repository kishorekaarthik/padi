"""Padi's web API."""

import logging
import re
from collections.abc import Iterable
from dataclasses import asdict
from functools import partial
from pathlib import Path
from typing import Annotated

from fastapi import FastAPI, HTTPException, Query, Request, Response
from fastapi.concurrency import run_in_threadpool
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles
from pydantic import AfterValidator, BaseModel, Field, StringConstraints

from backend import lesson
from backend.audio_length import webm_seconds
from backend.checker import Verdict, check
from backend.bus import board_lines, is_bus_front
from backend.danger import photo_warning
from backend.help_voice import saved_help
from backend.sample import LATER_BLOCKS, SAMPLE_BLOCKS, SAMPLE_WORDS
from backend.sarvam.document_reader import (
    LONGEST_LINE,
    MOST_LINES,
    Block,
    read_photo,
    tamil_lines,
    tamil_words,
    unread_picture,
)
from backend.sarvam.image_reader import copy_text
from backend.sarvam.errors import LimitReached, NoAnswer, SarvamError
from backend.sarvam.speech_to_text import transcribe
from backend.sarvam.text_to_speech import NORMAL_PACE, SLOWEST_PACE, speak
from backend.sarvam.word_suggester import MOST_LETTERS, suggest_words
from backend.settings import is_live, limit
from backend.sign_meaning import find_meaning, meanings_are_on, needs_care
from backend.splitter import split_word
from backend.spoken_lines import ALL_LINES, COULD_NOT_HEAR, LIMIT_HOUR, LIMIT_TODAY, MIC_BLOCKED, NO_INTERNET, OTHER_ERROR
from backend.spoken_lines_en import LINES as ENGLISH
from backend.two_readers import agree, read_both, two_readers_are_on
from backend.visitors import KnowTheVisitor
from backend.word_checks import MOST_TO_CHECK, LessonWord, choose_words, in_new_order

# Twice what Chrome uses for a second of sound. The real length is checked in hear().
AUDIO_BYTES_PER_SECOND = 32_000
PAGE_FOLDER = Path(__file__).resolve().parents[1] / "frontend" / "dist"

# Formats browsers record in, and the file ending Saaras expects for each.
AUDIO_TYPES = {"audio/webm": "webm", "audio/mp4": "mp4", "audio/ogg": "ogg"}

# How each kind of photo file begins. The name and type a browser gives can be wrong.
PHOTO_TYPES = {b"\xff\xd8\xff": "jpeg", b"\x89PNG\r\n\x1a\n": "png"}

TAMIL_WORD = r"^[\u0b80-\u0bff][\u0b80-\u0bff ]*$"
TAMIL_LETTER = r"^[\u0b80-\u0bff]{1,3}$"  # with its vowel sign or pulli
SIGN_LINE = r"[\u0b80-\u0bff0-9A-Za-z ,]+"  # Tamil, and short numbers such as 21G
MOST_ENGLISH = 4  # letters in a sign line, so this route can't be used to speak English
Word = Annotated[str, Query(max_length=40, pattern=TAMIL_WORD)]
TamilWord = Annotated[str, StringConstraints(max_length=40, pattern=TAMIL_WORD)]  # in a list

TamilLetter = Annotated[str, StringConstraints(pattern=TAMIL_LETTER)]  # in a list


def sign_line(text: str) -> str:
    """Refuse text that Padi could not have read from a sign, or said about one."""
    english = len(re.findall("[A-Za-z]", text))
    if len(text) > LONGEST_LINE or not re.fullmatch(SIGN_LINE, text) or english > MOST_ENGLISH:
        raise ValueError("Not a line from a Tamil sign.")
    return text


SignLine = Annotated[str, AfterValidator(sign_line)]  # in a list

# The API's own test pages (/docs) are only for development.
app = FastAPI(title="Padi", **({"docs_url": None, "redoc_url": None, "openapi_url": None} if is_live() else {}))
app.add_middleware(KnowTheVisitor)
log = logging.getLogger("uvicorn.error")  # shows in the same window as the server


@app.exception_handler(LimitReached)
def limit_reached(_request: Request, error: LimitReached) -> JSONResponse:
    """The browser turns "today" or "hour" into a kind message."""
    return JSONResponse({"detail": error.until}, 429)


@app.exception_handler(SarvamError)
def sarvam_failed(_request: Request, error: SarvamError) -> JSONResponse:
    return JSONResponse({"detail": str(error)}, 502)


@app.get("/api/health")
def health() -> dict[str, bool]:
    """Render asks this every few seconds. It only shows that the app is running."""
    return {"ok": True}


async def read_body(request: Request, most_bytes: int, too_big: str) -> bytes:
    """Read the raw request body into memory. It is never written to disk."""
    body = bytearray()
    async for chunk in request.stream():
        body.extend(chunk)
        if len(body) > most_bytes:
            raise HTTPException(413, too_big)
    return bytes(body)


async def read_audio(request: Request) -> bytes:
    most = int(limit("MAX_AUDIO_SECONDS") * AUDIO_BYTES_PER_SECOND)
    return await read_body(request, most, "The recording is too long.")


async def hear(request: Request, audio: bytes) -> str:
    """Return what Saaras heard."""
    content_type = request.headers.get("content-type", "").split(";")[0].strip().lower()
    if content_type not in AUDIO_TYPES:
        raise HTTPException(415, "Unsupported audio format.")
    # Other formats can't be measured here. For them the size limit counts, and Saaras itself
    # refuses anything over 30 seconds.
    seconds = webm_seconds(audio) if content_type == "audio/webm" else None
    if seconds is not None and seconds > limit("MAX_AUDIO_SECONDS"):
        raise HTTPException(413, "The recording is too long.")
    # The SDK call blocks, so it runs in a worker thread.
    return await run_in_threadpool(
        transcribe, audio, f"recording.{AUDIO_TYPES[content_type]}", content_type, True
    )


@app.post("/api/photo")
async def photo_words(request: Request) -> dict[str, object]:
    """Return the Tamil on a sign. The photo is kept in memory and never saved."""
    photo = await read_body(request, int(limit("MAX_PHOTO_KB") * 1000), "The photo is too big.")
    kind = next((name for start, name in PHOTO_TYPES.items() if photo.startswith(start)), None)
    if kind is None:
        raise HTTPException(415, "Only JPG and PNG photos can be read.")
    ours = partial(read_photo, photo, f"sign.{kind}", f"image/{kind}")
    if not two_readers_are_on():
        return about_sign(await run_in_threadpool(ours))
    return about_sign(*await run_in_threadpool(read_both, ours, partial(copy_text, photo, f"image/{kind}")))


@app.get("/api/sample-sign")
def sample_sign() -> dict[str, object]:
    """Our own drawn sign, in the same form as a photo, and the words for its lesson.

    No Sarvam call is made, so the sign can't be explained by 105B either.
    """
    chosen = [asdict(LessonWord(word)) for word in in_new_order(list(SAMPLE_WORDS))]
    return {**about_sign(SAMPLE_BLOCKS), "can_explain": False, "chosen": chosen}


@app.get("/api/later-sign")
def later_sign() -> dict[str, object]:
    """The second drawn sign, for the demo of a later day. It has no lesson."""
    return {**about_sign(LATER_BLOCKS), "can_explain": False, "chosen": []}


def about_sign(blocks: list[Block], copied: str | None = None) -> dict[str, object]:
    """Everything the browser needs to know about a sign.

    copied is what the second reader saw. Then only the words that both saw are read and used.
    None means that there was no second reader, so Document AI's text is used as it is.

    words is each word once. lines is the whole sign, with the part of the photo each
    line is in, and say is how Padi reads it aloud. danger means that say starts with a
    warning, and that words is empty, so no lesson can be made from it. careful means it
    is about medicine, money or the law, so it must not be explained. Both count English
    words too, even though Padi doesn't read those out. danger also counts text that Document AI
    tagged as a picture, which is never read out because it may be invented. picture is where
    such a picture is, if there is nothing to read and no warning. bus means that Padi tells the
    learner to ask the conductor, and that the bus company's name is left out. partial means that
    there is more on the sign than what is read. can_explain is the SIGN_MEANINGS setting, but never
    on a bus, where only the conductor knows, or for only a part of a sign.
    """
    bus = is_bus_front([*blocks, Block(copied or "", None)])
    agreed = agree(blocks, copied, bus) if copied is not None else None
    if agreed:
        lines = [] if agreed.no_word else agreed.lines
    else:
        lines = board_lines(blocks) if bus else tamil_lines(blocks)
    read = "\n".join(line.text for line in lines)
    text = "\n".join(block.text for block in blocks if not block.picture)
    warning = photo_warning(text, "\n".join(block.text for block in blocks if block.picture), copied or "")
    # A second look could miss the "not" that one reader saw, so then there is none.
    look_again = not (warning or lines or (agreed and agreed.no_word))
    return {
        "words": [] if warning else tamil_words(read if bus or agreed else text),
        "lines": [asdict(line) for line in lines],
        "say": as_json(lesson.read_sign([line.text for line in lines], warning)),
        "danger": warning is not None,
        "careful": needs_care(f"{text}\n{copied or ''}"),
        "picture": unread_picture([block for block in blocks if block.picture]) if look_again else None,
        "bus": bus,
        "partial": bool(lines and agreed and agreed.missing),
        "can_explain": meanings_are_on() and not bus and not (agreed and agreed.missing),
    }


class SignText(BaseModel):
    """The lines Padi read aloud, as /api/photo gave them."""

    lines: list[SignLine] = Field(min_length=1, max_length=MOST_LINES)
    careful: bool


@app.post("/api/sign-meaning")
def sign_meaning(sign: SignText) -> dict[str, object]:
    """What Padi says if the learner asks what the sign means. Nothing is saved."""
    if not meanings_are_on():
        raise HTTPException(404, "Sign meanings are turned off.")
    return {"say": as_json(find_meaning(sign.lines, sign.careful).say)}


@app.get("/api/photo-guide")
def photo_guide() -> dict[str, list[dict[str, object]]]:
    """Padi's own lines for the photo screens, to load before they are needed."""
    return {name: as_json(speeches) for name, speeches in lesson.photo_guide().items()}


@app.get("/api/choose-words")
def choose_lesson_words(
    words: Annotated[list[TamilWord], Query(min_length=1, max_length=MOST_TO_CHECK)],
) -> dict[str, list[dict[str, str | None]]]:
    """Pick words for a lesson. An empty list means no lesson."""
    return {"words": [asdict(word) for word in choose_words(words)]}


@app.get("/api/practice-words")
def practice_words(
    letters: Annotated[list[TamilLetter], Query(min_length=1, max_length=MOST_LETTERS)],
) -> dict[str, list[str]]:
    """Words from our own list with letters this learner finds hard. Nothing is saved.

    The browser sends only the letters, and leaves out the words the learner knows.
    """
    return {"words": suggest_words(letters)}


@app.post("/api/listen")
async def listen(request: Request) -> dict[str, str]:
    """For the recording test page: return what Saaras heard, with no checking."""
    if is_live():
        raise HTTPException(404, "Only for testing.")
    audio = await read_audio(request)
    if not audio:
        raise HTTPException(400, "The recording is empty.")
    return {"heard": await hear(request, audio)}


def as_json(speeches: Iterable[lesson.Speech]) -> list[dict[str, object]]:
    return [{**asdict(speech), "english": ENGLISH.get(speech.text)} for speech in speeches]


@app.get("/api/lesson")
def plan_lesson(
    words: Annotated[list[TamilWord], Query(min_length=1, max_length=lesson.MOST_WORDS)],
) -> dict[str, object]:
    """Everything the browser needs before a lesson starts."""
    return {
        "words": [{"text": word, "parts": split_word(word)} for word in words],
        "first_opening": as_json(lesson.opening(first_time=True)),
        "opening": as_json(lesson.opening(first_time=False)),
        "next_word": as_json(lesson.next_word()),
        "reminder": as_json(lesson.reminder()),
        "goodbye": {
            "some_read": as_json(lesson.goodbye(any_read=True)),
            "none_read": as_json(lesson.goodbye(any_read=False)),
        },
        "errors": {
            "offline": as_json([lesson.Speech(NO_INTERNET)]),
            "other": as_json([lesson.Speech(OTHER_ERROR)]),
            "mic": as_json([lesson.Speech(MIC_BLOCKED)]),
            "slow": as_json([lesson.Speech(COULD_NOT_HEAR)]),
            "limit_today": as_json([lesson.Speech(LIMIT_TODAY)]),
            "limit_hour": as_json([lesson.Speech(LIMIT_HOUR)]),
        },
        "load": as_json(lesson.everything_for(words)),
    }


@app.get("/api/ending")
def end_lesson(
    any_read: bool,
    first_try: Annotated[list[TamilWord], Query(max_length=lesson.MOST_WORDS)] = [],  # noqa: B006
) -> dict[str, object]:
    """What Padi says at the end. first_try holds the words read without a miss."""
    return {"say": as_json(lesson.ending(first_try, any_read))}


@app.post("/api/attempt")
async def attempt(
    request: Request,
    word: Word,
    misses: Annotated[int, Query(ge=0, lt=lesson.MOST_MISSES)] = 0,
    not_heard: Annotated[int, Query(ge=0, lt=lesson.MOST_NOT_HEARD)] = 0,
    also: Word | None = None,
    background: Annotated[float | None, Query(ge=-200, le=0)] = None,
) -> dict[str, object]:
    """Check one try at a word and say what happens next.

    If Saaras is too slow or down, Padi says she couldn't hear, and no count changes.
    An empty body means the browser found the clip too short or too quiet. That
    is "couldn't hear", and Saaras is not called. also is what Saaras
    hears when Bulbul says this word, if that is not the printed form. It comes from
    choose_words, never from the learner's reading. background is how loud the sound around
    the word is, in dB (checker.py). Words that may be somebody else's are not sent back.
    """
    audio = await read_audio(request)
    before = lesson.Progress(misses, not_heard)
    try:
        heard = await hear(request, audio) if audio else ""
    except NoAnswer as error:
        log.warning("%s", error)
        heard, turn = "", lesson.no_answer(before)
    else:
        verdict = check(heard, word, [also] if also else [], background)
        if verdict is Verdict.NOT_HEARD:
            heard = ""  # so the browser can't count it as a try
        turn = lesson.take_turn(word, verdict, before)
    return {
        "heard": heard,
        "misses": turn.progress.misses,
        "not_heard": turn.progress.not_heard,
        "outcome": turn.outcome.value,
        "say": as_json(turn.say),
    }


def check_padi_says(text: str) -> bool:
    """Allow Padi's own lines, short Tamil words, and a sign or its meaning. Refuse the rest.

    Returns False for a line of a sign or its meaning, which must not be saved.
    """
    if text in ALL_LINES or (len(text) <= 40 and " " not in text and re.match(TAMIL_WORD, text)):
        return True
    try:
        sign_line(text)
    except ValueError:
        raise HTTPException(422, "Padi can only say its own lines and the words on a sign.") from None
    return False


@app.post("/api/stall", status_code=204)
def sound_stalled(
    text: Annotated[str, Query(max_length=200)],
    at: Annotated[float, Query(ge=0, le=600)],
    slow: bool = False,
) -> None:
    """Log a sound that froze on the phone, so the cause can be found later."""
    may_keep = check_padi_says(text)
    log.warning("Sound froze at %.2f s (slow=%s): %s", at, slow, text if may_keep else "a line of a sign")


@app.get("/api/speech")
def speech(
    text: Annotated[str, Query(max_length=200)],
    slow: bool = False,
    help_in: Annotated[str, Query(max_length=8)] = "ta",
) -> Response:
    """Audio for one of Padi's lines, one short Tamil word, or one line of a sign.

    text is always the Tamil one. help_in only changes the sound of Padi's own lines. If there is
    no such sound, the Tamil one is played, and not kept, so a repaired one is used next time.
    """
    keep = check_padi_says(text)
    if help_in != "ta" and text in ALL_LINES:
        ready = saved_help(text, help_in)
        if ready:
            return Response(ready, media_type="audio/mpeg", headers={"Cache-Control": "max-age=86400"})
        return Response(speak(text), media_type="audio/mpeg", headers={"Cache-Control": "no-store"})
    audio = speak(text, SLOWEST_PACE if slow else NORMAL_PACE, keep)
    return Response(audio, media_type="audio/mpeg", headers={"Cache-Control": "max-age=86400" if keep else "no-store"})


# Last, so that it never hides an address above. In development, Vite serves the page.
if is_live():
    app.mount("/", StaticFiles(directory=PAGE_FOLDER, html=True))
