/**
 * How a Tamil word sounds, in English letters, for visitors: சேலம் is "Selam". It is only shown
 * once the learner has tried the word, so it never gives the answer away.
 */
import { lettersOf } from "./progress.ts";

const PULLI = "்";
const VOWELS: Record<string, string> = {
  "அ": "a", "ஆ": "a", "இ": "i", "ஈ": "i", "உ": "u", "ஊ": "u", "எ": "e", "ஏ": "e", "ஐ": "ai", "ஒ": "o", "ஓ": "o", "ஔ": "au",
  "ா": "a", "ி": "i", "ீ": "i", "ு": "u", "ூ": "u", "ெ": "e", "ே": "e", "ை": "ai", "ொ": "o", "ோ": "o", "ௌ": "au",
};
const ALWAYS: Record<string, string> = {
  "ங": "ng", "ஞ": "ny", "ண": "n", "ந": "n", "ன": "n", "ம": "m", "ய": "y", "ர": "r", "ல": "l", "வ": "v", "ழ": "zh", "ள": "l",
  "ற": "r", "ஜ": "j", "ஷ": "sh", "ஶ": "sh", "ஸ": "s", "ஹ": "h", "ஃ": "h",
};
// These letters sound different at the start or when doubled, after a vowel, and after n or m.
const CHANGING: Record<string, { hard: string; soft: string; nasal: string }> = {
  "க": { hard: "k", soft: "g", nasal: "g" },
  "ச": { hard: "ch", soft: "s", nasal: "j" },
  "ட": { hard: "t", soft: "d", nasal: "d" },
  "த": { hard: "th", soft: "d", nasal: "d" },
  "ப": { hard: "p", soft: "b", nasal: "b" },
};
const NASAL = ["ங்", "ஞ்", "ண்", "ந்", "ன்", "ம்"];
const HARD = ["க்", "ச்", "ட்", "த்", "ப்", "ற்"];

function consonant(letter: string, before: string | undefined, after: string | undefined): string {
  const base = letter[0];
  if (letter[1] === PULLI && after) {
    // The first half of a pair: ங்க is "ng", ஞ்ச is "nj", த்த is "tth", ச்ச is "cch", ற்ற is "tr".
    if ((base === "ங" && after[0] === "க") || (base === "ஞ" && after[0] === "ச")) return "n";
    if (base === "த" && after[0] === "த") return "t";
    if (base === "ச" && after[0] === "ச") return "c";
    if (base === "ற" && after[0] === "ற") return "t";
  }
  if (base === "ற" && before === "ன்") return "dr";
  const changing = CHANGING[base];
  if (!changing) return ALWAYS[base] ?? "";
  if (letter[1] === PULLI) return changing.hard;
  if (before === undefined) return base === "ச" ? "s" : changing.hard;
  if (HARD.includes(before)) return changing.hard;
  return NASAL.includes(before) ? changing.nasal : changing.soft;
}

function soundsOf(word: string): string[] {
  const letters = lettersOf(word);
  return letters.map((letter, number) => {
    if (VOWELS[letter]) return VOWELS[letter];
    const start = consonant(letter, letters[number - 1], letters[number + 1]);
    if (letter[1] === PULLI || letter === "ஃ") return start;
    return start + (letter[1] ? (VOWELS[letter[1]] ?? "") : "a");
  });
}

const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

export const soundOf = (word: string): string => capital(soundsOf(word).join(""));

const tried = new Map<string, string>(); // what to show for each word or part

/** After a try, Padi may say the word, or its parts in slow help. */
export function markTried(word: string, parts: string[] = []): void {
  tried.set(word, soundOf(word));
  const sounds = soundsOf(word); // from the whole word, because a letter alone can sound different
  for (const part of parts) {
    const sound = sounds.splice(0, lettersOf(part).length).join("");
    if (!tried.has(part)) tried.set(part, capital(sound));
  }
}

/** Such as "சேலம் (Selam)", or null if they have not tried it yet. */
export const withSound = (text: string): string | null => (tried.has(text) ? `${text} (${tried.get(text)})` : null);
