"""The languages Padi can give help in, besides Tamil.

Only her own lines are here. Words from a sign, lesson words and slow parts are always in Tamil.
"""

import logging

from backend import spoken_lines_en
from backend.sarvam.text_to_speech import VOICE_FOLDER, file_name

log = logging.getLogger("uvicorn.error")

# The name the browser sends, and the file with the lines.
LANGUAGES = {"en": spoken_lines_en}


def to_speak(line: str, language: str) -> str:
    """The text for Bulbul, with any Tamil words written in Tamil. line is the Tamil line."""
    words = LANGUAGES[language]
    text = words.LINES[line]
    for written, spoken in words.SPOKEN_AS.items():
        text = text.replace(written, spoken)
    return text


def saved_help(line: str, language: str) -> bytes | None:
    """The saved sound of one of Padi's lines, or None if Tamil must be used instead.

    It is never made while the app runs, so choosing a language can't use credits.
    """
    if language not in LANGUAGES or line not in LANGUAGES[language].LINES:
        return None
    try:
        return (VOICE_FOLDER / file_name(to_speak(line, language))).read_bytes() or None
    except OSError:
        log.warning("No saved sound in %s for: %s", language, line)
        return None
