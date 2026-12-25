import { useEffect, useState } from "react";
import { isSoundUnlocked, say, type Speech } from "./speech";

const QUIET_MS = 8000;
const MOST_REMINDERS = 3; // in a row, so a phone left on a table doesn't talk forever

/**
 * Repeats what to do next when the learner has been quiet for a while. waiting is true
 * while it is their turn, and quiet is true while Padi is not speaking. Returns true
 * while a reminder is being said.
 */
export function useReminder(
  waiting: boolean,
  quiet: boolean,
  speeches: Speech[],
  onSpeech: (speech: Speech | null) => void,
): boolean {
  const [reminding, setReminding] = useState(false);
  const [count, setCount] = useState(0);

  useEffect(() => {
    if (!waiting) setCount(0); // they did something, so start counting again
  }, [waiting]);

  useEffect(() => {
    if (!waiting || !quiet || reminding || count >= MOST_REMINDERS || speeches.length === 0) return;
    const timer = setTimeout(async () => {
      if (!isSoundUnlocked()) return;
      setReminding(true);
      await say(speeches, onSpeech).catch(() => undefined);
      setCount((now) => now + 1);
      setReminding(false);
    }, QUIET_MS);
    return () => clearTimeout(timer);
  }, [waiting, quiet, reminding, count, speeches]);

  return reminding;
}
