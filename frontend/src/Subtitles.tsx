import { withSound } from "./sound";
import { useSaying } from "./speech";

/**
 * Only on wide screens: Padi's own lines in English. Words from a sign are not translated.
 * Once the learner has tried a word, its sound is shown, such as "சேலம் (Selam)".
 */
export function Subtitles() {
  const saying = useSaying();
  return <p className="subtitles" lang="en">{saying && (saying.english ?? withSound(saying.text))}</p>;
}
