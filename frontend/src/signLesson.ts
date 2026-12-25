/** Gets a lesson ready from a photo of a sign, while Padi reads the sign aloud. */
import { planLesson, type LessonPlan, type Sign } from "./api";
import { cutOut } from "./photo";
import { prepareSounds } from "./speech";

export type SignLesson = {
  plan: LessonPlan;
  /** The part of the learner's own photo that each word came from. */
  pictures: Record<string, string>;
};

export async function prepareSignLesson(words: string[], sign: Sign, photo: Blob): Promise<SignLesson> {
  const plan = await planLesson(words);
  await prepareSounds(plan.load, () => undefined);
  const pictures: Record<string, string> = {};
  for (const word of words) {
    const line = sign.lines.find(({ text }) => text.split(" ").includes(word));
    pictures[word] = URL.createObjectURL(await cutOut(photo, line?.box ?? null));
  }
  return { plan, pictures };
}

export function dropPictures(lesson: SignLesson | null): void {
  Object.values(lesson?.pictures ?? {}).forEach((address) => URL.revokeObjectURL(address));
}
