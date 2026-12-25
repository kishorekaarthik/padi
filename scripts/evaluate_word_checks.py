"""Measure the two checks that decide if a word from a photo can be taught.

Usage: python scripts/evaluate_word_checks.py eval/clips.csv

A useful check keeps correct words and skips misspelt ones. Two tests:
1. The CSV: the correct names, and the words read wrong on purpose, used as misspellings.
2. Fresh words: Padi's checked word list, and the same words with one made-up spelling
   mistake each. Both checks are run on 40 of each, and Prism alone on all of them.

No recordings are used. Bulbul's voice only shows which words Saaras can hear, and
never counts as a person.
"""

import csv
import random
import re
import sys
from collections.abc import Callable
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
sys.stdout.reconfigure(encoding="utf-8")

from backend.sarvam.spelling import spelling_chances
from backend.sarvam.word_suggester import load_word_list
from backend.word_checks import SPELT_CORRECTLY, sounds_right

AT_ONCE = 4
SAMPLE = 40
IN_ONE_REQUEST = 50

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


def ask_prism(words: list[str]) -> dict[str, bool]:
    groups = [words[i:i + IN_ONE_REQUEST] for i in range(0, len(words), IN_ONE_REQUEST)]
    with ThreadPoolExecutor(AT_ONCE) as pool:
        chances = [chance for group in pool.map(spelling_chances, groups) for chance in group]
    return {word: chance >= SPELT_CORRECTLY for word, chance in zip(words, chances, strict=True)}


def ask_saaras(words: list[str]) -> dict[str, bool]:
    with ThreadPoolExecutor(AT_ONCE) as pool:
        return dict(zip(words, pool.map(sounds_right, words), strict=True))


def report(name: str, passes: Callable[[str], bool], correct: list[str], misspelt: list[str]) -> None:
    skipped = [word for word in correct if not passes(word)]
    let_through = [word for word in misspelt if passes(word)]
    print(f"  {name}: skipped {len(skipped)} of {len(correct)} correct words, "
          f"let through {len(let_through)} of {len(misspelt)} misspelt")
    print(f"     skipped: {' '.join(skipped[:12]) or '-'}   let through: {' '.join(let_through[:12]) or '-'}")


def compare(title: str, correct: list[str], misspelt: list[str]) -> None:
    words = correct + misspelt
    prism, sound = ask_prism(words), ask_saaras(words)
    print(f"\n{title}")
    report("Prism", lambda word: prism[word], correct, misspelt)
    report("Bulbul then Saaras", lambda word: sound[word], correct, misspelt)
    report("Both", lambda word: prism[word] and sound[word], correct, misspelt)


def main() -> int:
    with Path(sys.argv[1]).open(encoding="utf-8-sig", newline="") as file:
        rows = list(csv.DictReader(file))
    names = list(dict.fromkeys(row["printed"] for row in rows))
    compare("Words in the CSV", names, [row["said"] for row in rows if row["said"] != row["printed"]])

    pick = random.Random(1)  # the same words every time
    listed = [word for word in load_word_list() if " " not in word]
    wrong = [made for word in listed if (made := misspell(word, set(listed), pick))]
    compare("Fresh words", pick.sample(listed, SAMPLE), pick.sample(wrong, SAMPLE))
    prism = ask_prism(listed + wrong)
    report("Prism on all of them", lambda word: prism[word], listed, wrong)
    return 0


if __name__ == "__main__":
    sys.exit(main())
