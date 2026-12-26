"""gemma4, an image model on Sarvam's Token Factory: copies the text on a sign.

It reads more signs than Document AI, but it also invents fluent Tamil when a photo is bad. So
nothing it says is used alone: two_readers.py only keeps words that Document AI saw too.
"""

import base64

from backend.credits import PHOTO_COPIED
from backend.sarvam.client import call_with_retry, get_client, options

MODEL = "gemma4"
TIMEOUT_SECONDS = 6  # Padi stops waiting before this, see two_readers.py
MOST_TOKENS = 300
ASK = (
    "Copy the text written on the main sign in this photo, exactly as it is printed, letter by letter. "
    "One printed line per line. Do not translate, correct, complete or explain. Leave out any word you "
    "cannot read clearly. If you can read nothing, answer only NONE."
)


def copy_text(photo: bytes, content_type: str) -> str:
    """What gemma4 says is written on the sign. Some of it may be invented."""
    address = f"data:{content_type};base64,{base64.b64encode(photo).decode()}"
    asked = [{"type": "text", "text": ASK}, {"type": "image_url", "image_url": {"url": address}}]
    client = get_client()
    response = call_with_retry(
        "gemma4",
        lambda: client.chat.completions_v2(
            model=MODEL,
            messages=[{"role": "user", "content": asked}],
            temperature=0,
            max_tokens=MOST_TOKENS,
            request_options=options(TIMEOUT_SECONDS),
        ),
        cost=PHOTO_COPIED,
        tries=1,  # a second try would come too late
    )
    text = (response.choices[0].message.content if response.choices else "") or ""
    return "" if text.strip().strip(".").upper() == "NONE" else text
