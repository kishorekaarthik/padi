/** Measures and plays a clip, so we can check what was really sent to Saaras. */

export type ClipStats = {
  seconds: number;
  /** Loudest moment and average level, in dB. 0 is the maximum, lower is quieter. */
  peakDb: number;
  averageDb: number;
  /** How far the quietest parts are below the word, in dB. Near 0 means a loud place. */
  backgroundDb: number;
};

/** What was recorded for one word. backgroundDb is null if it could not be measured. */
export type WordClip = { sound: Blob; backgroundDb: number | null };

// Saaras can guess a word from an empty clip: a nearly silent one (-47 dB) came
// back as ஆமாம். In our clips real words peaked at -21 dB or louder, and background
// noise sat near -42 dB. The limit is close to the noise, so that soft speakers
// are not turned away.
const SHORTEST_CLIP_SECONDS = 0.8;
export const QUIETEST_PEAK_DB = -38;

/**
 * False if the clip is too short or too quiet to hold a word. That counts as
 * "couldn't hear", never as a miss, and is not sent to Saaras. The recorder runs
 * for at least 1.2 seconds, so a quickly spoken word is never too short.
 */
export function mayHoldAWord(clip: Blob, stats: ClipStats | null): boolean {
  if (clip.size === 0) return false;
  if (stats === null) return true; // could not measure it, so let Saaras decide
  return stats.seconds >= SHORTEST_CLIP_SECONDS && stats.peakDb >= QUIETEST_PEAK_DB;
}

export const toDb = (level: number) => 20 * Math.log10(Math.max(level, 0.00001));

const PIECE_SECONDS = 0.05;

/**
 * Compares a quiet moment of the clip with a loud one. The recorder always runs on after the
 * word, so there is a pause in every clip. checker.py decides what counts as loud.
 */
export function backgroundOf(samples: Float32Array, samplesPerSecond: number): number {
  const size = Math.round(PIECE_SECONDS * samplesPerSecond);
  const levels: number[] = [];
  for (let start = 0; start + size <= samples.length; start += size) {
    let sumOfSquares = 0;
    for (let at = start; at < start + size; at++) sumOfSquares += samples[at] * samples[at];
    levels.push(toDb(Math.sqrt(sumOfSquares / size)));
  }
  if (levels.length === 0) return 0;
  levels.sort((one, other) => one - other);
  const level = (share: number) => levels[Math.floor(levels.length * share)];
  return level(0.2) - level(0.95);
}

export async function measure(clip: Blob): Promise<ClipStats> {
  const decoder = new OfflineAudioContext(1, 1, 48000);
  const sound = await decoder.decodeAudioData(await clip.arrayBuffer());
  let peak = 0;
  let sumOfSquares = 0;
  const samples = sound.getChannelData(0);
  for (const sample of samples) {
    peak = Math.max(peak, Math.abs(sample));
    sumOfSquares += sample * sample;
  }
  return {
    seconds: sound.duration,
    peakDb: toDb(peak),
    averageDb: toDb(Math.sqrt(sumOfSquares / samples.length)),
    backgroundDb: backgroundOf(samples, sound.sampleRate),
  };
}

/** Plays the clip from browser memory. Nothing is saved. */
export function play(clip: Blob): void {
  const url = URL.createObjectURL(clip);
  const player = new Audio(url);
  player.onended = () => URL.revokeObjectURL(url);
  void player.play();
}
