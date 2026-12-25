"""Make the audio for Padi's own fixed lines, and keep it in backend/voice.

Run this after changing spoken_lines.py. Only new lines cost credits. Files for lines that
are no longer used are listed, not deleted.

    .venv/Scripts/python scripts/save_padi_voice.py
"""

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from backend.sarvam.text_to_speech import VOICE_FOLDER, file_name, speak
from backend.spoken_lines import ALL_LINES


def main() -> None:
    VOICE_FOLDER.mkdir(exist_ok=True)
    made = 0
    for line in sorted(ALL_LINES):
        target = VOICE_FOLDER / file_name(line)
        if not target.exists():
            target.write_bytes(speak(line))
            made += 1
    wanted = {file_name(line) for line in ALL_LINES}
    old = [path.name for path in VOICE_FOLDER.glob("*.mp3") if path.name not in wanted]
    size = sum(path.stat().st_size for path in VOICE_FOLDER.glob("*.mp3"))
    print(f"{len(ALL_LINES)} lines, {made} new, {size / 1_000_000:.1f} MB.")
    if old:
        print("No longer used:", *old, sep="\n  ")


if __name__ == "__main__":
    main()
