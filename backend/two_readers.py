"""Two readers for every photo: Document AI and gemma4. Padi only reads aloud what both saw.

Both can be wrong, but rarely in the same way. Document AI's text also counts when it is tagged
as a picture, which Padi never reads aloud on its own. Only code compares the two.

A missing "no" turns a sign into its opposite. So if one reader sees such a word and the other
doesn't, nothing on the sign is read.
"""

import logging
import os
import re
import time
import unicodedata
from collections.abc import Callable, Sequence
from concurrent.futures import ThreadPoolExecutor
from contextvars import copy_context
from dataclasses import dataclass, replace

from dotenv import load_dotenv

from backend.bus import COMPANY_WORDS, board_lines
from backend.checker import INVISIBLE
from backend.sarvam.document_reader import MOST_LINES, Block, Line, tamil_lines

log = logging.getLogger("uvicorn.error")

# For gemma4, from when both started. Document AI is always waited for. In 45 real looks on 26 Dec,
# gemma4 took 2.1 seconds at most, and was always the first to answer.
WAIT_SECONDS = 4.0
MOST_COMPARED = 60  # lines
MOST_JOINED = 3  # words that the other reader may have written as one

T = r"[\u0b80-\u0bff]"
# Words for no, not, don't and banned. வேகத்தடை is a speed breaker, and அல்லது means "or".
SAYS_NO = re.compile(
    rf"கூடா|(?<!வேகத்)(?<!வேகத்த)தடை|தடுக்கப்|இல்லை|இல்லா|வேண்டா|கிடையா|முடியாது|செல்லாது|தவிர்|மறுக்க|"
    rf"(?<!{T})அல்ல(?!து)|ாதே(?!{T})|ாதீ|ாதிர்"
)
# Not "No. 5" or "Phone No: 98..."
SAYS_NO_IN_ENGLISH = re.compile(
    r"(?<![a-z])(?:no(?![a-z])(?!\s*[.:\-]*\s*\d)|not|don.?t|never|prohibited|banned|forbidden)(?![a-z])",
    re.IGNORECASE,
)
# Document AI sometimes writes about the photo. Then only what it quotes is surely on the sign.
DESCRIPTION = re.compile(r"இந்த(?:ப்)?\s*(?:புகைப்)?படம்|படமானது|படத்தில்|காட்டுகிறது|\b(?:this|the)\s+(?:image|photo|picture)", re.IGNORECASE)
QUOTED = re.compile('["“”]([^"“”]+)["“”]')
INITIALS = re.compile(rf"(?<!{T}){T}{{1,4}}(?:\.\s?{T}{{1,4}})+(?!{T})")  # எம்.ஜி.ஆர்: right as a whole, or not at all
STUCK_NUMBER = re.compile(rf"\d[\d.,]*{T}+")  # 100மீ: without its number, மீ means nothing


@dataclass(frozen=True)
class Agreed:
    lines: list[Line]
    missing: bool  # at least one reader saw more than this
    no_word: bool  # they don't agree on a word such as "not", so nothing may be read


def two_readers_are_on() -> bool:
    """TWO_READERS=off goes back to Document AI alone."""
    load_dotenv()
    return os.getenv("TWO_READERS", "").strip().lower() != "off"


def read_both[Result](first: Callable[[], Result], second: Callable[[], str]) -> tuple[Result, str | None]:
    """Run both at the same time. None means that the second failed or took too long."""
    start = time.monotonic()
    pool = ThreadPoolExecutor(1)
    try:
        # copy_context tells the new thread who the visitor is, for the hourly limit.
        other = pool.submit(copy_context().run, second)
        result = first()
        try:
            return result, other.result(max(0.0, WAIT_SECONDS - (time.monotonic() - start)))
        except Exception as error:  # whatever went wrong, Padi goes on with Document AI alone
            log.warning("gemma4 gave no answer in time (%s).", type(error).__name__)
            return result, None
    finally:
        pool.shutdown(wait=False)


def _text_of_sign(block: Block) -> str:
    text = block.text
    if block.picture and DESCRIPTION.search(text):
        # Without quotes, the words of the sign may be anywhere in it. The rest then counts as missing.
        text = "\n".join(QUOTED.findall(text)) or text
    text = "".join(char for char in unicodedata.normalize("NFC", text) if char not in INVISIBLE)
    return INITIALS.sub(lambda name: re.sub(r"[.\s]", "", name[0]), text)


def agree(blocks: Sequence[Block], copied: str, bus: bool) -> Agreed:
    """Keep the words of gemma4 that Document AI saw too, in gemma4's lines.

    On a bus, the company's name and town are taken out of both first. So its town is only read
    if both saw it on another board.
    """
    saw = [replace(block, text=_text_of_sign(block), picture=False) for block in blocks]
    other = [Block(_text_of_sign(Block(copied, None)), None)]
    stuck = any(STUCK_NUMBER.search(block.text) for block in [*saw, *other])
    read = board_lines if bus else tamil_lines
    without = [[replace(block, text=STUCK_NUMBER.sub(" ", block.text)) for block in side] for side in (saw, other)]
    first, second = (read(side, most=MOST_COMPARED) for side in without)

    ours = [word for line in first for word in line.text.split()]
    theirs = [word for line in second for word in line.text.split()]
    same_ours, same_theirs = _same(ours, theirs), _same(theirs, ours)
    left_out = [word for word, same in [*zip(ours, same_ours), *zip(theirs, same_theirs)] if not same]
    count = [sum(len(SAYS_NO.findall(word)) for word in side) for side in (ours, theirs)]
    in_english = any(SAYS_NO_IN_ENGLISH.search(block.text) for block in [*saw, *other])
    no_word = (
        any(SAYS_NO.search(word) for word in left_out)
        or count[0] != count[1]
        or (in_english and count[0] == 0)  # the Tamil word for it may have been missed by both
    )

    boxes = {word: line.box for line in reversed(first) for word in line.text.split()}
    # A description of the photo may leave out words without saying so.
    described = any(block.picture and DESCRIPTION.search(block.text) for block in blocks)
    kept, at = [], 0
    for line in second:
        words = line.text.split()
        good = [word for number, word in enumerate(words, at) if same_theirs[number]]
        at += len(words)
        if good and not (bus and set(good) <= COMPANY_WORDS):  # a piece of the company's name
            kept.append(Line(" ".join(good), next((boxes[word] for word in good if word in boxes), None)))
    if not bus and not any(re.search(T, line.text) for line in kept):
        kept = []
    return Agreed(kept[:MOST_LINES], bool(left_out) or stuck or described or len(kept) > MOST_LINES, no_word)


def _same(words: list[str], others: list[str]) -> list[bool]:
    """Which words the other reader has too. Spaces between Tamil words may differ."""
    known = {"".join(group) for group in _groups(others)}
    same = [False] * len(words)
    for size in range(1, MOST_JOINED + 1):
        for start in range(len(words) - size + 1):
            group = words[start : start + size]
            if (size == 1 or _tamil(group)) and "".join(group) in known:
                same[start : start + size] = [True] * size
    return same


def _groups(words: list[str]) -> list[list[str]]:
    groups = [words[at : at + size] for size in range(1, MOST_JOINED + 1) for at in range(len(words) - size + 1)]
    return [group for group in groups if len(group) == 1 or _tamil(group)]


def _tamil(group: list[str]) -> bool:
    """Numbers are never joined: 3 and 10 are not 310."""
    return all(re.fullmatch(f"{T}+", word) for word in group)
