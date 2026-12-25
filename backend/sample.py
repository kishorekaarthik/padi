"""The sample signs, for trying Padi without a photo, for example by the judges.

It is our own drawing (frontend/src/sampleSign.ts) and its words are known to be right, so
Document AI and the word checks are not needed. All its audio is built in, so only the
learner's recordings use credits.

The second sign is for the demo of a later day. Two of its words are from the first sign.
"""

from backend.lesson import everything_for
from backend.sarvam.document_reader import Block
from backend.spoken_lines import ALL_LINES

SAMPLE_WORDS = ("சேலம்", "கடலூர்", "மதுரை")
# No boxes, so the whole sign is shown above each word.
SAMPLE_BLOCKS = [Block("\n".join(SAMPLE_WORDS), None)]
LATER_WORDS = ("திருச்சி", "சேலம்", "மதுரை")
LATER_BLOCKS = [Block("\n".join(LATER_WORDS), None)]


def built_in_sounds() -> set[tuple[str, bool]]:
    """Every text that is saved in backend/voice, and whether it is said slowly."""
    lines = {(line, False) for line in (*ALL_LINES, *LATER_WORDS)}
    return lines | {(speech.text, speech.slow) for speech in everything_for(SAMPLE_WORDS)}
