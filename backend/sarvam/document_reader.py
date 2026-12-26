"""Document AI: read the Tamil text in a photo of a sign.

This is a job, not a single call: send the photo, wait until it is done, then ask
for the text. Everything stays in memory.
"""

import re
import time
import unicodedata
import uuid
from collections.abc import Sequence
from dataclasses import dataclass

from backend.checker import INVISIBLE
from backend.credits import PHOTO
from backend.sarvam.client import SarvamError, call_with_retry, get_client, options

MODEL = "sarvam-vision-v1"
LANGUAGE = "ta-IN"
PRODUCT = "Document AI"
TIMEOUT_SECONDS = 30  # for each request
LONGEST_WAIT_SECONDS = 45  # about 2 s in our tests. After this, the learner can press again
POLL_SECONDS = 1.5
FINISHED = {"completed", "partially_completed"}
FAILED = {"failed", "rejected"}

# Pictures come back as ![a description](a link), which is not text on the sign.
PICTURE = re.compile(r"!\[[^\]]*\]\([^)]*\)")
# For these blocks, Document AI may write its own description, even in Tamil. Reading one
# aloud could tell the learner something that isn't on the sign, so Padi never does. But it
# often tags a whole photo of a sign like this, so the text is still checked for danger.
DESCRIBED = {"image", "photograph", "chart", "diagram", "signature"}
# Tables come back as HTML. Each row becomes one line.
ROW_END = re.compile(r"</tr>|<br\s*/?>", re.IGNORECASE)
TAG = re.compile(r"<[^>]*>")
# Starts with a letter. Tamil digits and signs such as ௧ and ௹ are left out.
TAMIL = r"[\u0b83\u0b85-\u0bb9][\u0b82-\u0bcd\u0bd7]*"
TAMIL_WORD = re.compile(TAMIL)
# Five digits or more, however they are spaced: a phone or account number.
LONG_NUMBER = re.compile(r"\d(?:[\s\-./]?\d){4,}")
# What Padi reads aloud: Tamil words, and short numbers such as the bus number 21G.
# Numbers joined to something else are left out: COVID-19, 25/12, 10.30.
READ_ALOUD = re.compile(rf"{TAMIL}|(?<![\w\-./])\d{{1,4}}[A-Za-z]?(?![\w\-./]\w|\w)")
# On a bus, a number is most likely the route: up to 3 digits, such as 310, 21G or M70.
READ_ALOUD_ON_BUS = re.compile(rf"{TAMIL}|(?<![\w\-./])[A-Z]?\d{{1,3}}[A-Za-z]?(?![\w\-./]\w|\w)")
MOST_LINES = 12
LONGEST_LINE = 100  # characters

Box = tuple[float, float, float, float]  # left, top, right, bottom, each from 0 to 1


@dataclass(frozen=True)
class Block:
    """Text that stands together on the sign. Often this is several lines."""

    text: str
    box: Box | None  # where it is in the photo, if Document AI says
    picture: bool = False  # tagged as a picture, so the text may be invented


@dataclass(frozen=True)
class Line:
    text: str
    box: Box | None  # the box of the whole block, because lines don't have their own


def read_photo(photo: bytes, filename: str, content_type: str) -> list[Block]:
    """Return all text found in a JPG or PNG photo, and where it is. Some may be invented."""
    client = get_client()
    # The same key on a retry stops Sarvam from starting, and charging for, two jobs.
    job_key = str(uuid.uuid4())
    job = call_with_retry(
        PRODUCT,
        lambda: client.doc_ai.parse(
            file=[(filename, photo, content_type)],
            model=MODEL,
            language=LANGUAGE,
            output_format="md",
            idempotency_key=job_key,
            request_options=options(TIMEOUT_SECONDS),
        ),
        cost=PHOTO,
    )
    _wait_until_done(job.job_id)
    results = call_with_retry(
        PRODUCT,
        lambda: client.doc_ai.get_results(job.job_id, request_options=options(TIMEOUT_SECONDS)),
    )
    blocks = [
        block
        for document in results.documents or []
        for page in document.pages or []
        for block in sorted(page.blocks or [], key=lambda one: one.reading_order or 0)
    ]
    return [
        Block(block.text or "", _box(block.bbox_norm), (block.layout_tag or "").lower() in DESCRIBED)
        for block in blocks
    ]


def _box(corners: list[float] | None) -> Box | None:
    """Keep a box only if it makes sense. Without one, the whole photo is shown."""
    if not corners or len(corners) != 4:
        return None
    left, top, right, bottom = (min(1.0, max(0.0, corner)) for corner in corners)
    return (left, top, right, bottom) if left < right and top < bottom else None


def _clean(text: str) -> str:
    text = TAG.sub(" ", ROW_END.sub("\n", PICTURE.sub(" ", text)))
    text = unicodedata.normalize("NFC", text)
    return "".join(char for char in text if char not in INVISIBLE)


def unread_picture(blocks: Sequence[Block]) -> Box | None:
    """Where the largest picture is, if there is no Tamil text to read. It may be a sign.

    The browser then cuts out that part, makes it larger and sends it once more.
    """
    if tamil_lines(blocks):
        return None
    boxes = [block.box for block in blocks if block.picture and block.box]
    return max(boxes, key=lambda box: (box[2] - box[0]) * (box[3] - box[1]), default=None)


def tamil_lines(blocks: Sequence[Block], on_bus: bool = False, most: int = MOST_LINES) -> list[Line]:
    """The lines Padi reads aloud: Tamil words, with any short numbers beside them.

    A line with only a short number, such as a bus number, is kept if the sign also
    has Tamil. Phone numbers, English, Markdown marks and picture blocks are dropped.
    on_bus reads route numbers better: the same number on two boards is not a long number.
    """
    lines: list[Line] = []
    for block in blocks:
        if block.picture:
            continue
        text = _clean(block.text)
        for row in (text if on_bus else LONG_NUMBER.sub(" ", text)).split("\n"):
            words: list[str] = []
            for word in (READ_ALOUD_ON_BUS if on_bus else READ_ALOUD).findall(LONG_NUMBER.sub(" ", row)):
                if words and len(" ".join([*words, word])) > LONGEST_LINE:
                    lines.append(Line(" ".join(words), block.box))
                    words = []
                words.append(word)
            if words:
                lines.append(Line(" ".join(words), block.box))
    if not on_bus and not any(TAMIL_WORD.search(line.text) for line in lines):
        return []
    return lines[:most]


def tamil_words(text: str) -> list[str]:
    """List each Tamil word once, in reading order.

    English, numbers and Markdown marks are dropped. Tamil words in a heading are
    kept, because the biggest word on a sign often comes back as a heading.
    """
    return list(dict.fromkeys(TAMIL_WORD.findall(_clean(text))))


def _wait_until_done(job_id: str) -> None:
    client = get_client()
    deadline = time.monotonic() + LONGEST_WAIT_SECONDS
    while time.monotonic() < deadline:
        status = call_with_retry(
            PRODUCT,
            lambda: client.doc_ai.get_status(job_id, request_options=options(TIMEOUT_SECONDS)),
        ).status
        if status in FINISHED:
            return
        if status in FAILED:
            raise SarvamError(f"{PRODUCT}: Sarvam could not read this photo.")
        time.sleep(POLL_SECONDS)
    raise SarvamError(f"{PRODUCT}: reading the photo took too long.")
