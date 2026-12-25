/** Measures and plays a clip, so we can check what was really sent to Saaras. */

export type ClipStats = {
  seconds: number;
  /** Loudest moment and average level, in dB. 0 is the maximum, lower is quieter. */
  peakDb: number;
  averageDb: number;
};

const toDb = (level: number) => 20 * Math.log10(Math.max(level, 0.00001));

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
  };
}

/** Plays the clip from browser memory. Nothing is saved. */
export function play(clip: Blob): void {
  const url = URL.createObjectURL(clip);
  const player = new Audio(url);
  player.onended = () => URL.revokeObjectURL(url);
  void player.play();
}
