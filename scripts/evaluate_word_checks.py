"""Measure the two checks that decide if a word from a photo can be taught.

Usage: python scripts/evaluate_word_checks.py eval/clips.csv [photos of real signs]

A useful check keeps correct words and skips misspelt ones. The first check is spelling
(Prism), shown at several cutoffs. The second is hearing (Bulbul, then Saaras), as
explained in backend/word_checks.py. For photos, every word is taken as correct, so only
use signs that Document AI read without a mistake. Two more tests:
1. The CSV: the correct names, and the words read wrong on purpose, used as misspellings.
2. Fresh words: Padi's checked word list, and the same words with one made-up spelling
   mistake each, 40 of each.

No recordings are used. Bulbul's voice only shows which words Saaras can hear, and
never counts as a person.
"""

import csv
import random
import re
import sys
import time
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
sys.stdout.reconfigure(encoding="utf-8")

from backend.sarvam.document_reader import read_photo, tamil_lines, tamil_words
from backend.sarvam.spelling import spelling_chances
from backend.sarvam.word_suggester import load_word_list
from backend.word_checks import MOST_TO_CHECK, SPELT_CORRECTLY, LessonWord, check_hearing

AT_ONCE = 3
SECONDS_PER_WORD = 0.85  # two Saaras calls for each word
SAMPLE = 40
CUTOFFS = (0.2, 0.25, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9)

# Letters that look or sound alike, or a sign that is easy to lose in a photo.
LOOKALIKES = [
    ("ன", "ண"), ("ல", "ள"), ("ள", "ழ"), ("ர", "ற"), ("ி", "ீ"), ("ெ", "ே"), ("ொ", "ோ"),
    ("ு", "ூ"), ("ப", "ட"), ("க", "த"), ("ம", "ய"), ("ா", ""), ("்", ""),
]


def misspell(word: str, real_words: set[str], pick: random.Random) -> str | None:
    """Change one letter or sign. Returns None if every change gives a real word."""
    swaps = LOOKALIKES + [(b, a) for a, b in LOOKALIKES if b]
    changed = [
        word[: found.start()] + new + word[found.end():]
        for old, new in swaps
        for found in re.finditer(old, word)
    ]
    choices = [one for one in changed if one not in real_words]
    return pick.choice(choices) if choices else None


def ask_prism(words: list[str]) -> dict[str, float]:
    """Small groups, like the app, because the other words in a request change the answer a little."""
    groups = [words[i:i + MOST_TO_CHECK] for i in range(0, len(words), MOST_TO_CHECK)]
    with ThreadPoolExecutor(AT_ONCE) as pool:
        chances = [chance for group in pool.map(spelling_chances, groups) for chance in group]
    return dict(zip(words, chances, strict=True))


def ask_saaras(words: list[str]) -> dict[str, LessonWord | None]:
    """The hearing check, started slowly enough to stay under Saaras's limit of calls a minute."""
    began = time.monotonic()

    def one(numbered: tuple[int, str]) -> LessonWord | None:
        number, word = numbered
        time.sleep(max(0.0, began + number * SECONDS_PER_WORD - time.monotonic()))
        return check_hearing(word)

    with ThreadPoolExecutor(AT_ONCE) as pool:
        return dict(zip(words, pool.map(one, enumerate(words)), strict=True))


def compare(title: str, correct: list[str], misspelt: list[str], show_words: bool) -> None:
    words = correct + misspelt
    chances, heard = ask_prism(words), ask_saaras(words)
    print(f"\n{title}")
    for word in words if show_words else []:
        found = heard[word]
        hearing = "SKIPPED" if found is None else f"kept, {found.also} counts too" if found.also else "kept"
        print(f"  {'correct ' if word in correct else 'misspelt'} {word}: Prism {chances[word]:.2f}, hearing {hearing}")
    print("  Cutoff   Correct words kept   Misspelt words caught   (Prism alone, then both checks)")
    for cutoff in CUTOFFS:
        spelt = {word for word in words if chances[word] >= cutoff}
        both = {word for word in spelt if heard[word]}
        kept = [sum(word in good for word in correct) for good in (spelt, both)]
        caught = [sum(word not in good for word in misspelt) for good in (spelt, both)]
        now = "  <- used now" if cutoff == SPELT_CORRECTLY else ""
        print(f"  {cutoff:<8} {kept[0]}, {kept[1]} of {len(correct):<12} {caught[0]}, {caught[1]} of {len(misspelt)}{now}")


def main() -> int:
    for photo in map(Path, sys.argv[2:]):
        kind = "image/png" if photo.suffix.lower() == ".png" else "image/jpeg"
        lines = tamil_lines(read_photo(photo.read_bytes(), "sign" + photo.suffix.lower(), kind))
        compare(photo.name, tamil_words(" ".join(line.text for line in lines)), [], show_words=True)

    with Path(sys.argv[1]).open(encoding="utf-8-sig", newline="") as file:
        rows = list(csv.DictReader(file))
    names = list(dict.fromkeys(row["printed"] for row in rows))
    misread = [row["said"] for row in rows if row["said"] != row["printed"]]
    compare("Words in the CSV", names, misread, show_words=True)

    pick = random.Random(1)  # the same words every time
    listed = [word for word in load_word_list() if " " not in word]
    wrong = [made for word in listed if (made := misspell(word, set(listed), pick))]
    compare("Fresh words", pick.sample(listed, SAMPLE), pick.sample(wrong, SAMPLE), show_words=False)
    return 0


if __name__ == "__main__":
    sys.exit(main())
