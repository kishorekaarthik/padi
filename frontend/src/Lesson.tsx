import { useRef, useState } from "react";
import { startWord, tryWord, type Attempt, type WordStart } from "./api";
import { mayHoldAWord, measure } from "./clip";
import { RecordButton } from "./RecordButton";
import { openMicrophone, startRecording, type Recording } from "./recorder";
import { loadEarly, say, type Speech } from "./speech";

const WORD = "சேலம்";

// Remembered in this browser, so the AI voice line plays only once.
const AI_VOICE_HEARD = "padi-ai-voice-heard";

type Status = "setup" | "talking" | "ready" | "starting" | "recording" | "checking" | "finished";

// Simple signs for now, because the learner may not be able to read a label.
const BUTTON_SIGN = {
  talking: "🔊",
  ready: "🎤",
  starting: "🎤",
  recording: "👂",
  checking: "⏳",
};

/** One word from start to end. The backend decides everything; this shows it. */
export function Lesson() {
  const [status, setStatus] = useState<Status>("setup");
  const [parts, setParts] = useState([WORD]);
  const [litPart, setLitPart] = useState<number | null>(null);
  const [last, setLast] = useState<Attempt | null>(null);
  const [problem, setProblem] = useState("");
  const microphone = useRef<MediaStream | null>(null);
  const recording = useRef<Recording | null>(null);

  /** Returns false if Padi's voice could not be played. */
  async function talk(speeches: Speech[]): Promise<boolean> {
    setStatus("talking");
    try {
      await say(speeches, setLitPart);
      return true;
    } catch (error) {
      setProblem((error as Error).message);
      return false;
    }
  }

  async function start() {
    setProblem("");
    setLast(null);
    if (!microphone.current?.active) {
      try {
        microphone.current = await openMicrophone({
          noiseSuppression: true,
          autoGainControl: true,
        });
      } catch {
        setProblem("The microphone is blocked. Allow it, or turn off floating buttons, and try again.");
        return;
      }
    }
    const firstTime = localStorage.getItem(AI_VOICE_HEARD) === null;
    let word: WordStart;
    try {
      word = await startWord(WORD, firstTime);
    } catch (error) {
      setProblem((error as Error).message);
      return;
    }
    setParts(word.parts);
    if (await talk(word.say)) localStorage.setItem(AI_VOICE_HEARD, "yes");
    void loadEarly(word.load);
    setStatus("ready");
  }

  function press() {
    if (status !== "ready" || !microphone.current) return;
    setProblem("");
    try {
      setStatus("starting");
      recording.current = startRecording(microphone.current, () =>
        setStatus((now) => (now === "starting" ? "recording" : now)),
      );
    } catch {
      setStatus("setup");
      setProblem("The microphone stopped. Press start to allow it again.");
    }
  }

  async function release() {
    const current = recording.current;
    if (!current) return;
    recording.current = null;
    setStatus("checking");
    const clip = await current.stop();
    const stats = await measure(clip).catch(() => null);
    let result: Attempt;
    try {
      result = await tryWord(
        WORD,
        mayHoldAWord(clip, stats) ? clip : null,
        last?.misses ?? 0,
        last?.not_heard ?? 0,
      );
    } catch (error) {
      // A failed call is not the learner's mistake, so no count changes.
      setProblem((error as Error).message);
      setStatus("ready");
      return;
    }
    setLast(result);
    await talk(result.say);
    setStatus(result.outcome === "try again" ? "ready" : "finished");
  }

  return (
    <main>
      <h1 className={last?.outcome === "read" ? "word read" : "word"}>
        {parts.map((part, number) => (
          <span key={number} className={litPart === number ? "lit" : ""}>
            {part}
          </span>
        ))}
      </h1>
      {status === "setup" || status === "finished" ? (
        <button className="main-button" onClick={() => void start()}>
          ▶
        </button>
      ) : (
        <RecordButton
          status={status}
          disabled={status === "talking" || status === "checking"}
          onPress={press}
          onRelease={() => void release()}
        >
          {BUTTON_SIGN[status]}
        </RecordButton>
      )}
      <p role="status">
        {last?.outcome === "read" && <span className="well-done">👏</span>}
        {last?.outcome === "check mic" ? "For the helper: please check the microphone." : problem}
      </p>
      {/* For testing, at /#debug. Learners never see this. */}
      {last && window.location.hash === "#debug" && (
        <small className="debug">
          Heard: {last.heard || "nothing"}. Misses: {last.misses}. Not heard in a row:{" "}
          {last.not_heard}. Result: {last.outcome}.
        </small>
      )}
    </main>
  );
}
