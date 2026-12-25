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

const LOUDNESS_STEP = 0.05; // seconds
let loudness: number[] = [];

/** Measures a separate copy of the clip, so it can never hold up or silence the voice. */
async function readLoudness(url: string): Promise<void> {
  loudness = [];
  const sound = await (await fetch(url)).arrayBuffer();
  const clip = await new OfflineAudioContext(1, 1, 16000).decodeAudioData(sound);
  const samples = clip.getChannelData(0);
  const size = Math.round(clip.sampleRate * LOUDNESS_STEP);
  const levels: number[] = [];
  for (let start = 0; start < samples.length; start += size) {
    const piece = samples.subarray(start, start + size);
    levels.push(Math.sqrt(piece.reduce((sum, s) => sum + s * s, 0) / piece.length));
  }
  const loudest = Math.max(...levels, 0.001);
  if (player.src.endsWith(url)) loudness = levels.map((level) => level / loudest);
}

/** How loud Padi's voice is right now, from 0 to 1. */
export function loudnessNow(): number {
  if (player.paused) return 0;
  return loudness[Math.floor(player.currentTime / LOUDNESS_STEP)] ?? 0;
}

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
    readLoudness(address(speech)).catch(() => undefined); // only her mouth needs it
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
