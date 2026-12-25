/** Things Padi says only the first time or two, remembered in this browser. */
const SAVED_AS = {
  aiVoice: "padi-ai-voice-heard",
  noCards: "padi-no-cards-heard",
  askMeaning: "padi-ask-meaning-heard",
};

type Once = keyof typeof SAVED_AS;

export const isFirstTime = (what: Once) => localStorage.getItem(SAVED_AS[what]) === null;
export const markHeard = (what: Once) => localStorage.setItem(SAVED_AS[what], "yes");

const timesHeard = (what: Once) => Number(localStorage.getItem(SAVED_AS[what])) || 0;

/** Counts one more time, and returns false once it has been said often enough. */
export function sayAgain(what: Once, most: number): boolean {
  const before = timesHeard(what);
  if (before >= most) return false;
  localStorage.setItem(SAVED_AS[what], String(before + 1));
  return true;
}
