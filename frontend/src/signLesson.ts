/** Chooses the words for a lesson and gets it ready, while Padi reads the sign aloud. */
import { chooseWords, getPracticeWords, planLesson, type ChosenWord, type LessonPlan, type Sign } from "./api";
import { cutOut } from "./photo";
import { findSign, hardLetters, isLearned, type Progress } from "./progress";
import { prepareSounds } from "./speech";

const LESSON_WORDS = 3;
export const FEWEST_WORDS = 2; // with fewer, there is no lesson
const PRACTICE_WAIT_MS = 5000; // a lesson is fine without practice words, so don't hold it up

export type SignLesson = {
  plan: LessonPlan;
  /** The part of the learner's own photo that each word came from. Practice words have none. */
  pictures: Record<string, string>;
  /** For some words, a heard form that counts as correct too. */
  also: Record<string, string | null>;
};

/**
 * Up to three words that are not learned yet. On a sign that comes back, the words that passed
 * the checks last time are used again. If there is room, practice words fill it.
 */
export async function chooseForLesson(progress: Progress, onSign: string[]): Promise<ChosenWord[]> {
  const toLearn = onSign.filter((word) => !isLearned(progress, word));
  const before = (findSign(progress, onSign)?.checked ?? []).filter(({ text }) => toLearn.includes(text));
  let chosen = before.slice(0, LESSON_WORDS);
  if (chosen.length < FEWEST_WORDS) {
    const checked = await chooseWords(toLearn).catch(() => []);
    if (checked.length > 0) chosen = checked;
  }
  // Never the order on the sign, so the learner can't just repeat what Padi read.
  const places = chosen.map(({ text }) => onSign.indexOf(text));
  if (places.every((place, number) => number === 0 || place > places[number - 1])) chosen.reverse();
  return [...chosen, ...(await practiceWords(progress, LESSON_WORDS - chosen.length, onSign))];
}

/** Words from Padi's own list with the letters this learner finds hard. Often there are none. */
export async function practiceWords(progress: Progress, most: number, besides: string[]): Promise<ChosenWord[]> {
  const letters = hardLetters(progress);
  if (most <= 0 || letters.length === 0) return [];
  const tooSlow = new Promise<string[]>((resolve) => setTimeout(() => resolve([]), PRACTICE_WAIT_MS));
  const words = await Promise.race([getPracticeWords(letters).catch(() => []), tooSlow]);
  return words
    .filter((word) => !besides.includes(word) && !isLearned(progress, word))
    .slice(0, most)
    .map((text) => ({ text, also: null }));
}

/** Without a sign, for words from an earlier day, there are no pictures. */
export async function prepareSignLesson(chosen: ChosenWord[], sign: Sign | null, photo: Blob | null): Promise<SignLesson> {
  const words = chosen.map((word) => word.text);
  const plan = await planLesson(words);
  await prepareSounds(plan.load, () => undefined);
  const pictures: Record<string, string> = {};
  for (const word of words) {
    if (!photo || !sign?.words.includes(word)) continue;
    const line = sign.lines.find(({ text }) => text.split(" ").includes(word));
    pictures[word] = URL.createObjectURL(await cutOut(photo, line?.box ?? null));
  }
  return { plan, pictures, also: Object.fromEntries(chosen.map((word) => [word.text, word.also])) };
}

export function dropPictures(lesson: SignLesson | null): void {
  Object.values(lesson?.pictures ?? {}).forEach((address) => URL.revokeObjectURL(address));
}
