"""Measure how well Saaras and our checker judge real recordings.

Usage: python scripts/evaluate_saaras.py eval/clips.csv

CSV columns: file, speaker, printed, said, accepted (optional, split with |).
File paths are relative to the CSV. Use labels such as S1, never real names.
Rows whose speaker starts with "bulbul" are computer speech. They are reported
separately and never count as a person.

Saaras gets only the audio, model, mode and language, never the expected word.
"""

import csv
import json
import sys
import time
from concurrent.futures import ThreadPoolExecutor
from dataclasses import asdict, dataclass
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
sys.stdout.reconfigure(encoding="utf-8")

from backend.checker import Verdict, check, normalise
from backend.sarvam.client import SarvamError
from backend.sarvam.speech_to_text import transcribe

# WhatsApp voice notes are .opus or .ogg files.
AUDIO_TYPES = {
    ".m4a": "audio/mp4", ".mp4": "audio/mp4", ".mp3": "audio/mpeg", ".wav": "audio/wav",
    ".ogg": "audio/ogg", ".opus": "audio/ogg", ".webm": "audio/webm", ".aac": "audio/aac",
}
CLOSE_SOUNDS = {"ண or ன": "ணன", "ல, ள or ழ": "லளழ"}
AT_ONCE = 4
CATCH_TARGET = 0.7  # catch at least this share of mistakes
WRONG_MARK_TARGET = 0.2  # wrongly mark at most this share of correct words


@dataclass
class Result:
    file: str
    speaker: str
    printed: str
    said: str
    read_correctly: bool  # judged from what a person wrote in the CSV
    heard: str = ""
    verdict: str = ""
    seconds: float = 0.0
    error: str = ""


def evaluate(row: dict[str, str], folder: Path) -> Result:
    accepted = [word for word in (row.get("accepted") or "").split("|") if word.strip()]
    truth = check(row["said"], row["printed"], accepted) is Verdict.CORRECT
    result = Result(row["file"], row["speaker"], row["printed"], row["said"], truth)
    path = folder / row["file"]
    audio = path.read_bytes()
    start = time.perf_counter()
    try:
        # A plain name is sent, so the file name can't give the word away.
        result.heard = transcribe(audio, f"clip{path.suffix.lower()}", AUDIO_TYPES[path.suffix.lower()])
        result.verdict = check(result.heard, row["printed"], accepted).value
    except SarvamError as error:
        result.error = str(error)
    result.seconds = round(time.perf_counter() - start, 2)
    return result


def share(part: int, whole: int) -> str:
    return f"{part} of {whole} ({part / whole:.0%})" if whole else "no clips"


def summarise(title: str, results: list[Result], targets: bool = False) -> None:
    """Clips Saaras heard nothing in, and failed calls, are counted on their own."""
    judged = [r for r in results if r.verdict in (Verdict.CORRECT.value, Verdict.MISS.value)]
    wrong = [r for r in judged if not r.read_correctly]
    right = [r for r in judged if r.read_correctly]
    caught = sum(r.verdict == Verdict.MISS.value for r in wrong)
    wrongly_marked = sum(r.verdict == Verdict.MISS.value for r in right)
    print(f"\n{title}: {len(results)} clips")
    print(f"  Mistakes caught:               {share(caught, len(wrong))}")
    print(f"  Correct words wrongly marked:  {share(wrongly_marked, len(right))}")
    print(f"  Heard exactly what was said:   "
          f"{share(sum(normalise(r.heard) == normalise(r.said) for r in judged), len(judged))}")
    print(f"  Heard nothing: {sum(r.verdict == Verdict.NOT_HEARD.value for r in results)}, "
          f"failed calls: {sum(bool(r.error) for r in results)}")
    if targets and wrong and right:
        catch_met = caught / len(wrong) >= CATCH_TARGET
        mark_met = wrongly_marked / len(right) <= WRONG_MARK_TARGET
        print(f"  Target, catch at least 7 in 10 mistakes:        {'MET' if catch_met else 'MISSED'}")
        print(f"  Target, wrongly mark at most 2 in 10 correct:   {'MET' if mark_met else 'MISSED'}")


def problems(rows: list[dict[str, str]], folder: Path) -> list[str]:
    """Check the whole list first, so no credits are spent on a broken one."""
    found = []
    for number, row in enumerate(rows, start=2):
        if not all((row.get(name) or "").strip() for name in ("file", "speaker", "printed", "said")):
            found.append(f"line {number}: file, speaker, printed and said must all be filled in")
        elif Path(row["file"]).suffix.lower() not in AUDIO_TYPES:
            found.append(f"line {number}: {row['file']} is not a supported audio type")
    return found


def main() -> int:
    if len(sys.argv) != 2:
        print(__doc__)
        return 2
    csv_path = Path(sys.argv[1])
    with csv_path.open(encoding="utf-8-sig", newline="") as file:
        rows = list(csv.DictReader(file))
    found = problems(rows, csv_path.parent)
    if not found:
        missing = [row["file"] for row in rows if not (csv_path.parent / row["file"]).is_file()]
        rows = [row for row in rows if row["file"] not in missing]
        if missing:
            print(f"SKIPPED, no recording yet ({len(missing)}): {', '.join(missing)}\n")
    if found or not rows:
        print("Nothing was sent to Saaras:")
        print("\n".join(found) or "none of its recordings were found")
        return 2

    with ThreadPoolExecutor(AT_ONCE) as pool:
        results = list(pool.map(lambda row: evaluate(row, csv_path.parent), rows))

    print("RAW RESULTS")
    for r in results:
        print(f"{r.file} | {r.speaker} | printed {r.printed} | said {r.said} | "
              f"heard {r.heard or '(nothing)'} | {r.error or r.verdict} | {r.seconds:.2f} s")

    people = [r for r in results if not r.speaker.lower().startswith("bulbul")]
    computer = [r for r in results if r not in people]
    speakers = sorted({r.speaker for r in people})
    if people:
        summarise(f"ALL PEOPLE ({len(speakers)} speaker{'s' if len(speakers) != 1 else ''})", people, targets=True)
        for speaker in speakers:
            summarise(f"Speaker {speaker}", [r for r in people if r.speaker == speaker])
        for name, sounds in CLOSE_SOUNDS.items():
            summarise(f"Words with {name}", [r for r in people if set(sounds) & set(r.printed)])
        every_close_sound = set("".join(CLOSE_SOUNDS.values()))
        summarise("Words with none of these", [r for r in people if not every_close_sound & set(r.printed)])
        times = sorted(r.seconds for r in people if not r.error)
        if times:
            print(f"\nTime per call: fastest {times[0]:.2f} s, middle {times[len(times) // 2]:.2f} s, "
                  f"slowest {times[-1]:.2f} s ({AT_ONCE} at once)")
        judged_badly = [r for r in people if r.verdict and r.verdict != Verdict.NOT_HEARD.value
                        and (r.verdict == Verdict.CORRECT.value) != r.read_correctly]
        print("\nJudged wrongly:" if judged_badly else "\nJudged wrongly: none")
        for r in judged_badly:
            print(f"  {r.printed}: said {r.said}, heard {r.heard}")
    if computer:
        summarise("COMPUTER SPEECH ONLY (Bulbul, not a real speaker)", computer)

    raw_path = csv_path.with_name(f"{csv_path.stem}_results.json")
    raw_path.write_text(json.dumps([asdict(r) for r in results], ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"\nRaw results saved to {raw_path}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
