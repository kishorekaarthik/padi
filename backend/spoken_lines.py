"""Every line Padi can say. Edit the wording here and nowhere else.

A language model never writes or changes these while the app runs. The one spoken
sentence that isn't here is the meaning of a sign, which 105B writes (sign_meaning.py).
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
# The second time in a row that Padi couldn't hear
TOO_NOISY = "சத்தம் அதிகமா இருக்கு, ஃபோன வாய்கிட்ட வச்சு சொல்லுங்க"
MIC_BUTTON = "இந்த பட்டன அழுத்திட்டு படிங்க"
DEMO = "முதல்ல நான் படிச்சு காட்டுறேன், பாருங்க"
NO_INTERNET = "இன்டர்நெட் இல்ல, கொஞ்ச நேரம் கழிச்சு மறுபடியும் அழுத்துங்க"
OTHER_ERROR = "ஏதோ சரியா வேலை செய்யல, மறுபடியும் அழுத்துங்க"

# When the phone doesn't let Padi use the mic or the camera. Each pair says what is wrong, then
# another way to go on.
MIC_BLOCKED = "மைக் வேலை செய்யல, அதனால நீங்க படிக்கிறது எனக்கு கேக்காது. யாரையாவது மைக்க ஆன் பண்ண சொல்லுங்க"
HEAR_ONLY = "இல்லன்னா, போர்ட கேக்க மட்டும் இந்த ஸ்பீக்கர் பட்டன அழுத்துங்க"
CAMERA_BLOCKED = "கேமரா திறக்கல, அதனால படம் எடுக்க முடியாது. யாரையாவது கேமராவ ஆன் பண்ண சொல்லுங்க"
FROM_PHONE = "இல்லன்னா, போன்ல இருக்குற படத்த எடுக்க இந்த பட்டன அழுத்துங்க"

# Reading a sign aloud
TAKE_PHOTO = "போர்ட படம் எடுக்க இந்த பட்டன அழுத்துங்க"
NO_CARDS = "ஆதார் கார்டு, பேங்க் பேப்பர் எல்லாம் படம் எடுக்காதீங்க"
IN_THE_FRAME = "போர்ட அந்த கட்டத்துக்குள்ள வெச்சு படம் எடுங்க"
LOOKING = "கொஞ்சம் இருங்க, போர்ட பாக்குறேன்"
# Never ask anyone to go closer here. The sign Padi could not read may be a danger sign.
NO_WORDS = "எழுத்து சரியா தெரியல. ஆபத்தான இடமா இருந்தா கிட்ட போகாதீங்க, பக்கத்துல யாரையாவது கேளுங்க"
# Said first when the text only came from the second look at a photo, which is less sure
NOT_SURE = "எனக்கு இப்படி தான் தெரியுது, சரியான்னு யார்கிட்டயாவது கேட்டுக்கோங்க"
# The same without "don't go near", for a bus. ASK_CONDUCTOR comes after it
CANNOT_READ = "எழுத்து சரியா தெரியல"
# After reading only a part of a sign
SOME_MISSING = "சில எழுத்து எனக்கு தெரியல, யார்கிட்டயாவது கேட்டுக்கோங்க"
# After the boards on the front of a bus (bus.py). Padi never says which town it goes to
ASK_CONDUCTOR = "ஏறுறதுக்கு முன்னாடி கண்டக்டர்கிட்ட ஒரு தடவை கேட்டுக்கோங்க"
SIGN_SAYS = "இதுல இப்படி எழுதியிருக்கு"
OFFER = "இப்போ நீங்களே படிச்சு பாக்கலாமா?"
NO_LESSON = "பரவாயில்ல, அடுத்த தடவை பாக்கலாம்"
ONLY_A_NAME = "இது ஊர் இல்லன்னா கடை பேரு"
ASK_SOMEONE = "இத யாராவது ஒருத்தர்கிட்ட கேட்டு உறுதி பண்ணிக்கோங்க"
DANGER = "இது ஆபத்து, தொடாதீங்க, கிட்ட போகாதீங்க"
DANGER_PLACE = "இது ஆபத்தான இடம், ஜாக்கிரதையா இருங்க"
ASK_MEANING = "இதுக்கு என்ன அர்த்தம்னு கேக்க, அக்கா படத்த அழுத்துங்க"
# When the learner knows some of the words, or comes back
YOU_KNOW_THIS = "இந்த வார்த்தை உங்களுக்கு தெரியும், பட்டன அழுத்திட்டு நீங்களே படிங்க"
SEEN_BEFORE = "இந்த போர்ட முன்னாடியே பாத்தோம்ல"
WELCOME_BACK = "மறுபடியும் வந்ததுல சந்தோஷம், பழைய வார்த்தைய முதல்ல பாக்கலாம்"
GOODBYE_BUTTONS = "மறுபடியும் படிக்க ஆரஞ்சு பட்டன அழுத்துங்க, வேற போர்ட பாக்க கேமரா பட்டன அழுத்துங்க"

# When a limit on Sarvam credits is reached (credits.py)
LIMIT_TODAY = "இன்னைக்கு இவ்ளோ போதும், நாளைக்கு மறுபடியும் பாக்கலாம்"
LIMIT_HOUR = "கொஞ்சம் ரெஸ்ட் எடுங்க, ஒரு மணி நேரம் கழிச்சு மறுபடியும் பாக்கலாம்"

# How many words were read on the first try, from 1 to 5.
SUMMARY = {
    count: f"இன்னைக்கு {number} வார்த்தை நீங்களே படிச்சீங்க"
    for count, number in enumerate(("ஒரு", "ரெண்டு", "மூணு", "நாலு", "அஞ்சு"), start=1)
}
END_SOME_READ = "இன்னைக்கு நல்லா படிச்சீங்க, நாளைக்கு பாக்கலாம்"
END_NONE_READ = "இன்னைக்கு முயற்சி பண்ணீங்க, அதுவே பெரிய விஷயம். நாளைக்கு பாக்கலாம்"

# What each line means, for the subtitles on wide screens. Written by hand, never spoken.
ENGLISH = {
    AI_VOICE: "My voice is a computer voice, not a real person.",
    START: "Come, let's read a little today.",
    SHOW_WORD: "Read what this says.",
    CORRECT: "Super, you read it right!",
    FIRST_MISS: "That was a little off, no problem. Read it once more.",
    SLOW_HELP: "I'll say it slowly. Listen.",
    THEIR_TURN: "Now you say it.",
    THIRD_MISS: "No problem, we'll look at this one next time.",
    COULD_NOT_HEAR: "I couldn't hear you well. Please say it a little louder.",
    TOO_NOISY: "It's very noisy. Hold the phone close to your mouth and say it.",
    MIC_BUTTON: "Hold this button and read.",
    DEMO: "First I'll read it and show you. Watch.",
    NO_INTERNET: "There's no internet. Wait a little and press again.",
    OTHER_ERROR: "Something isn't working right. Please press again.",
    TAKE_PHOTO: "Press this button to take a photo of a sign.",
    NO_CARDS: "Please don't photograph Aadhaar cards or bank papers.",
    MIC_BLOCKED: "The mic isn't working, so I can't hear you read. Ask someone to turn the mic on.",
    HEAR_ONLY: "Or, to just hear the sign, press this speaker button.",
    CAMERA_BLOCKED: "The camera won't open, so we can't take a photo. Ask someone to turn the camera on.",
    FROM_PHONE: "Or press this button to choose a photo that is already on the phone.",
    IN_THE_FRAME: "Fit the sign inside that frame and take the photo.",
    LOOKING: "One moment, I'm looking at the sign.",
    NO_WORDS: "I can't make out the letters. If this could be a dangerous place, don't go near. Ask someone nearby.",
    NOT_SURE: "This is how it looks to me. Please ask someone if it's right.",
    CANNOT_READ: "I can't make out the letters.",
    SOME_MISSING: "I couldn't make out some of the letters. Please ask someone.",
    ASK_CONDUCTOR: "Before you get on, please check once with the conductor.",
    SIGN_SAYS: "This is what it says.",
    OFFER: "Shall we try reading it yourself now?",
    NO_LESSON: "No problem, we'll see next time.",
    ONLY_A_NAME: "This is the name of a town or a shop.",
    ASK_SOMEONE: "Please ask someone to make sure about this.",
    DANGER: "This is dangerous. Don't touch it, don't go near.",
    DANGER_PLACE: "This is a dangerous place. Be careful.",
    ASK_MEANING: "To ask what this means, press the picture of akka.",
    GOODBYE_BUTTONS: "Press the orange button to read again, or the camera button for another sign.",
    YOU_KNOW_THIS: "You know this word. Press the button and read it yourself.",
    SEEN_BEFORE: "We've seen this sign before, haven't we?",
    WELCOME_BACK: "Happy you came back! Let's look at the old word first.",
    LIMIT_TODAY: "That's enough for today. Let's meet again tomorrow.",
    LIMIT_HOUR: "Take a little rest. Let's meet again in an hour.",
    **{
        SUMMARY[count]: f"You read {number} on your own today."
        for count, number in enumerate(("one word", "two words", "three words", "four words", "five words"), start=1)
    },
    END_SOME_READ: "You read well today. See you tomorrow.",
    END_NONE_READ: "You tried today, and that's a big thing. See you tomorrow.",
}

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
        TOO_NOISY,
        MIC_BUTTON,
        DEMO,
        NO_INTERNET,
        OTHER_ERROR,
        TAKE_PHOTO,
        NO_CARDS,
        MIC_BLOCKED,
        HEAR_ONLY,
        CAMERA_BLOCKED,
        FROM_PHONE,
        IN_THE_FRAME,
        LOOKING,
        NO_WORDS,
        NOT_SURE,
        CANNOT_READ,
        SOME_MISSING,
        ASK_CONDUCTOR,
        SIGN_SAYS,
        OFFER,
        NO_LESSON,
        ONLY_A_NAME,
        ASK_SOMEONE,
        DANGER,
        DANGER_PLACE,
        ASK_MEANING,
        GOODBYE_BUTTONS,
        YOU_KNOW_THIS,
        SEEN_BEFORE,
        WELCOME_BACK,
        LIMIT_TODAY,
        LIMIT_HOUR,
        *SUMMARY.values(),
        END_SOME_READ,
        END_NONE_READ,
    }
)
