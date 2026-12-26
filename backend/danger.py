"""Finds danger signs, such as அபாயம் or DANGER, by their words. No model is used.

Padi then says a fixed warning right away, and offers no lesson. The danger is the reason
to keep this simple: it works the same way every time, and needs no answer from Sarvam.

A list like this can never be complete, so no warning doesn't mean that a place is safe. When a
word could mean danger or not, it warns: a wrong warning costs a lesson, a missed one far more.
"""

import re
import unicodedata

from backend import spoken_lines as lines
from backend.checker import INVISIBLE

# Everyday uses of these words, where "don't go near" would be wrong or even harmful.
SAFE_ELECTRICITY = "இ?ரயில்|வாரிய|கட்டண|அலுவலக|பில்|பேருந்து|பஸ்|வாகன|ஆட்டோ|சேமி|சிக்கன|வீணா"
STABILISER = "சீராக்கி|ஸ்டெபிலை|ஸ்டெப்லை|ஸ்டபிலை|நிலைப்படுத்தி|stabili[sz]er"  # sold in shops
# "Not allowed", up to a few words later: குளிக்கவோ துணி துவைக்கவோ கூடாது
BANNED = r"[\s\S]{0,25}?(?:தடை|கூடாது|வேண்டாம்|ஆபத்|அனுமதி\s*(?:இல்லை|கிடையாது))"
DO_NOT = r"(?:do\s+not|don.?t|never)"


def _any_of(*patterns: str) -> re.Pattern[str]:
    return re.compile("|".join(patterns), re.IGNORECASE)


def _english(words: str) -> str:
    return rf"(?<![a-z])(?:{words})(?![a-z])"


# Words that only say there is a danger, not which one.
SOME_DANGER = _any_of(
    r"அபாய(?!(?:ச்)?\s*(?:சங்கிலி|மணி))",  # not the alarm chain in a train
    r"எ(?:ச்)?ச[ரற]ி(?:க்)?கை",  # also எச்சரிகை and எச்சறிக்கை
    r"ஆ(?:ப்)?பத்(?:து|தா|தி|தை)(?!(?:க்|க்கு|ல்)?\s*(?:கால|உதவ))",  # not an emergency exit
    r"உயிருக்கு\s*ஆ(?!தார)",  # உயிருக்கு ஆபத்து, also when the photo cuts it off
    r"[ஜச]ா(?:க்)?(?:கி)?[ரற]தை",  # also ஜாக்ரதை and ஜாகிரதை
    r"கவனம்|கவனமா|கவனமுட|கவனத்துட",  # not கவனிக்கவும் (please note)
    _english("danger(?:ous)?|warning|caution|beware|hazard(?:ous)?|unsafe"),
)
# Electricity, fire, poison, "don't touch", "don't drink" and "don't go near".
DO_NOT_TOUCH = _any_of(
    rf"மின்\s*சா[ரற](?![^\n]*(?:{SAFE_ELECTRICITY}))",
    r"மின்\s*சா(?![\u0b80-\u0bff])",  # மின்சாரம், cut off by the edge of the photo
    rf"மின்\s*(?:னழுத்த|அழுத்த)(?![^\n]*(?:{STABILISER}))",
    r"மின்\s*(?:கம்பி|வேலி|கசிவு|அதிர்ச்சி)|உயர்\s*அழுத்த|உயரழுத்த",
    r"கரண்ட்\s*(?:கம்பி|ஷாக்|பாய|இருக்)|ஷாக்\s*அடி",  # not ஷாக் அப்சார்பர்
    r"\d[\d,]{2,}\s*(?:வோல்ட்|volts?(?![a-z])|v(?![a-z]))|\d\s*(?:k\.?\s?v(?![a-z])|கே\.?\s*வி)",
    r"வி[ஷச](?:ம்|த்|ப்|வாயு|\s+)(?!\s*(?:முறிவு|மருத்துவ))",  # not விஷயம், or a cure
    r"நச்சு(?!ன)|அமில(?!ா)|ஆசிட்",  # not நச்சுனு (slang), or the name அமிலா
    r"(?:பூச்சி|எலி)\s*(?:க்)?\s*(?:கொல்லி|மருந்து)",
    r"(?<![\u0b80-\u0bff])தீ(?:ப்)?\s*(?:பற்ற|பற்று|பிடி)|வெடி\s*(?:பொருள்|மருந்து|குண்டு)|வெடிக்கும்",
    r"குடிநீர்\s*(?:அல்ல|இல்லை)|(?:நீர்|தண்ணீர்|தண்ணி)[\s\S]{0,25}?குடிக்க(?:ா(?:தீ|தே)|(?:க்)?\s*(?:கூடாது|வேண்டாம்|(?:உகந்த|ஏற்ற)\S*\s*(?:அல்ல|இல்லை)))",
    r"தொடா?(?:தீ|தே)|தொட(?:க்)?\s*கூடாது|தொட\s*வேண்டாம்",  # not தொடக்கப் பள்ளி or தொடர்
    r"நெருங்கா(?:தீ|தே)|(?:அருகில்|அருகே|கிட்ட)\s*(?:செல்லா|போகா|வரா)(?:தீ|தே)",
    _english(
        r"poison(?:ous)?|toxic|acid|pesticides?|high\s+voltage|electric\s+shock|electrocution|"
        rf"(?:in)?flammable|explosives?|{DO_NOT}\s+(?:touch|drink)|not\s+(?:fit\s+)?for\s+drinking|keep\s+away"
    ),
)
# These are dangerous places even if the sign has no word such as எச்சரிக்கை.
PLACE_DANGER = _any_of(
    r"நாய்(?:கள்)?\s*(?:கடிக்கும்|உள்ள|இருக்க)|வெறி\s*நாய்",  # not நாய் வளர்ப்பு, or a clinic for bites
    rf"(?:குளி(?:க்க|ப்ப)|நீந்த|நீச்சல்\s*அடி){BANNED}|(?:குளிக்க|நீந்த|இறங்க)ா(?:தீ|தே)|(?:நீரில்|தண்ணீரில்|குளத்தில்|ஆற்றில்|கடலில்)\s*இறங்க{BANNED}",
    r"ஆழ(?:ம்|மான|மாக)|(?:நீர்|நீர்ச்)\s*சுழல்|சுழல்\s*(?:உள்ள|அதிக)",  # not ஆழ்வார்
    r"பள்ளம்|பள்ளத்தி|பள்ளங்கள்|(?<![\u0b80-\u0bff])(?:(?:மரண|படு)(?:க்)?\s*)?குழி(?!த்துறை|த்தலை|\S*\s*பணியார)",  # not the town குழித்துறை
    r"தண்டவாள|இ?ர[யை]ில்\s*(?:வே)?\s*பாதை|ஆளில்லா\S*\s*(?:இ?ரயில்|லெவல்|கேட்|கடவு)",
    r"கடக்கா(?:தீ|தே)|கடக்க(?:க்)?\s*(?:கூடாது|வேண்டாம்)|கடப்பது\s*(?:குற்ற|தண்டனை)",
    r"வழுக்கும்|வழுக்கி|(?:மண்|நில)\s*(?:ச்)?\s*சரிவு|நிலச்சரிவு|பாறை(?:கள்)?\s*(?:விழ|விழு|உருள)|விபத்து\s*(?:பகுதி|மண்டல)",
    r"(?:யானை|சிறுத்தை|புலி|கரடி|விலங்கு)\S*\s*(?:நடமாட்ட|கடக்கும்)|(?:முதலை|பாம்பு)(?:கள்)?\s*(?:உள்ள|இருக்க|நடமாட்ட)",
    _english(
        rf"no\s+(?:swimming|bathing|diving)|{DO_NOT}\s+(?:swim|bathe|dive|cross)|deep\s+(?:water|pit|well|area)|"
        r"railway\s+(?:tracks?|lines?)|level\s+crossing|slippery|falling\s+rocks|landslides?|accident\s+(?:zone|area)"
    ),
)
# The next two only choose between the two warnings. Alone, they don't make a danger sign.
DANGEROUS_PLACE = _any_of(
    "ஆழ(?!்)|வளைவ|பள்ளம்|பள்ளத்|குழி|வழுக்|சரிவ|பாறை|கிணறு|கிணற்ற|குளிக்க|நீச்சல்|கடல்|அலைகள்|வெள்ள",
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
    place = PLACE_DANGER.search(text)
    if not place and not SOME_DANGER.search(text):
        return None
    if (place or DANGEROUS_PLACE.search(text)) and not MAY_BE_WORSE.search(text):
        return lines.DANGER_PLACE
    return lines.DANGER


# Most streets have electric wires, and Document AI likes to describe them.
WIRES = re.compile(r"மின்\s*(?:சார(?:க்)?\s*)?கம்பி(?:கள்)?")
BACKGROUND = re.compile(r"பின்னணி|பின்புற|பின்னால்|(?<![a-z])background", re.IGNORECASE)
QUOTES = re.compile("[\"“”‘’«»]")


def _without_background_wires(description: str) -> str:
    """Drop wires that a description puts in the background, so they alone give no warning.

    "Background" must come first in the same sentence. A sentence that quotes something is left
    as it is, because that may be the sign. Every other danger word still counts.
    """
    kept = []
    for sentence in re.split(r"(?<=[.!?\n])", unicodedata.normalize("NFC", description)):
        behind = BACKGROUND.search(sentence)
        if behind and not QUOTES.search(sentence):
            sentence = sentence[: behind.end()] + WIRES.sub(" ", sentence[behind.end() :])
        kept.append(sentence)
    return "".join(kept)


def photo_warning(on_sign: str, in_pictures: str, copied: str = "") -> str | None:
    """The warning for a photo. in_pictures is text that Document AI tagged as a picture.

    That text may be invented, but it is often the sign itself, so a danger word in it counts
    too. It can also describe the street around the sign, so it never gives the softer line.
    copied is what the second reader saw. A danger word that only one of them saw is enough.
    """
    if danger_line(_without_background_wires(in_pictures)):
        return lines.DANGER
    found = {danger_line(on_sign), danger_line(copied)}
    return next((line for line in (lines.DANGER, lines.DANGER_PLACE) if line in found), None)


def is_danger(text: str) -> bool:
    return danger_line(text) is not None
