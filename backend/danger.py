"""Finds danger signs, such as அபாயம் or DANGER, by their words. No model is used.

Padi then says a fixed warning right away, and offers no lesson. The danger is the reason
to keep this simple: it works the same way every time, and needs no answer from Sarvam.
"""

import re
import unicodedata

from backend.checker import INVISIBLE

# Everyday uses of these words, where "don't go near" would be wrong or even harmful.
SAFE_ELECTRICITY = "இ?ரயில்|வாரிய|கட்டண|அலுவலக|பில்|பேருந்து|பஸ்|வாகன|ஆட்டோ|சேமி|சிக்கன|வீணா"

DANGER = re.compile(
    "|".join(
        (
            r"அபாய(?!(?:ச்)?\s*(?:சங்கிலி|மணி))",  # not the alarm chain in a train
            r"எ(?:ச்)?ச[ரற]ி(?:க்)?கை",  # also எச்சரிகை and எச்சறிக்கை
            r"ஆ(?:ப்)?பத்(?:து|தா|தி|தை)(?!(?:க்|க்கு|ல்)?\s*(?:கால|உதவ))",  # not an emergency exit
            rf"மின்\s*சா[ரற](?![^\n]*(?:{SAFE_ELECTRICITY}))",
            r"மின்\s*(?:னழுத்த|அழுத்த|கம்பி|வேலி)|உயர்\s*அழுத்த|உயரழுத்த",
            r"வி[ஷச](?:ம்|த்|ப்|வாயு|\s+)(?!\s*(?:முறிவு|மருத்துவ))",  # not விஷயம், or a cure
            r"நச்சு|அமில|ஆசிட்",
            r"தொடா?(?:தீ|தே)|தொடக்?\s*கூடாது|தொட\s*வேண்டாம்",  # not தொடக்கப் பள்ளி or தொடர்
            r"நெருங்கா(?:தீ|தே)|(?:அருகில்|அருகே|கிட்ட)\s*(?:செல்லா|போகா|வரா)(?:தீ|தே)",
        )
    )
)
DANGER_ENGLISH = re.compile(
    r"(?<![a-z])(danger(ous)?|poison(ous)?|toxic|warning|high\s+voltage|electric\s+shock|"
    r"(do\s+not|don.?t)\s+touch|keep\s+away)(?![a-z])",
    re.IGNORECASE,
)


def is_danger(text: str) -> bool:
    text = "".join(char for char in unicodedata.normalize("NFC", text) if char not in INVISIBLE)
    return bool(DANGER.search(text) or DANGER_ENGLISH.search(text))
