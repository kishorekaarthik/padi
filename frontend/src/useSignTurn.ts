import { useRef, useState } from "react";
import { tryWord } from "./api";
import type { CheckedWord } from "./progress";
import { WAIT_MS, type TurnStatus } from "./theirTurn";
import type { WordRecorder } from "./useWordRecorder";

/** line is where the word is on the sign. */
export type SignTurn = { word: string; line: number | null; status: TurnStatus };

/** Quiet also means that Padi couldn't hear or had no answer. It never counts against anyone. */
export type Answer = { result: "read" | "wrong" | "quiet"; heard: string };

const QUIET: Answer = { result: "quiet", heard: "" };

/** The learner's turn at one word, while Padi reads a sign. There is only one try. */
export function useSignTurn(recorder: WordRecorder) {
  const [turn, setTurn] = useState<SignTurn | null>(null);
  const word = useRef<CheckedWord | null>(null);
  const finish = useRef<((answer: Answer) => void) | null>(null); // only while Padi waits
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const setStatus = (status: SignTurn["status"]) => setTurn((now) => now && { ...now, status });

  /** Lights up the word, while Padi says that it is theirs. */
  function show(next: CheckedWord, line: number | null) {
    word.current = next;
    setTurn({ word: next.text, line, status: "asking" });
  }

  /** Waits for one try, or until they have been quiet for a while. They may have started already. */
  function wait(): Promise<Answer> {
    setStatus("waiting");
    return new Promise((resolve) => {
      finish.current = (answer) => {
        clearTimeout(timer.current);
        finish.current = null;
        resolve(answer);
      };
      if (!recorder.isRecording()) timer.current = setTimeout(giveUp, WAIT_MS);
    });
  }

  const giveUp = () => finish.current?.(QUIET);

  function press() {
    if (!word.current || recorder.isRecording()) return;
    clearTimeout(timer.current); // recording also ends by itself after a silence
    try {
      recorder.press(() => void release());
    } catch {
      giveUp(); // the microphone is gone
    }
  }

  async function release() {
    if (!recorder.isRecording() || !word.current) return;
    const { text, also } = word.current;
    const done = finish.current;
    setStatus("checking");
    const clip = await recorder.release();
    const result = clip && (await tryWord(text, clip, 0, 0, also).catch(() => null));
    if (finish.current !== done) return; // Padi has moved on
    if (!result?.heard) return giveUp();
    done?.({ result: result.outcome === "read" ? "read" : "wrong", heard: result.heard });
  }

  /** Ends the turn, whatever was happening. */
  function clear() {
    giveUp();
    if (recorder.isRecording()) void recorder.release();
    word.current = null;
    setTurn(null);
  }

  return { turn, show, wait, press, release, giveUp, clear };
}
