/**
 * Everything Padi remembers about one learner, and every rule that uses it. The functions only
 * take a Progress and give back a new one. saved.ts keeps it in the learner's own browser.
 */

/** also is a heard form that counts as correct too, from the word checks. */
export type CheckedWord = { text: string; also: string | null };

type WordNotes = {
  /** The days it was read right on the first try, such as "2026-12-25". Two are enough. */
  days: string[];
  /** Wrong readings since it was learned. */
  misses: number;
  also: string | null;
};

export type KnownSign = {
  words: string[];
  /** How many of its words the learner read last time, while Padi read the rest. */
  read: number;
  /** Words from it that passed the word checks. */
  checked: CheckedWord[];
};

export type Progress = {
  words: Record<string, WordNotes>;
  /** Letters from misread words, and how often. */
  hard: Record<string, number>;
  /** From lessons they said no to. The oldest comes first. */
  later: CheckedWord[];
  /** Only the words of each sign, never the photo. The newest comes last. */
  signs: KnownSign[];
};

export const NOTHING_YET: Progress = { words: {}, hard: {}, later: [], signs: [] };

const DAYS_TO_LEARN = 2;
const MISSES_TO_FORGET = 2;
const WORDS_TO_OFFER = 2;
const MOST_HARD_LETTERS = 6; // the same limit as word_suggester.py
const MOST_LATER = 20;
const MOST_SIGNS = 50;
// Document AI can read one word differently the next day. With 0.6, 4 of 5 words are enough.
const SAME_SIGN = 0.6;

const NEW_WORD: WordNotes = { days: [], misses: 0, also: null };

/** THE rule for a learned word: read right on the first try, on two different days. */
export const isLearned = (progress: Progress, word: string): boolean =>
  new Set(progress.words[word]?.days).size >= DAYS_TO_LEARN;

export const learnedWords = (progress: Progress): string[] =>
  Object.keys(progress.words).filter((word) => isLearned(progress, word));

/** Each letter with its vowel sign or pulli, the same as letters() in splitter.py. */
export const lettersOf = (word: string): string[] => word.normalize("NFC").match(/[\u0b80-\u0bff]\p{M}*/gu) ?? [];

/** They read a word right. Only a first try counts towards learning it. */
export function readRight(progress: Progress, { text, also }: CheckedWord, firstTry: boolean, day: string): Progress {
  const later = progress.later.filter((word) => word.text !== text);
  if (!firstTry) return { ...progress, later };
  const before = progress.words[text] ?? NEW_WORD;
  const days = [...new Set([...before.days, day])].slice(0, DAYS_TO_LEARN);
  return {
    ...progress,
    later,
    hard: count(progress.hard, lettersOf(text), -1),
    words: { ...progress.words, [text]: { ...before, days, also } },
  };
}

/** They misread a word. A learned word goes back to practice after two of these. */
export function readWrong(progress: Progress, { text, also }: CheckedWord, heard: string): Progress {
  const before = progress.words[text] ?? NEW_WORD;
  let now: WordNotes = { ...before, also };
  if (isLearned(progress, text)) {
    const misses = before.misses + 1;
    now = misses >= MISSES_TO_FORGET ? { ...NEW_WORD, also } : { ...now, misses };
  }
  // The letters that were not heard. It is only a guess, so Padi never tells the learner.
  const heardLetters = lettersOf(heard);
  const missing = lettersOf(text).filter((letter) => !heardLetters.includes(letter));
  const hard = count(progress.hard, missing.length > 0 ? missing : lettersOf(text), 1);
  const later = progress.later.filter((word) => word.text !== text); // they are practising it now
  return { ...progress, later, hard, words: { ...progress.words, [text]: now } };
}

function count(before: Record<string, number>, letters: string[], change: 1 | -1): Record<string, number> {
  const now = { ...before };
  for (const letter of new Set(letters)) {
    now[letter] = (now[letter] ?? 0) + change;
    if (now[letter] <= 0) delete now[letter];
  }
  return now;
}

/** The hardest letters first. */
export const hardLetters = (progress: Progress): string[] =>
  Object.keys(progress.hard)
    .sort((one, other) => progress.hard[other] - progress.hard[one])
    .slice(0, MOST_HARD_LETTERS);

/** They said no. These words go last, so other words are offered before them. */
export function keepForLater(progress: Progress, words: CheckedWord[]): Progress {
  const others = progress.later.filter((old) => !words.some((word) => word.text === old.text));
  return { ...progress, later: [...others, ...words].slice(-MOST_LATER) };
}

/** What to offer when Padi opens: two words from lessons they said no to. */
export const wordsToOffer = (progress: Progress): CheckedWord[] =>
  progress.later.filter((word) => !isLearned(progress, word.text)).slice(0, WORDS_TO_OFFER);

/** The sign they have seen before with the same words, or almost the same. */
export function findSign(progress: Progress, words: string[]): KnownSign | null {
  let [best, alike] = [null as KnownSign | null, SAME_SIGN];
  for (const sign of progress.signs) {
    const shared = sign.words.filter((word) => words.includes(word)).length;
    const share = shared / new Set([...sign.words, ...words]).size;
    if (share >= alike) [best, alike] = [sign, share];
  }
  return best;
}

type SignWords = { words: string[]; danger: boolean };

/** learned says which line Padi uses to hand over the word. */
export type Turn = CheckedWord & { learned: boolean };

/**
 * The words the learner reads while Padi reads the rest of the sign: every learned word. On a
 * sign that comes back, there is one more than they read last time. A danger sign has none.
 */
export function turnsOnSign(progress: Progress, { words, danger }: SignWords): Turn[] {
  if (danger) return [];
  const learned = words.filter((word) => isLearned(progress, word));
  const known = findSign(progress, words);
  const more = known ? Math.max(0, known.read + 1 - learned.length) : 0;
  const daysRight = (word: CheckedWord) => progress.words[word.text]?.days.length ?? 0;
  const next = (known?.checked ?? [])
    .filter(({ text }) => words.includes(text) && !learned.includes(text))
    .sort((one, other) => daysRight(other) - daysRight(one)) // closest to being learned
    .slice(0, more);
  return [
    ...learned.map((text) => ({ text, also: progress.words[text].also, learned: true })),
    ...next.map((word) => ({ ...word, learned: false })),
  ];
}

/** read is how many words the learner read right on it this time. */
export function rememberSign(
  progress: Progress,
  { words, danger }: SignWords,
  read: number,
  checked: CheckedWord[],
): Progress {
  if (danger || words.length === 0) return progress;
  const known = findSign(progress, words);
  const all = [...(known?.checked ?? []), ...checked].filter(({ text }) => words.includes(text));
  const once = all.filter((word, number) => all.findIndex(({ text }) => text === word.text) === number);
  const others = progress.signs.filter((sign) => sign !== known);
  return { ...progress, signs: [...others, { words, read, checked: once }].slice(-MOST_SIGNS) };
}
