"""Call each Sarvam product once, to prove the real connections work.

Usage: python scripts/smoke_test.py --photo path/to/sign.jpg
"""

import argparse
import mimetypes
import sys
import time
from collections.abc import Callable
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
sys.stdout.reconfigure(encoding="utf-8")

from backend.sarvam.client import SarvamError
from backend.sarvam.document_reader import read_photo, tamil_lines
from backend.sarvam.spelling import spelling_chances
from backend.sarvam.speech_to_text import transcribe
from backend.sarvam.text_to_speech import speak
from backend.sarvam.word_suggester import suggest_words

WORD = "சேலம்"


def run(name: str, call: Callable[[], object]) -> bool:
    start = time.perf_counter()
    try:
        result = call()
    except SarvamError as error:
        print(f"FAILED  {name}: {error}")
        return False
    print(f"OK      {name} ({time.perf_counter() - start:.1f} s): {result}")
    return True


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--photo", type=Path, help="a JPG or PNG photo of a Tamil sign")
    photo: Path | None = parser.parse_args().photo

    results = [
        run("Bulbul", lambda: f"{len(speak(WORD))} bytes of audio for {WORD}"),
        # Saaras listens to Bulbul here. This tests the connection, not accuracy.
        run("Saaras", lambda: transcribe(speak(WORD), "word.mp3", "audio/mpeg")),
        run("Sarvam Prism", lambda: spelling_chances(["சேலம்", "சேளம்"])),
        run("Sarvam 105B", lambda: suggest_words(["சேலம்", "கடலூர்", "சிதம்பரம்"])),
    ]
    if photo:
        kind = mimetypes.guess_type(photo.name)[0] or "image/jpeg"
        results.append(
            run("Document AI", lambda: tamil_lines(read_photo(photo.read_bytes(), photo.name, kind)))
        )
    else:
        print("SKIPPED Document AI: add --photo to test it.")
    return 0 if all(results) else 1


if __name__ == "__main__":
    sys.exit(main())
