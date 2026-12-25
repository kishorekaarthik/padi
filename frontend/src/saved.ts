/**
 * What is kept in the learner's own browser. It is never sent to the server as a whole, and
 * has no names, photos or recordings. If the browser blocks or loses it, Padi works without it.
 */
import { NOTHING_YET, type CheckedWord, type Progress } from "./progress.ts";

const PROGRESS = "padi-progress";

/** Null if there is nothing, or if the browser blocks it. */
export function readSaved(name: string): string | null {
  try {
    return localStorage.getItem(name);
  } catch {
    return null;
  }
}

/** Returns false if the browser blocks it or is full. */
export function save(name: string, value: string): boolean {
  try {
    localStorage.setItem(name, value);
    return true;
  } catch {
    return false;
  }
}

export function loadProgress(): Progress {
  try {
    return tidy(JSON.parse(readSaved(PROGRESS) ?? "null"));
  } catch {
    return NOTHING_YET; // not something Padi wrote
  }
}

/** Reads it again first, in case Padi is also open in another tab. */
export function changeProgress(change: (before: Progress) => Progress): Progress {
  save(PROGRESS, JSON.stringify(change(loadProgress())));
  return loadProgress(); // what was really kept
}

const isText = (value: unknown): value is string => typeof value === "string";
const isObject = (value: unknown): value is Record<string, any> => typeof value === "object" && value !== null;
const list = (value: unknown): unknown[] => (Array.isArray(value) ? value : []);
const amount = (value: unknown): number => (Number.isInteger(value) && (value as number) > 0 ? (value as number) : 0);
const also = (value: unknown): string | null => (isText(value) ? value : null);
const checked = (value: unknown): CheckedWord[] =>
  list(value).filter(isObject).filter((word) => isText(word.text)).map((word) => ({ text: word.text, also: also(word.also) }));

/** Keeps only what Padi understands, so a damaged or older note can't stop her. */
function tidy(saved: unknown): Progress {
  if (!isObject(saved)) return NOTHING_YET;
  const words = Object.entries(isObject(saved.words) ? saved.words : {}).filter(([, notes]) => isObject(notes));
  const hard = Object.entries(isObject(saved.hard) ? saved.hard : {}).filter(([, times]) => amount(times) > 0);
  return {
    words: Object.fromEntries(
      words.map(([word, notes]) => [
        word,
        { days: list(notes.days).filter(isText), misses: amount(notes.misses), also: also(notes.also) },
      ]),
    ),
    hard: Object.fromEntries(hard),
    later: checked(saved.later),
    signs: list(saved.signs)
      .filter(isObject)
      .map((sign) => ({ words: list(sign.words).filter(isText), read: amount(sign.read), checked: checked(sign.checked) }))
      .filter((sign) => sign.words.length > 0),
  };
}
