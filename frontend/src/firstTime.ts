/** Things Padi says only the first time or two, remembered in this browser. */
import { readSaved, save } from "./saved";

const SAVED_AS = {
  aiVoice: "padi-ai-voice-heard",
  noCards: "padi-no-cards-heard",
  askMeaning: "padi-ask-meaning-heard",
};

type Once = keyof typeof SAVED_AS;

// If the browser blocks its storage, they are still remembered until Padi is closed.
const thisVisit = new Map<Once, string>();
const read = (what: Once) => thisVisit.get(what) ?? readSaved(SAVED_AS[what]);
const write = (what: Once, value: string) => void (save(SAVED_AS[what], value) || thisVisit.set(what, value));

export const isFirstTime = (what: Once) => read(what) === null;
export const markHeard = (what: Once) => write(what, "yes");

/** Counts one more time, and returns false once it has been said often enough. */
export function sayAgain(what: Once, most: number): boolean {
  const before = Number(read(what)) || 0;
  if (before >= most) return false;
  write(what, String(before + 1));
  return true;
}
