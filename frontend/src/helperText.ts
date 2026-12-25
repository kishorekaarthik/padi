/**
 * Everything written on the helper's screens. Edit the wording here and nowhere else.
 * These lines are read, not spoken. Padi's spoken lines are in backend/spoken_lines.py.
 */
import type { ProblemKind } from "./api";

export const TEXT = {
  // Take a photo of a board
  photoTitle: "ஒரு போர்டை படம் எடுங்க",
  // A bus board or a shop board
  photoHint: "பஸ் போர்டு, கடை போர்டு மாதிரி",
  // Please don't photograph these
  warningTitle: "இதெல்லாம் படம் எடுக்காதீங்க",
  // ID card, ration card, bank papers, doctor's prescription
  warnings: ["ஆதார், ID கார்டு", "ரேஷன் கார்டு", "பேங்க் பேப்பர்", "டாக்டர் சீட்டு"],
  // Take a photo / Choose from the phone
  take: "படம் எடுங்க",
  choose: "ஃபோன்ல இருந்து",
  back: "பின்னாடி", // Back
  // Can you read the board clearly?
  checkTitle: "போர்டு தெளிவா தெரியுதா?",
  usePhoto: "ஆமா, இது போதும்", // Yes, this will do
  retake: "மறுபடியும் எடுங்க", // Take it again
  // Reading the words in the photo. Please wait a little
  reading: "படத்துல இருக்கற வார்த்தைய படிக்கிறோம். கொஞ்சம் இருங்க",

  // Pick the words to teach
  pickTitle: "சொல்லிக்கொடுக்க வார்த்தை எடுங்க",
  // If a spelling is wrong, touch the pencil to fix it. Leave out people's names
  pickHint: "எழுத்து தப்பா இருந்தா பென்சிலை தொட்டு மாத்துங்க. ஆளுங்க பேரு வேண்டாம்.",
  // {n} words ({least} to {most})
  picked: (n: number, least: number, most: number) =>
    least === most ? `${n} / ${most} வார்த்தை` : `${n} வார்த்தை (${least}–${most})`,
  fix: "எழுத்தை மாத்துங்க", // Fix the spelling
  done: "சரி", // OK
  onlyTamil: "தமிழ் எழுத்து மட்டும் எழுதுங்க", // Tamil letters only
  sameWord: "இந்த வார்த்தை ஏற்கனவே இருக்கு", // This word is already here
  next: "அடுத்து", // Next
  otherPhoto: "வேற படம்", // Another photo

  // Now you read each word aloud
  readTitle: "இப்போ நீங்க சத்தமா படிங்க",
  // Hold the button and read this word. Let's see if it is heard properly.
  // Don't write படிக்கு for "to Padi": it looks like a misspelt படிங்க.
  readHint: "பட்டன அழுத்திட்டே இந்த வார்த்தைய படிங்க. சரியா கேக்குதான்னு பாக்கலாம்.",
  readResult: {
    works: "நல்லா கேட்டுச்சு", // Heard it well
    "try again": "சரியா புரியல. இன்னொரு தடவை படிங்க", // Didn't catch that. Read it once more
    // This word isn't coming through clearly. It's not your mistake. Let's leave it out today
    "leave out": "இந்த வார்த்தை சரியா புரியல. உங்க மேல தப்பு இல்ல. இன்னைக்கு இத விட்டுடலாம்.",
    "not heard": "சரியா கேக்கல, கொஞ்சம் சத்தமா சொல்லுங்க", // Couldn't hear. Say it a little louder
  },
  // Some words were left out. Please pick others
  pickMore: "சில வார்த்தைய விட்டுட்டோம். வேற வார்த்தை எடுங்க.",
  // None of these words worked. Try a photo of another board
  noneLeft: "இந்த போர்டுல இருக்கற வார்த்தை எதுவும் சரியா கேக்கல. வேற போர்டை படம் எடுங்க.",

  // Getting the voice ready
  preparing: "படியோட குரல ரெடி பண்றோம்",
  // Give the phone to the person who will read
  handTitle: "ஃபோனை படிக்கிறவங்க கிட்ட குடுங்க",
  // Tell them to hold the mic button while reading
  handHint: "மைக் பட்டன அழுத்திட்டே படிக்கணும்னு அவங்க கிட்ட சொல்லுங்க.",
  handed: "குடுத்தாச்சு", // Done, I gave it
  again: "மறுபடியும்", // Try again

  // On the learner's screen
  start: "தொடங்கலாம்", // Let's start
  // For the helper: no sound is heard. Please check the mic
  checkMic: "உதவி பண்றவங்களுக்கு: சத்தம் கேக்கல. மைக்கை பாருங்க.",
};

export const PROBLEMS: Record<ProblemKind, string> = {
  // No Tamil words in this photo. Go closer to the board and try again
  noTamil: "இந்த படத்துல தமிழ் வார்த்தை எதுவும் கிடைக்கல. போர்டு கிட்ட போய் இன்னொரு படம் எடுங்க.",
  // This photo could not be opened. Try another
  badPhoto: "இந்த படத்தை திறக்க முடியல. வேற படம் எடுத்து பாருங்க.",
  // The camera did not open. Try again, or choose a photo from the phone
  camera: "கேமரா திறக்கல. மறுபடியும் முயற்சி பண்ணுங்க, இல்லன்னா ஃபோன்ல இருக்கற படத்த எடுங்க.",
  // No permission for the camera, that's all right. Choose a photo from the phone. To use the
  // camera, allow it in Chrome. If there are floating buttons, turn them off
  cameraBlocked:
    "கேமராவுக்கு அனுமதி இல்ல, பரவாயில்ல. ஃபோன்ல இருக்கற படத்த எடுங்க. கேமரா வேணும்னா Chrome-ல அனுமதி குடுங்க. திரையில மிதக்குற பட்டன் இருந்தா அத ஆஃப் பண்ணுங்க.",
  // No internet. Check the connection and try again
  offline: "இன்டர்நெட் இல்ல. கனெக்ஷனை பாத்துட்டு மறுபடியும் முயற்சி பண்ணுங்க.",
  // Not working right now. Try again in a little while
  service: "இப்போ வேலை செய்யல. கொஞ்ச நேரம் கழிச்சு மறுபடியும் முயற்சி பண்ணுங்க.",
  // Padi's voice did not play. Try again
  voice: "படியோட குரல் வரல. மறுபடியும் முயற்சி பண்ணுங்க.",
  // The mic is blocked. Allow it, or turn off floating buttons, then try again
  mic: "மைக் வேலை செய்யல. மைக்குக்கு அனுமதி குடுங்க. திரையில மிதக்குற பட்டன் இருந்தா அத ஆஃப் பண்ணிட்டு மறுபடியும் முயற்சி பண்ணுங்க.",
};
