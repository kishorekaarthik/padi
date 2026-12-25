import { useEffect, useRef, useState } from "react";
import { Problem } from "./api";
import { mayHoldAWord, measure } from "./clip";
import { closeMicrophone, openMicrophone, startRecording, type Recording } from "./recorder";

/** The microphone and one recording at a time, for any screen where a word is read aloud. */
export function useWordRecorder() {
  const microphone = useRef<MediaStream | null>(null);
  const opening = useRef<Promise<void> | null>(null);
  const current = useRef<Recording | null>(null);
  const [phase, setPhase] = useState<"idle" | "starting" | "recording">("idle");

  useEffect(() => () => closeMicrophone(microphone.current), []);

  /** Opens the microphone if needed, so recording starts without a delay. */
  function open(): Promise<void> {
    if (microphone.current?.active) return Promise.resolve();
    // One question at a time, even if two screens ask together.
    opening.current ??= openMicrophone({ noiseSuppression: true, autoGainControl: true })
      .then(
        (stream) => void (microphone.current = stream),
        () => {
          throw new Problem("mic");
        },
      )
      .finally(() => (opening.current = null));
    return opening.current;
  }

  function press(): void {
    if (!microphone.current?.active) throw new Problem("mic");
    setPhase("starting");
    try {
      current.current = startRecording(microphone.current, () =>
        setPhase((now) => (now === "starting" ? "recording" : now)),
      );
    } catch {
      setPhase("idle");
      throw new Problem("mic");
    }
  }

  /** Returns the clip, or null if it was too short or quiet to hold a word. */
  async function release(): Promise<Blob | null> {
    const recording = current.current;
    current.current = null;
    setPhase("idle");
    if (!recording) return null;
    const clip = await recording.stop();
    return mayHoldAWord(clip, await measure(clip).catch(() => null)) ? clip : null;
  }

  return { microphone, phase, open, press, release, isRecording: () => current.current !== null };
}

export type WordRecorder = ReturnType<typeof useWordRecorder>;
