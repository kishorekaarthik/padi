"""Finds danger signs, such as அபாயம் or DANGER, by their words. No model is used.

Padi then says a fixed warning right away, and offers no lesson. The danger is the reason
to keep this simple: it works the same way every time, and needs no answer from Sarvam.
"""

import re
import unicodedata

from backend import spoken_lines as lines
from backend.checker import INVISIBLE

# Everyday uses of these words, where "don't go near" would be wrong or even harmful.
SAFE_ELECTRICITY = "இ?ரயில்|வாரிய|கட்டண|அலுவலக|பில்|பேருந்து|பஸ்|வாகன|ஆட்டோ|சேமி|சிக்கன|வீணா"


def _any_of(*patterns: str) -> re.Pattern[str]:
    return re.compile("|".join(patterns), re.IGNORECASE)


def _english(words: str) -> str:
    return rf"(?<![a-z])(?:{words})(?![a-z])"


# Words that only say there is a danger, not which one.
SOME_DANGER = _any_of(
    r"அபாய(?!(?:ச்)?\s*(?:சங்கிலி|மணி))",  # not the alarm chain in a train
    r"எ(?:ச்)?ச[ரற]ி(?:க்)?கை",  # also எச்சரிகை and எச்சறிக்கை
    r"ஆ(?:ப்)?பத்(?:து|தா|தி|தை)(?!(?:க்|க்கு|ல்)?\s*(?:கால|உதவ))",  # not an emergency exit
    _english("danger(?:ous)?|warning"),
)
# Electricity, poison, "don't touch" and "don't go near".
DO_NOT_TOUCH = _any_of(
    rf"மின்\s*சா[ரற](?![^\n]*(?:{SAFE_ELECTRICITY}))",
    r"மின்\s*(?:னழுத்த|அழுத்த|கம்பி|வேலி)|உயர்\s*அழுத்த|உயரழுத்த",
    r"வி[ஷச](?:ம்|த்|ப்|வாயு|\s+)(?!\s*(?:முறிவு|மருத்துவ))",  # not விஷயம், or a cure
    r"நச்சு|அமில|ஆசிட்",
    r"தொடா?(?:தீ|தே)|தொடக்?\s*கூடாது|தொட\s*வேண்டாம்",  # not தொடக்கப் பள்ளி or தொடர்
    r"நெருங்கா(?:தீ|தே)|(?:அருகில்|அருகே|கிட்ட)\s*(?:செல்லா|போகா|வரா)(?:தீ|தே)",
    _english(
        r"poison(?:ous)?|toxic|high\s+voltage|electric\s+shock|(?:do\s+not|don.?t)\s+touch|keep\s+away"
    ),
)
# The next two only choose between the two warnings. Alone, they don't make a danger sign.
DANGEROUS_PLACE = _any_of(
    "ஆழ|வளைவ|பள்ளம்|பள்ளத்|குழி|வழுக்|சரிவ|பாறை|கிணறு|கிணற்ற|குளிக்க|நீச்சல்|கடல்|அலைகள்|வெள்ள",
    r"(?<![\u0b80-\u0bff])சாலை|மெதுவா|வேகத்|விபத்து|கட்டுமான",  # not தொழிற்சாலை, a factory
    "நாய்|யானை|விலங்கு|பாம்பு|முதலை",
    _english(r"deep|water|bends?|curves?|pits?|slippery|dogs?|falling\s+rocks|swim\w*|road|go\s+slow"),
)
MAY_BE_WORSE = _any_of(
    "மின்|எரி|தீப்|வாயு|ரசாயன|வெடி", _english(r"electric\w*|volts?|gas|fire|chemicals?|explosives?"),
    r"\d\s*k?v(?![a-z])",
)


def danger_line(text: str) -> str | None:
    """The warning for this sign, or None if it isn't a danger sign.

    The softer line is only for a sign that clearly names a dangerous place. When unsure,
    Padi says not to touch it or go near.
    """
    text = "".join(char for char in unicodedata.normalize("NFC", text) if char not in INVISIBLE)
    if DO_NOT_TOUCH.search(text):
        return lines.DANGER
    if not SOME_DANGER.search(text):
        return None
    if DANGEROUS_PLACE.search(text) and not MAY_BE_WORSE.search(text):
        return lines.DANGER_PLACE
    return lines.DANGER


def photo_warning(on_sign: str, in_pictures: str) -> str | None:
    """The warning for a photo. in_pictures is text that Document AI tagged as a picture.

    That text may be invented, but it is often the sign itself, so a danger word in it counts
    too. It can also describe the street around the sign, so it never gives the softer line.
    """
    if danger_line(in_pictures):
        return lines.DANGER
    return danger_line(on_sign)


def is_danger(text: str) -> bool:
    return danger_line(text) is not None
