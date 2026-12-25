"""Every line Padi can say. Edit the wording here and nowhere else.

A language model never writes or changes these while the app runs.
"""

AI_VOICE = "நான் பேசுறது கம்ப்யூட்டர் குரல், நிஜ மனுஷன் இல்ல"
START = "வாங்க, இன்னைக்கு கொஞ்சம் படிக்கலாம்"
SHOW_WORD = "இது என்னன்னு படிங்க"
CORRECT = "சூப்பர், சரியா படிச்சீங்க"
FIRST_MISS = "கொஞ்சம் தப்பா இருக்கு, பரவாயில்ல. இன்னொரு தடவை படிங்க"
SLOW_HELP = "நான் மெதுவா சொல்றேன், கேளுங்க"
THEIR_TURN = "இப்போ நீங்க சொல்லுங்க"
THIRD_MISS = "பரவாயில்ல, இத அடுத்த தடவை பாக்கலாம்"
COULD_NOT_HEAR = "சரியா கேக்கல, கொஞ்சம் சத்தமா சொல்லுங்க"

ALL_LINES = frozenset(
    {
        AI_VOICE,
        START,
        SHOW_WORD,
        CORRECT,
        FIRST_MISS,
        SLOW_HELP,
        THEIR_TURN,
        THIRD_MISS,
        COULD_NOT_HEAR,
    }
)
