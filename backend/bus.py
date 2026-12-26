"""The front of a bus: which boards Padi may read, so that nobody gets on the wrong bus.

The bus company's own name has a town in it, such as விழுப்புரம் or மதுரை. The bus may not go
there, so Padi doesn't read that line. She never says which town the bus goes to either: she
reads the other boards, then tells the learner to ask the conductor.
"""

import re
from collections.abc import Sequence
from dataclasses import replace

from backend.sarvam.document_reader import MOST_LINES, Block, Line, tamil_lines

# போக்குவரத்துக் கழகம், in one word or two. Document AI sometimes misreads its first letters, so
# only the rest has to match. If it were missed, Padi would read the company's town.
COMPANY = re.compile(r"\S*குவரத்து(?:க்)?\s*கழகம்")
# What Document AI writes about a photo of a bus. Not a bus stand or a street with buses
DESCRIBED = re.compile(r"பேருந்தின்\s*முன்பு?|front\s+(?:view\s+)?of\s+(?:a|the)\s+(?:[a-z/]+\s+){0,3}bus(?!\s*(?:stand|station|stop))(?![a-z])", re.IGNORECASE)
# Words that can stand on a line of their own above the rest of the company's name
COMPANY_WORDS = {"தமிழ்நாடு", "அரசு", "மாநகர்", "மாநகரப்", "விரைவு", "விரைவுப்"}
NUMBER_PLATE = re.compile(r"\b[A-Z]{2}[\s-]*\d{1,2}[\s-]*[A-Z]{1,3}[\s-]*\d{1,4}\b")  # TN 32 N 5006
SPLIT_ROUTE = re.compile(r"(?<![\w\-./])(\d{1,3})[-/]([A-Z])(?![\w\-/])")  # 310-A


def is_bus_front(blocks: Sequence[Block]) -> bool:
    """Also counts text tagged as a picture. If that is wrong, Padi only says one line too many."""
    return any(COMPANY.search(block.text) or (block.picture and DESCRIBED.search(block.text)) for block in blocks)


def board_lines(blocks: Sequence[Block], most: int = MOST_LINES) -> list[Line]:
    """What Padi reads aloud on a bus: the boards and the route number, not the company's name."""
    cleaned = [
        replace(block, text=SPLIT_ROUTE.sub(r"\1\2", NUMBER_PLATE.sub(" ", block.text)))
        for block in blocks
    ]
    lines = tamil_lines(cleaned, on_bus=True, most=most)
    company = _company_lines([line.text for line in lines])
    return [line for number, line in enumerate(lines) if number not in company]


def _company_lines(texts: list[str]) -> set[int]:
    """Which lines belong to the company's name. The name can go over two or three lines."""
    found: set[int] = set()
    for number, text in enumerate(texts):
        last = number
        name = COMPANY.search(text)
        if not name and number + 1 < len(texts) and not COMPANY.search(texts[number + 1]):
            text = f"{text} {texts[number + 1]}"
            name = COMPANY.search(text)
            last = number + 1
        if not name:
            continue
        found.update((number, last))
        if number > 0 and set(texts[number - 1].split()) <= COMPANY_WORDS:
            found.add(number - 1)
        # No town after the name: one word on the next line may be it. If it is really another
        # board, Padi reads one word less, which is better than reading a wrong town.
        if not text[name.end() :].strip() and last + 1 < len(texts):
            if re.fullmatch(r"[\u0b80-\u0bff]+", texts[last + 1]):
                found.add(last + 1)
    return found
