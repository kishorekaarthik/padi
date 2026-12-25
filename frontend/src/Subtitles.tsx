import { useSaying } from "./speech";

/** Only on wide screens: Padi's own lines in English. Words from a sign are not translated. */
export function Subtitles() {
  return <p className="subtitles" lang="en">{useSaying()?.english}</p>;
}
