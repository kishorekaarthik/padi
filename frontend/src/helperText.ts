/**
 * Everything written on the helper's screens, in Tamil and English. Edit it here and nowhere
 * else. The learner's screens have no writing except the word being taught.
 * These lines are read, not spoken. Padi's spoken lines are in backend/spoken_lines.py.
 */
import type { ProblemKind, Reading } from "./api";
import { LIMIT_TEXT } from "./LimitNote";

export type ProblemKey = ProblemKind | "danger" | "noneLeft" | "checkMic";

export type Wording = {
  photoTitle: string;
  photoHint: string;
  warningTitle: string;
  warnings: string[];
  take: string;
  choose: string;
  back: string;
  checkTitle: string;
  usePhoto: string;
  retake: string;
  reading: string;
  pickTitle: string;
  pickHint: string;
  picked: (n: number, least: number, most: number) => string;
  fix: string;
  done: string;
  onlyTamil: string;
  sameWord: string;
  next: string;
  otherPhoto: string;
  pickMore: string;
  readTitle: string;
  readHint: string;
  skip: string;
  readResult: Record<Reading["result"], string>;
  preparing: string;
  handTitle: string;
  handHint: string;
  handed: string;
  again: string;
  problems: Record<ProblemKey, string>;
};

const range = (least: number, most: number) => (least === most ? "" : ` (${least}–${most})`);

export const TAMIL: Wording = {
  photoTitle: "ஒரு போர்டை படம் எடுங்க",
  photoHint: "பஸ் போர்டு, கடை போர்டு மாதிரி",
  warningTitle: "இதெல்லாம் படம் எடுக்காதீங்க",
  warnings: ["ஆதார், ID கார்டு", "ரேஷன் கார்டு", "பேங்க் பேப்பர்", "டாக்டர் சீட்டு"],
  take: "படம் எடுங்க",
  choose: "ஃபோன்ல இருந்து",
  back: "பின்னாடி",
  checkTitle: "போர்டு தெளிவா தெரியுதா?",
  usePhoto: "ஆமா, இது போதும்",
  retake: "மறுபடியும் எடுங்க",
  reading: "படத்துல இருக்கற வார்த்தைய படிக்கிறோம். கொஞ்சம் இருங்க",

  pickTitle: "சொல்லிக்கொடுக்க வார்த்தை எடுங்க",
  pickHint: "எழுத்து தப்பா இருந்தா பென்சிலை தொட்டு மாத்துங்க.",
  picked: (n, least, most) =>
    least === most ? `${n} / ${most} வார்த்தை` : `${n} வார்த்தை${range(least, most)}`,
  fix: "எழுத்தை மாத்துங்க",
  done: "சரி",
  onlyTamil: "தமிழ் எழுத்து மட்டும் எழுதுங்க",
  sameWord: "இந்த வார்த்தை ஏற்கனவே இருக்கு",
  next: "அடுத்து",
  otherPhoto: "வேற படம்",
  pickMore: "சில வார்த்தைய விட்டுட்டோம். வேற வார்த்தை எடுங்க.",

  readTitle: "உதவி செய்யறவங்களுக்கு",
  // Don't write படிக்கு for "to Padi": it looks like a misspelt படிங்க.
  readHint: "பட்டன அழுத்திட்டே இந்த வார்த்தைய படிங்க. சரியா கேக்குதான்னு பாக்கலாம். இதுக்கு அப்புறம் பாடம் ஆரம்பிக்கும்.",
  skip: "ஸ்கிப்",
  readResult: {
    works: "நல்லா கேட்டுச்சு",
    "try again": "சரியா புரியல. இன்னொரு தடவை படிங்க",
    "leave out": "இந்த வார்த்தை சரியா புரியல. உங்க மேல தப்பு இல்ல. இன்னைக்கு இத விட்டுடலாம்.",
    "not heard": "சரியா கேக்கல, கொஞ்சம் சத்தமா சொல்லுங்க",
  },

  preparing: "படியோட குரல ரெடி பண்றோம்",
  handTitle: "ஃபோனை படிக்கிறவங்க கிட்ட குடுங்க",
  handHint: "மைக் பட்டன அழுத்திட்டே படிக்கணும்னு அவங்க கிட்ட சொல்லுங்க.",
  handed: "குடுத்தாச்சு",
  again: "மறுபடியும்",

  problems: {
    limitToday: `இன்னைக்கு இவ்ளோ போதும், நாளைக்கு மறுபடியும் பாக்கலாம். ${LIMIT_TEXT.limitToday}`,
    limitHour: `கொஞ்சம் ரெஸ்ட் எடுங்க, ஒரு மணி நேரம் கழிச்சு மறுபடியும் பாக்கலாம். ${LIMIT_TEXT.limitHour}`,
    danger: "இது ஆபத்து பத்தின போர்டு, அதனால இதுல பாடம் இல்ல. ஜாக்கிரதையா இருங்க. வேற போர்டை படம் எடுங்க.",
    noTamil: "இந்த படத்துல தமிழ் வார்த்தை எதுவும் கிடைக்கல. போர்டு கிட்ட போய் இன்னொரு படம் எடுங்க.",
    badPhoto: "இந்த படத்தை திறக்க முடியல. வேற படம் எடுத்து பாருங்க.",
    camera: "கேமரா திறக்கல. மறுபடியும் முயற்சி பண்ணுங்க, இல்லன்னா ஃபோன்ல இருக்கற படத்த எடுங்க.",
    cameraBlocked:
      "கேமராவுக்கு அனுமதி இல்ல, பரவாயில்ல. ஃபோன்ல இருக்கற படத்த எடுங்க. கேமரா வேணும்னா Chrome-ல அனுமதி குடுங்க. திரையில மிதக்குற பட்டன் இருந்தா அத ஆஃப் பண்ணுங்க.",
    offline: "இன்டர்நெட் இல்ல. கனெக்ஷனை பாத்துட்டு மறுபடியும் முயற்சி பண்ணுங்க.",
    service: "இப்போ வேலை செய்யல. கொஞ்ச நேரம் கழிச்சு மறுபடியும் முயற்சி பண்ணுங்க.",
    voice: "படியோட குரல் வரல. மறுபடியும் முயற்சி பண்ணுங்க.",
    mic: "மைக் வேலை செய்யல. மைக்குக்கு அனுமதி குடுங்க. திரையில மிதக்குற பட்டன் இருந்தா அத ஆஃப் பண்ணிட்டு மறுபடியும் முயற்சி பண்ணுங்க.",
    noneLeft: "இந்த போர்டுல இருக்கற வார்த்தை எதுவும் சரியா கேக்கல. வேற போர்டை படம் எடுங்க.",
    checkMic: "பாடத்துல சில தடவை சத்தம் கேக்கல. மைக்கை பாருங்க.",
  },
};

export const ENGLISH: Wording = {
  photoTitle: "Take a photo of a sign",
  photoHint: "Like a bus board or a shop board",
  warningTitle: "Please don't photograph these",
  warnings: ["Aadhaar, ID cards", "Ration cards", "Bank papers", "Prescriptions"],
  take: "Take a photo",
  choose: "Choose from phone",
  back: "Back",
  checkTitle: "Can you read the sign clearly?",
  usePhoto: "Yes, use this",
  retake: "Take it again",
  reading: "Reading the words in the photo. Please wait a little",

  pickTitle: "Pick the words to teach",
  pickHint: "If a spelling is wrong, tap the pencil to fix it.",
  picked: (n, least, most) =>
    least === most ? `${n} of ${most} words` : `${n} words${range(least, most)}`,
  fix: "Fix the spelling",
  done: "OK",
  onlyTamil: "Tamil letters only, please",
  sameWord: "This word is already here",
  next: "Next",
  otherPhoto: "Another photo",
  pickMore: "We left some words out. Please pick others.",

  readTitle: "For the helper",
  readHint: "Hold the button and read this word. This checks if Padi can hear it. The lesson comes next.",
  skip: "Skip",
  readResult: {
    works: "Heard it well",
    "try again": "That wasn't clear. Please read it once more",
    "leave out": "Padi can't hear this word clearly. It's not your mistake. Let's leave it out today.",
    "not heard": "Couldn't hear you. Please say it a little louder",
  },

  preparing: "Getting Padi's voice ready",
  handTitle: "Give the phone to the learner",
  handHint: "Tell them to hold the mic button while they read.",
  handed: "Done, I gave it",
  again: "Try again",

  problems: {
    ...LIMIT_TEXT,
    danger: "This is a danger sign, so there is no lesson from it. Please be careful, and try another sign.",
    noTamil: "No Tamil words found in this photo. Go closer to the sign and take another.",
    badPhoto: "This photo can't be opened. Please try another.",
    camera: "The camera didn't open. Try again, or choose a photo from the phone.",
    cameraBlocked:
      "The camera isn't allowed, and that's all right. Choose a photo from the phone. To use the camera, allow it in Chrome. If there is a floating button on the screen, turn it off.",
    offline: "No internet. Check the connection and try again.",
    service: "This isn't working right now. Please try again in a little while.",
    voice: "Padi's voice didn't play. Please try again.",
    mic: "The mic isn't working. Please allow it. If there is a floating button on the screen, turn it off and try again.",
    noneLeft: "None of the words on this sign could be heard clearly. Try a photo of another sign.",
    checkMic: "Padi couldn't hear anything a few times in the lesson. Please check the mic.",
  },
};
