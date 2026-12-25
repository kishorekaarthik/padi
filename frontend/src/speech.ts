/** Plays what Padi says, one piece after another. */

export type Speech = {
  text: string;
  slow: boolean;
  /** Which part of the word to light up, if any. */
  part: number | null;
  pause_after: number;
};

const player = new Audio();

const address = ({ text, slow }: Speech) =>
  `/api/speech?${new URLSearchParams({ text, slow: String(slow) })}`;

const wait = (seconds: number) =>
  new Promise((resolve) => setTimeout(resolve, seconds * 1000));

function playOne(speech: Speech): Promise<void> {
  return new Promise((resolve, reject) => {
    const fail = () => reject(new Error("Padi's voice could not be played."));
    player.onended = () => resolve();
    // The phone can stop the sound, for example for a call. Browsers also send
    // "pause" just before "ended", and that one must not skip the next sound.
    player.onpause = () => {
      if (!player.ended) resolve();
    };
    player.onerror = fail;
    player.src = address(speech);
    player.play().catch(fail);
  });
}

export async function say(
  speeches: Speech[],
  lightUp: (part: number | null) => void,
): Promise<void> {
  try {
    for (const speech of speeches) {
      lightUp(speech.part);
      await playOne(speech);
      if (speech.pause_after > 0) await wait(speech.pause_after);
    }
  } finally {
    lightUp(null);
  }
}

/** Loads audio in the background, so slow help doesn't make the learner wait. */
export async function loadEarly(speeches: Speech[]): Promise<void> {
  for (const speech of speeches) {
    await fetch(address(speech)).catch(() => undefined);
  }
}
