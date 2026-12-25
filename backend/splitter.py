"""Splits a Tamil word into the parts people say, such as சேலம் into சே, லம்."""

import unicodedata

PULLI = "\u0bcd"  # the dot that removes a consonant's vowel, as in ம்
AYTHAM = "ஃ"


def letters(word: str) -> list[str]:
    """Group each letter with its vowel sign or pulli: சேலம் gives சே, ல, ம்."""
    result: list[str] = []
    for char in unicodedata.normalize("NFC", word):
        if unicodedata.category(char).startswith("M") and result:
            result[-1] += char
        else:
            result.append(char)
    return result


def split_word(text: str) -> list[str]:
    """Split into spoken parts. The helper can change the result.

    A consonant with pulli has no vowel of its own, so it joins the part before
    it. At the start of a word, as in ஸ்ரீ, it joins the part after it.
    """
    parts: list[str] = []
    for word in text.split():
        word_parts: list[str] = []
        waiting = ""  # letters without a vowel at the start of the word
        for letter in letters(word):
            has_no_vowel = letter.endswith(PULLI) or letter == AYTHAM
            if not has_no_vowel:
                word_parts.append(waiting + letter)
                waiting = ""
            elif word_parts:
                word_parts[-1] += letter
            else:
                waiting += letter
        if waiting:
            word_parts.append(waiting)
        parts.extend(word_parts)
    return parts
