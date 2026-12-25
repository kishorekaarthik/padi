import { useRef, useState } from "react";
import { startWord, tryWord, type Attempt, type WordStart } from "./api";
import { mayHoldAWord, measure } from "./clip";
import { Conductor, type Pose } from "./Conductor";
import { AgainIcon, MicIcon, SpeakerIcon, StepsMark, WaitIcon } from "./icons";
import "./lesson.css";
import { RecordButton } from "./RecordButton";
import { openMicrophone, startRecording, type Recording } from "./recorder";
import { Scene } from "./scenery";
import { SignWord } from "./SignWord";
import { SoundWave } from "./SoundWave";
import { loadEarly, say, type Speech } from "./speech";

const LESSON_WORDS = ["சேலம்"];
const WORD = LESSON_WORDS[0];

// Remembered in this browser, so the AI voice line plays only once.
const AI_VOICE_HEARD = "padi-ai-voice-heard";

type Status = "setup" | "talking" | "ready" | "starting" | "recording" | "checking" | "finished";

/** What the conductor is doing at each moment. */
function poseFor(status: Status, last: Attempt | null, litPart: number | null): Pose {
  if (litPart !== null) return "tapping";
  if (status === "starting" || status === "recording" || status === "checking") return "listening";
  if (last?.outcome === "read") return "happy";
  // While Padi gives slow help, she points at the word instead.
  const slowHelp = status === "talking" && last?.misses === 2 && last.not_heard === 0;
  if (last?.outcome === "try again" && !slowHelp) return "again";
  return "speaking";
}

/** One word from start to end. The backend decides everything; this shows it. */
export function Lesson() {
  const [status, setStatus] = useState<Status>("setup");
  const [parts, setParts] = useState([WORD]);
  const [litPart, setLitPart] = useState<number | null>(null);
  const [last, setLast] = useState<Attempt | null>(null);
  const [problem, setProblem] = useState("");
  const [instruction, setInstruction] = useState<Speech | null>(null);
  const [sway, setSway] = useState(0);
  const microphone = useRef<MediaStream | null>(null);
  const recording = useRef<Recording | null>(null);

  /** Returns false if Padi's voice could not be played. */
  async function talk(speeches: Speech[]): Promise<boolean> {
    setStatus("talking");
    // The last thing Padi says is always what to do next.
    setInstruction(speeches.at(-1) ?? null);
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

  async function hearAgain() {
    if (status !== "ready" || !instruction) return;
    await talk([instruction]);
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
    if (result.outcome === "try again") setSway((count) => count + 1);
    await talk(result.say);
    setStatus(result.outcome === "try again" ? "ready" : "finished");
  }

  const read = last?.outcome === "read";
  const talking = status === "talking";

  return (
    <main className="lesson">
      <header className="top-bar">
        <span className="logo">
          <StepsMark />
          படி
        </span>
        <span className="dots">
          {LESSON_WORDS.map((word) => (
            <i key={word} className={read ? "done" : ""} />
          ))}
        </span>
      </header>
      <div className="scene">
        <Scene />
        <SignWord parts={parts} litPart={litPart} read={read} sway={sway} />
        <Conductor pose={poseFor(status, last, litPart)} speaking={talking} litPart={litPart} />
      </div>
      <div className="panel">
        <div className="controls">
          {status === "setup" ? (
            <button className="main-button start" onClick={() => void start()}>
              தொடங்கலாம்
            </button>
          ) : (
            <>
              {status === "recording" && microphone.current && (
                <SoundWave microphone={microphone.current} />
              )}
              <button
                className={talking ? "hear-again on" : "hear-again"}
                disabled={status !== "ready"}
                onClick={() => void hearAgain()}
              >
                <SpeakerIcon />
              </button>
              {status === "finished" ? (
                <button className="main-button again" onClick={() => void start()}>
                  <AgainIcon />
                </button>
              ) : (
                <RecordButton
                  status={status}
                  disabled={talking || status === "checking"}
                  onPress={press}
                  onRelease={() => void release()}
                >
                  {status === "checking" ? (
                    <WaitIcon />
                  ) : (
                    <MicIcon />
                  )}
                </RecordButton>
              )}
            </>
          )}
        </div>
        <p className="helper-note" role="status">
          {last?.outcome === "check mic" ? "For the helper: please check the microphone." : problem}
        </p>
        {/* For testing, at /#lesson-debug. Learners never see this. */}
        {last && window.location.hash === "#lesson-debug" && (
          <small className="debug">
            Heard: {last.heard || "nothing"}. Misses: {last.misses}. Not heard in a row:{" "}
            {last.not_heard}. Result: {last.outcome}.
          </small>
        )}
      </div>
    </main>
  );
}
