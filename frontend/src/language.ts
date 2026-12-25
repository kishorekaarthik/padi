/** Which language the helper's screens use. The choice is kept in this browser. */
import { useSyncExternalStore } from "react";
import { ENGLISH, TAMIL } from "./helperText";

type Language = "ta" | "en";

const SAVED_AS = "padi-language";
const listeners = new Set<() => void>();

let language: Language = localStorage.getItem(SAVED_AS) === "en" ? "en" : "ta";
document.documentElement.lang = language;

export function switchLanguage(): void {
  language = language === "ta" ? "en" : "ta";
  localStorage.setItem(SAVED_AS, language);
  document.documentElement.lang = language; // tells screen readers how to say it
  listeners.forEach((tell) => tell());
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** The writing in the chosen language. The screen changes as soon as it is switched. */
export const useText = () =>
  useSyncExternalStore(subscribe, () => language) === "en" ? ENGLISH : TAMIL;
