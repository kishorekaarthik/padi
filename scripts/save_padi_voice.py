"""Make the audio for Padi's own fixed lines, in Tamil and in the other help languages, and for the
sample sign. Keep it in backend/voice.

Run this after changing spoken_lines.py, spoken_lines_en.py or sample.py. Only new sounds cost credits.
Files for lines that are no longer used are listed, not deleted.

    .venv/Scripts/python scripts/save_padi_voice.py
"""

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from backend.help_voice import LANGUAGES, to_speak
from backend.sample import built_in_sounds
from backend.sarvam.text_to_speech import LANGUAGE, NORMAL_PACE, SLOWEST_PACE, VOICE_FOLDER, file_name, speak


def main() -> None:
    VOICE_FOLDER.mkdir(exist_ok=True)
    made = 0
    wanted: set[str] = set()
    sounds = [(text, SLOWEST_PACE if slow else NORMAL_PACE, LANGUAGE) for text, slow in sorted(built_in_sounds())]
    for name, words in LANGUAGES.items():
        sounds += [(to_speak(line, name), NORMAL_PACE, words.LANGUAGE) for line in words.LINES]
    for text, pace, language in sounds:
        target = VOICE_FOLDER / file_name(text, pace)
        wanted.add(target.name)
        if not target.exists():
            target.write_bytes(speak(text, pace, language=language))
            made += 1
    old = [path.name for path in VOICE_FOLDER.glob("*.mp3") if path.name not in wanted]
    size = sum(path.stat().st_size for path in VOICE_FOLDER.glob("*.mp3"))
    print(f"{len(wanted)} sounds, {made} new, {size / 1_000_000:.1f} MB.")
    if old:
        print("No longer used:", *old, sep="\n  ")


if __name__ == "__main__":
    main()
