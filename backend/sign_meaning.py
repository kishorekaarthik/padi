"""What Padi says when the learner asks what a sign means.

Off unless .env has SIGN_MEANINGS=on, because some sentences from 105B are still wrong.
Danger warnings don't depend on this: /api/photo adds them for every sign.

0. Danger signs: the fixed warning, see backend/danger.py.
1. Medicine, money, the law, or anything else that could hurt: Padi doesn't explain. She
   reads the sign again and says to check with someone.
2. Only a place or shop name: a fixed line.
3. Anything else: Sarvam 105B writes one sentence, and it is checked twice. If it fails, or
   Sarvam doesn't answer, Padi just reads the sign again.
   - Code rejects a wrong shape: too long, not Tamil, or a number that isn't on the sign.
     It also rejects commands like இரு instead of இருங்க, and an answer that mostly
     repeats the sign, which explains nothing.
   - Prism rejects a changed meaning. 105B once turned "stay at home" into "don't stay at
     home", which has the right shape. Prism misses some, so a wrong sentence can still
     get through.
"""

import os
import re
import unicodedata
from collections.abc import Sequence
from dataclasses import dataclass
from enum import Enum

from dotenv import load_dotenv

from backend import spoken_lines as lines
from backend.checker import normalise
from backend.danger import danger_line
from backend.lesson import Speech, read_sign
from backend.sarvam.client import SarvamError
from backend.sarvam.prism import chances
from backend.sarvam.sign_explainer import explain_sign

MOST_WORDS = 15  # 12 was too few for a shop's opening times
LONGEST_ANSWER = 100  # characters, the same as one line of a sign

# Chosen on 25 Dec from about 40 typed practice signs, not photos.
# Safety signs scored 0.47 or more and others 0.08 or less. The limit is low because being
# too careful does no harm.
NEEDS_CARE = 0.25
# A sign is only a name if both agree. The second question is needed because Prism takes
# தனித்திரு ("stay apart") for a town: 0.84 on the first question, but 0.36 on the second.
# Real names and bus boards scored 0.94 or more, then 0.04 or less.
ONLY_NAMES = 0.5
TELLS_SOMETHING = 0.15

# The most of an answer's words that may be copied from the sign. Padi has just read them.
MOST_COPIED = 0.7
# "it says", "it is written" and the ending before them, which are never on the sign
REPORTING = re.compile(r"(?:ன்னு|னு|ன்று|என்று|ன்னும்)?\s*(?:சொல்லுது|போட்டிருக்கு)$")

TRIES = 2  # if 105B's first answer is rejected, it gets one more

# Prism must think that a sentence says the same as the sign. On 25 Dec these limits kept 21
# of 21 good sentences and rejected 16 of 19 bad ones.
SAYS_THE_SAME = 0.5
SAYS_SOMETHING_ELSE = 0.5
SAME_QUESTIONS = (
    "Does the everyday sentence say the same as the sign, with nothing changed, missing or "
    "added? Ignore the ending சொல்லுது (it says), and the name of the office that put it up.",
    "Does the everyday sentence say something different from the sign or the opposite of it, "
    "such as do instead of don't, or leave out or add something?",
)

ABOUT = "The text of a sign in Tamil Nadu:\n"
QUESTIONS = (
    # Bus boards count as names, so 105B never rewrites a route. It once turned
    # "Tambaram via Guindy" into "Guindy via Tambaram".
    "Is there nothing on this sign except names of towns, villages, areas or shops? Bus "
    "numbers and the word வழி (via) beside place names are fine. Answer no if any line is "
    "a message, request, rule, instruction, opening time or notice, or a kind of place "
    "such as a toilet, library or bus stand.",
    "Does any line of this sign tell people something, such as a message, slogan, request, "
    "rule, instruction, opening time or notice? Names of towns, areas and shops, bus "
    "numbers and the word வழி (via) do not count.",
    "Is this sign about medicine or treatment, poison or chemicals, electricity, money, "
    "prices or loans, or the law, fines or police?",
)

# The start of a word is enough, because Tamil endings change: மருந்து, மருந்துகள்.
CARE_WORDS = re.compile(
    "|".join(
        (
            # medicine
            "மருந்", "மருத்துவ", "மாத்திரை", "சிகிச்சை", "தடுப்பூசி", "டாக்டர்", "மெடிக்கல்",
            # poison and danger
            "விஷம்", "விஷத்", "நச்சு", "பூச்சிக்கொல்லி", "பூச்சி மருந்", "ரசாயன", "அமில", "அபாய", "ஆபத்",
            # electricity
            "மின்சார", "மின்னழுத்த", "மின் அழுத்த", "உயர் அழுத்த", "மின்கம்ப", "மின்வேலி", "மின்மாற்றி", "வோல்ட்",
            # money
            "பணம்", "பணத்", "ரூபா", "₹", "வங்கி", "பேங்க்", "கடன்", "வட்டி", "கட்டண", "விலை", "ஏடிஎம்", "அடகு",
            "தள்ளுபடி", "லாட்டரி",
            # the law
            "சட்டம்", "சட்டத்", "சட்டப்", "சட்டவிரோத", "குற்ற", "தண்டன", "தண்டிக்க", "அபராத", "நீதிமன்ற",
            "போலீஸ்", "காவல்துறை", "காவல் துறை", "காவல் நிலைய", "வழக்கு", "அத்துமீற",
        )
    )
)
CARE_WORDS_ENGLISH = re.compile(
    r"(?<![a-z])(danger|poison|toxic|acid|pesticide|medicines?|medicals?|pharmacy|tablets?|"
    r"clinic|hospital|doctor|dr|volts?|kv|electric\w*|high voltage|bank|atm|loans?|cash|price|"
    r"rs|fees?|fine|penalty|police|court|law|legal|illegal|offence|prosecuted|trespass\w*)(?![a-z])",
    re.IGNORECASE,
)

TAMIL_LETTERS = r"\u0b82-\u0bd7"  # without the old Tamil digits, which nobody reads
ALLOWED = re.compile(rf"[{TAMIL_LETTERS}0-9A-Za-z ,]+")
# Numbers written as words, by how they start. ஒரு is left out, because it also means "a".
NUMBER_WORDS: tuple[tuple[int | None, tuple[str, ...]], ...] = (
    (1, ("ஒன்று", "ஒன்னு", "ஒண்ணு")),
    (2, ("இரண்டு", "ரெண்டு", "ரெண்டா")),
    (3, ("மூன்று", "மூணு", "மூனு", "மூணா")),
    (4, ("நான்கு", "நாலு", "நாலா")),
    (5, ("ஐந்து", "அஞ்சு", "அஞ்சா")),
    (6, ("ஆறு",)),
    (7, ("ஏழு", "ஏழா")),
    (8, ("எட்டு",)),
    (9, ("ஒன்பது", "ஒம்பது", "ஒன்பதா", "ஒம்பதா")),
    (10, ("பத்து",)),
    (100, ("நூறு",)),
    (1000, ("ஆயிரம்",)),
    # Longer numbers are only allowed if the sign has the same word.
    *((None, (start,)) for start in (
        "பதின", "பதினை", "பன்னி", "பன்னெ", "இருபத", "இருவத", "முப்பத", "நாற்பத", "நாப்பத",
        "ஐம்பத", "அம்பத", "அறுபத", "எழுபத", "எண்பத", "எம்பத", "தொண்ணூ", "நூத்த", "நூற்ற",
        "இருநூ", "முந்நூ", "முன்னூ", "ஆயிரத்", "லட்ச", "கோடி",
    )),
)


# Commands without the respectful ending: இரு, வீட்டிலிரு or பண்ணு, not இருங்க or பண்ணுங்க.
NOT_RESPECTFUL = re.compile(
    r"(?:[இி]ரு|(?<![\u0b80-\u0bff])(?:போ|வா|பண்ணு|செய்|நில்லு|போடு|குடு|கொடு|பாரு|விடு))"
    r"(?:ன்னு|னு)?(?![\u0b80-\u0bff])"
)


class Kind(Enum):
    DANGER = "danger"
    EXPLAINED = "explained"
    ONLY_A_NAME = "only a name"
    ASK_SOMEONE = "ask someone"
    UNCLEAR = "unclear"  # no answer, or a rejected one


@dataclass(frozen=True)
class Meaning:
    kind: Kind
    say: tuple[Speech, ...]


def meanings_are_on() -> bool:
    load_dotenv()
    return os.getenv("SIGN_MEANINGS", "").strip().lower() == "on"


def needs_care(text: str) -> bool:
    """Whether the sign has a word about medicine, poison, electricity, money or the law."""
    text = unicodedata.normalize("NFC", text)
    return bool(CARE_WORDS.search(text) or CARE_WORDS_ENGLISH.search(text))


def ask_prism(text: str) -> tuple[bool, bool]:
    """Whether the sign is only a name, and whether it needs care."""
    only_names, tells_something, care = chances(ABOUT + text, QUESTIONS)
    return only_names >= ONLY_NAMES and tells_something < TELLS_SOMETHING, care >= NEEDS_CARE


def _numbers_match(answer: str, sign: str) -> bool:
    """Whether every number in the answer is also on the sign, in digits or as a word."""
    # The whole number with its letter, so 21G on the sign doesn't allow 21 or 21H.
    on_sign = set(re.findall(r"\d+[A-Za-z]*", sign))
    if not set(re.findall(r"\d+[A-Za-z]*", answer)) <= on_sign:
        return False
    sign_words = sign.split()
    for word in answer.replace(",", " ").split():
        for value, starts in NUMBER_WORDS:
            if word.startswith(starts) and str(value) not in on_sign:
                if not any(printed.startswith(starts) for printed in sign_words):
                    return False
    return True


def tidy(answer: str, sign: str) -> str | None:
    """Return the sentence ready to be spoken, or None if it must not be used."""
    answer = unicodedata.normalize("NFC", answer).strip().strip("\"'“”‘’").rstrip(".!").strip()
    if len(answer) > LONGEST_ANSWER or len(answer.split()) > MOST_WORDS:
        return None
    # This also refuses a second sentence, because . ! ? and new lines aren't allowed.
    if not ALLOWED.fullmatch(answer) or not re.search(f"[{TAMIL_LETTERS}]", answer):
        return None
    # English letters are only allowed inside a number from the sign, such as 21G.
    if re.search("[A-Za-z]", re.sub(r"\d+[A-Za-z]*", "", answer)):
        return None
    if NOT_RESPECTFUL.search(answer):
        return None
    return answer if _numbers_match(answer, unicodedata.normalize("NFC", sign)) else None


def mostly_repeats(answer: str, sign: str) -> bool:
    """Whether the answer is mostly the sign's own words. Numbers don't count, because they
    must be copied."""
    printed = {normalise(word) for word in sign.split()}
    words = [normalise(word) for word in REPORTING.sub("", answer).replace(",", " ").split()]
    words = [word for word in words if not word[0].isdigit()]
    copied = sum(word in printed for word in words)
    return not words or copied / len(words) > MOST_COPIED


def split_joined(text: str) -> str:
    """Split இரு ("be") from the word before it: தனித்திரு becomes தனித்து இரு.

    Only for Prism, which doesn't understand the joined form. For sign_01 it gave a good
    sentence and its opposite the same score until the words were split.
    """
    text = re.sub(r"த்திரு(?![\u0b80-\u0bff])", "த்து இரு", text)
    return re.sub(r"லிரு(?![\u0b80-\u0bff])", "ல் இரு", text)


def says_the_same(answer: str, sign: str) -> bool:
    asked = {"sign": split_joined(sign), "everyday_sentence": answer}
    same, different = chances(asked, SAME_QUESTIONS)
    return same >= SAYS_THE_SAME and different < SAYS_SOMETHING_ELSE


def explain(sign_lines: Sequence[str]) -> str | None:
    """A sentence from 105B that passed every check, or None."""
    sign = "\n".join(sign_lines)
    for seed in range(1, TRIES + 1):
        answer = tidy(explain_sign(sign_lines, seed), sign)
        if answer and not mostly_repeats(answer, sign) and says_the_same(answer, sign):
            return answer
    return None


def find_meaning(sign_lines: Sequence[str], careful: bool = False) -> Meaning:
    """careful is True if a safety word was found in text that Padi doesn't read out."""
    sign = "\n".join(sign_lines)
    if warning := danger_line(sign):
        return Meaning(Kind.DANGER, read_sign(sign_lines, warning))
    read_again = read_sign(sign_lines)
    ask_someone = Meaning(Kind.ASK_SOMEONE, (*read_again, Speech(lines.ASK_SOMEONE)))
    if careful or needs_care(sign):
        return ask_someone
    try:
        only_a_name, care = ask_prism(sign)
        if care:
            return ask_someone
        if only_a_name:
            return Meaning(Kind.ONLY_A_NAME, (Speech(lines.ONLY_A_NAME),))
        answer = explain(sign_lines)
    except SarvamError:
        answer = None
    if answer is None:
        return Meaning(Kind.UNCLEAR, read_again)
    return Meaning(Kind.EXPLAINED, (Speech(answer),))
