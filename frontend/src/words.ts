/** The words from one photo, and the rules for picking them. */

export type SignWordChoice = {
  id: number;
  text: string;
  picked: boolean;
  /** Decided when the helper reads the word aloud, or skips that check. */
  state: "new" | "works" | "left out" | "skipped";
};

export const MOST_WORDS = 5;
const FEWEST_WORDS = 3;

const TAMIL_ONLY = /^[\u0b83\u0b85-\u0bb9][\u0b82-\u0bcd\u0bd7]{0,39}$/;

export const isTamilWord = (text: string) => TAMIL_ONLY.test(text);

export const toChoices = (words: string[]): SignWordChoice[] =>
  words.map((text, id) => ({ id, text, picked: false, state: "new" }));

/** Three, or every usable word if the sign has fewer than three. */
export function fewestToPick(words: SignWordChoice[]): number {
  const usable = words.filter((word) => word.state !== "left out").length;
  return Math.min(FEWEST_WORDS, usable);
}
