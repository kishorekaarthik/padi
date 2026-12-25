/** Shares out a sign between Padi and the learner. */
import type { Speech } from "./speech";

/** yours means that the learner reads this word, before Padi says it. */
export type Step = { speech: Speech; yours: boolean };

/**
 * Cuts each line of a sign at the words the learner will read, so Padi stops exactly there.
 * A word that is on the sign twice is only theirs the first time.
 */
export function readingSteps(say: Speech[], theirs: string[]): Step[] {
  const left = new Set(theirs);
  return say.flatMap((speech) => {
    if (speech.part === null) return [{ speech, yours: false }]; // a warning, not a line
    const pieces: { words: string[]; yours: boolean }[] = [];
    for (const word of speech.text.split(" ")) {
      const last = pieces.at(-1);
      if (left.delete(word)) pieces.push({ words: [word], yours: true });
      else if (last && !last.yours) last.words.push(word);
      else pieces.push({ words: [word], yours: false });
    }
    return pieces.map(({ words, yours }, number) => ({
      yours,
      // The pause belongs after the whole line.
      speech: { ...speech, text: words.join(" "), pause_after: number === pieces.length - 1 ? speech.pause_after : 0 },
    }));
  });
}
