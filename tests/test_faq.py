"""The README and the /about page must give visitors the same steps and answers."""

import html
import re
from pathlib import Path

from backend.sarvam.word_suggester import load_word_list
from backend.two_readers import WAIT_SECONDS

ROOT = Path(__file__).resolve().parents[1]
README = (ROOT / "README.md").read_text(encoding="utf-8")
PAGE = (ROOT / "frontend" / "about" / "index.html").read_text(encoding="utf-8")


def plain(text: str) -> str:
    text = re.sub(r"\]\([^)]*\)|<[^>]+>|^\s*(?:#+|\d+\.|-) |\*\*|\[", " ", text, flags=re.MULTILINE)
    text = re.sub(r"\s+", " ", html.unescape(text)).strip()
    return re.sub(r" (?=[.,:;)?!\"])|(?<=[(\"]) ", "", text)


def part(text: str, start: str, end: str) -> str:
    return plain(text.split(start, 1)[1].split(end, 1)[0])


def test_the_steps_are_the_same() -> None:
    steps = part(README, "## Try it in 2 minutes", "\n## ")
    assert steps and steps == part(PAGE, "<h2>Try it in 2 minutes</h2>", "<h2>")


def test_the_answers_are_the_same() -> None:
    answers = part(README, "\n## FAQ\n", "The same answers are on the website")
    assert answers.count("?") >= 13
    assert answers == part(PAGE, "<h2>FAQ</h2>", "<h2>")


def test_the_other_shared_parts_are_the_same() -> None:
    for title in ("Why not just use Google Lens?", "Which Sarvam products are used, and for what?"):
        text = part(README, f"\n## {title}\n", "\n## ")
        assert text and text == part(PAGE, f"<h2>{title}</h2>", "<h2>")
    status = part(README, "\n## Status\n", "While developing,")
    assert status and status == part(PAGE, "<h2>Status</h2>", '<p class="links">')


def test_the_main_idea_is_the_same() -> None:
    panel = (ROOT / "frontend" / "src" / "NeedHerLess.tsx").read_text(encoding="utf-8")
    promise = part(PAGE, '<p class="promise">', "</p>")
    assert promise in panel and promise in README.split("## ", 1)[0]
    steps = part(PAGE, '<ol class="two-steps">', "</ol>")
    assert steps == part(panel, '<ol className="two-steps">', "</ol>")


def test_numbers_that_come_from_the_code() -> None:
    assert f"our own list of {len(load_word_list())} words" in README
    assert f"takes more than {WAIT_SECONDS:g} seconds" in README
