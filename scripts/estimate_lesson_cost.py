"""Estimate the credits one photo lesson uses, by running one with real Sarvam calls.

It counts the same way as the live limits (backend/credits.py), starting with an empty sound
cache, as after a restart on Render. One run costs about as much as one lesson.

    .venv/Scripts/python scripts/estimate_lesson_cost.py path/to/sign.jpg path/to/clip.webm
"""

import argparse
import sys
import tempfile
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from fastapi.testclient import TestClient

from backend import credits
from backend.audio_length import webm_seconds
from backend.main import app
from backend.sarvam import text_to_speech

TRIES_PER_WORD = 2  # one miss, then right


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("sign", type=Path)
    parser.add_argument("clip", type=Path, help="a WebM recording of one word")
    args = parser.parse_args()
    api = TestClient(app)
    before = 0.0

    def step(name: str) -> None:
        nonlocal before
        print(f"{name:<34}{credits.used_today() - before:6.2f}")
        before = credits.used_today()

    def hear(speeches: list[dict]) -> None:
        for speech in speeches:
            query = {"text": speech["text"], "slow": speech["slow"]}
            api.get("/api/speech", params=query).raise_for_status()

    with tempfile.TemporaryDirectory() as empty:
        text_to_speech.CACHE_FOLDER = Path(empty)
        for lines in api.get("/api/photo-guide").json().values():
            hear(lines)
        step("Padi's own lines (built in)")
        sign = api.post("/api/photo", content=args.sign.read_bytes()).raise_for_status().json()
        step("Reading the photo")
        hear(sign["say"])
        step("Saying the sign aloud")
        chosen = api.get("/api/choose-words", params={"words": sign["words"][:8]}).json()["words"]
        words = [word["text"] for word in chosen]
        step(f"Checking {len(sign['words'][:8])} words")
        if not words:
            return print("Fewer than 2 words passed the checks, so there is no lesson.")
        hear(api.get("/api/lesson", params={"words": words}).json()["load"])
        step(f"Sounds for {len(words)} words")
        clip = args.clip.read_bytes()
        for word in words:
            for _ in range(TRIES_PER_WORD):
                headers = {"Content-Type": "audio/webm"}
                api.post("/api/attempt", params={"word": word}, content=clip, headers=headers).raise_for_status()
        step(f"{len(words) * TRIES_PER_WORD} recordings of {webm_seconds(clip) or 0:.1f} s")
        print(f"{'One lesson':<34}{credits.used_today():6.2f} credits")


if __name__ == "__main__":
    main()
