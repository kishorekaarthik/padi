"""Padi's own lines in English, for learners who chose English help, and for the subtitles.

Written by hand. Each one stands beside the Tamil line it goes with, and a test fails if one is
missing. Words from a sign are never here: they are always said in Tamil.

For one more language, copy this file, translate it, and add it to help_voice.py.
"""

from backend import spoken_lines as tamil

LANGUAGE = "en-IN"  # Bulbul's name for it

LINES = {
    tamil.AI_VOICE: "My voice is a computer voice, not a real person.",
    tamil.START: "Come, let's read a little today.",
    tamil.SHOW_WORD: "Read what this says.",
    tamil.CORRECT: "Super, you read it right!",
    tamil.FIRST_MISS: "That wasn't quite right, no problem. Read it once more.",
    tamil.SLOW_HELP: "I'll say it slowly. Listen.",
    tamil.THEIR_TURN: "Now you say it.",
    tamil.THIRD_MISS: "No problem, we'll look at this one next time.",
    tamil.COULD_NOT_HEAR: "I couldn't hear you well. Please say it a little louder.",
    tamil.TOO_NOISY: "It's very noisy. Hold the phone close to your mouth and say it.",
    tamil.MIC_BUTTON: "Hold this button and read.",
    tamil.DEMO: "First I'll read it and show you. Watch.",
    tamil.NO_INTERNET: "There's no internet. Wait a little and press again.",
    tamil.OTHER_ERROR: "Something isn't working right. Please press again.",
    tamil.TAKE_PHOTO: "Press this button to take a photo of a sign.",
    tamil.NO_CARDS: "Please don't photograph Aadhaar cards or bank papers.",
    tamil.MIC_BLOCKED: "The mic isn't working, so I can't hear you read. Ask someone to turn the mic on.",
    tamil.HEAR_ONLY: "Or, to just hear the sign, press this speaker button.",
    tamil.CAMERA_BLOCKED: "The camera won't open, so we can't take a photo. Ask someone to turn the camera on.",
    tamil.FROM_PHONE: "Or press this button to choose a photo that is already on the phone.",
    tamil.IN_THE_FRAME: "Fit the sign inside that frame and take the photo.",
    tamil.LOOKING: "One moment, I'm looking at the sign.",
    tamil.NO_WORDS: "I can't read the letters. If this could be a dangerous place, don't go near. Ask someone nearby.",
    tamil.NOT_SURE: "This is how it looks to me. Please ask someone if it's right.",
    tamil.CANNOT_READ: "I can't read the letters.",
    tamil.SOME_MISSING: "I couldn't read some of the letters. Please ask someone.",
    tamil.ASK_CONDUCTOR: "Before you get on, please check once with the conductor.",
    tamil.SIGN_SAYS: "This is what it says.",
    tamil.OFFER: "Would you like to try reading it yourself now?",
    tamil.NO_LESSON: "No problem, maybe next time.",
    tamil.ONLY_A_NAME: "This is the name of a town or a shop.",
    tamil.ASK_SOMEONE: "Please ask someone to make sure about this.",
    tamil.DANGER: "This is dangerous. Don't touch it, don't go near.",
    tamil.DANGER_PLACE: "This is a dangerous place. Be careful.",
    tamil.ASK_MEANING: "To ask what this means, press the picture of akka.",
    tamil.GOODBYE_BUTTONS: "Press the orange button to read again, or the camera button for another sign.",
    tamil.YOU_KNOW_THIS: "You know this word. Hold the button and read it yourself.",
    tamil.SEEN_BEFORE: "We've seen this sign before, haven't we?",
    tamil.WELCOME_BACK: "Happy you came back! Let's look at the old word first.",
    tamil.LIMIT_TODAY: "That's enough for today. Let's meet again tomorrow.",
    tamil.LIMIT_HOUR: "Take a little rest. Let's meet again in an hour.",
    **{
        tamil.SUMMARY[count]: f"You read {number} on your own today."
        for count, number in enumerate(("one word", "two words", "three words", "four words", "five words"), start=1)
    },
    tamil.END_SOME_READ: "You read well today. See you tomorrow.",
    tamil.END_NONE_READ: "You tried today, and that's a big thing. See you tomorrow.",
}

# Tamil words inside a line. Bulbul only says them properly if they are written in Tamil.
SPOKEN_AS = {"Aadhaar": "ஆதார்", "akka": "அக்கா"}
