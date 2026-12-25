/** Ends a recording by itself, so the mic never stays on when nobody is speaking. */
import { QUIETEST_PEAK_DB, toDb } from "./clip";

const QUIET_MS = 5000; // long enough for a slow reader to stop and think between two parts
const LONGEST_MS = 15000; // in a noisy place it is never quiet
const CHECK_MS = 100;

let context: AudioContext | null = null;

/** Lets us look at the sound from the microphone. It changes nothing in the recording. */
export function listenTo(microphone: MediaStream, size: number) {
  context ??= new AudioContext();
  void context.resume();
  const source = context.createMediaStreamSource(microphone);
  const meter = context.createAnalyser();
  meter.fftSize = size;
  source.connect(meter);
  const samples = new Float32Array(size);
  return {
    /** The newest samples, or null while the phone has not started listening yet. */
    read: () => {
      if (context?.state !== "running") return null;
      meter.getFloatTimeDomainData(samples);
      return samples;
    },
    close: () => source.disconnect(),
  };
}

/** Runs onStop once, after a long silence or a very long recording. Returns a way to cancel. */
export function stopWhenQuiet(microphone: MediaStream, onStop: () => void): () => void {
  // 8192 samples is at least 0.17 seconds, so no sound is missed between two checks.
  const sound = listenTo(microphone, 8192);
  const startedAt = performance.now();
  let lastSoundAt = startedAt;

  const timer = setInterval(() => {
    const now = performance.now();
    const samples = sound.read();
    // If we can't measure the sound, don't cut anyone off. Only the longest time counts then.
    const loudest = samples?.reduce((most, sample) => Math.max(most, Math.abs(sample)), 0);
    if (loudest === undefined || toDb(loudest) >= QUIETEST_PEAK_DB) lastSoundAt = now;
    if (now - lastSoundAt < QUIET_MS && now - startedAt < LONGEST_MS) return;
    cancel();
    onStop();
  }, CHECK_MS);

  function cancel() {
    clearInterval(timer);
    sound.close();
  }
  return cancel;
}
