"""Document AI: read the Tamil text in a photo of a sign.

This is a job, not a single call: send the photo, wait until it is done, then
download a ZIP that holds the text. Everything stays in memory.
"""

import io
import re
import time
import unicodedata
import uuid
import zipfile

import httpx
from sarvamai.core.api_error import ApiError

from backend.checker import INVISIBLE
from backend.sarvam.client import SarvamError, call_with_retry, get_client, options

MODEL = "sarvam-vision-v1"
LANGUAGE = "ta-IN"
PRODUCT = "Document AI"
TIMEOUT_SECONDS = 30  # for each request
LONGEST_WAIT_SECONDS = 90  # for the whole job
POLL_SECONDS = 1.5
FINISHED = {"completed", "partially_completed"}
FAILED = {"failed", "rejected"}

# Pictures come back as ![a description](a link), which is not text on the sign.
PICTURE = re.compile(r"!\[[^\]]*\]\([^)]*\)")
# Starts with a letter. Tamil digits and signs such as ௧ and ௹ are left out.
TAMIL_WORD = re.compile(r"[\u0b83\u0b85-\u0bb9][\u0b82-\u0bcd\u0bd7]*")


def read_photo(photo: bytes, filename: str, content_type: str) -> str:
    """Return the text found in a JPG or PNG photo, as Markdown."""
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
    )
    _wait_until_done(job.job_id)
    link = call_with_retry(
        PRODUCT,
        lambda: client.doc_ai.get_download_url(
            job.job_id, request_options=options(TIMEOUT_SECONDS)
        ),
    )
    return _text_from_zip(call_with_retry(PRODUCT, lambda: _download(link)))


def tamil_words(text: str) -> list[str]:
    """List each Tamil word once, in reading order, for the helper to check.

    English, numbers and Markdown marks are dropped. Tamil words in a heading are
    kept, because the biggest word on a sign often comes back as a heading.
    """
    text = unicodedata.normalize("NFC", PICTURE.sub(" ", text))
    text = "".join(char for char in text if char not in INVISIBLE)
    return list(dict.fromkeys(TAMIL_WORD.findall(text)))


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


def _download(link: object) -> bytes:
    response = httpx.request(
        link.method, link.url, headers=link.headers or {}, timeout=TIMEOUT_SECONDS
    )
    if response.status_code >= 400:
        # Raise the SDK's error type, so the shared retry rule also applies here.
        raise ApiError(status_code=response.status_code)
    return response.content


def _text_from_zip(data: bytes) -> str:
    try:
        with zipfile.ZipFile(io.BytesIO(data)) as archive:
            pages = sorted(n for n in archive.namelist() if n.endswith(".md"))
            return "\n".join(archive.read(name).decode("utf-8") for name in pages)
    except (zipfile.BadZipFile, UnicodeDecodeError):
        raise SarvamError(f"{PRODUCT}: the result could not be opened.") from None
