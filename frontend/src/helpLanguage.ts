/**
 * The language Padi gives help in: Tamil, or English if they chose it on the first screen.
 * It only changes the sound of her own lines. Words from a sign are always in Tamil, and the
 * reading check is never told which language was chosen.
 */
import { readSaved, save } from "./saved.ts";

export type HelpLanguage = "ta" | "en";

const SAVED_AS = "padi-help-language";

/** Tamil, unless English was chosen. Anything else that is saved is ignored. */
const saved = (): HelpLanguage => (readSaved(SAVED_AS) === "en" ? "en" : "ta");

let chosen: HelpLanguage | null = null; // also remembered here, in case the browser blocks storage

export const helpLanguage = (): HelpLanguage => (chosen ??= saved());

export function chooseHelp(language: HelpLanguage): void {
  chosen = language;
  save(SAVED_AS, language);
}

const HELP = "&help_in=";

/** Where a sound is. Only Padi's own lines have an English text, and only they can be in English. */
export function soundAddress(speech: { text: string; slow: boolean; english: string | null }, language = helpLanguage()): string {
  const tamil = `/api/speech?${new URLSearchParams({ text: speech.text, slow: String(speech.slow) })}`;
  return speech.english !== null && language !== "ta" ? `${tamil}${HELP}${language}` : tamil;
}

/** The Tamil sound to use if this one is missing or broken. Null if it is already the Tamil one. */
export function tamilInstead(address: string): string | null {
  const at = address.lastIndexOf(HELP);
  return at < 0 ? null : address.slice(0, at);
}
