import { useState } from "react";
import { endLesson, problemKind, tryWord, type Attempt, type LessonPlan } from "./api";
import { Conductor, type Pose } from "./Conductor";
import { PROBLEMS, TEXT } from "./helperText";
import { AgainIcon, MicIcon, SpeakerIcon, StepsMark, WaitIcon } from "./icons";
import "./lesson.css";
import { RecordButton } from "./RecordButton";
import { Scene } from "./scenery";
import { SignWord } from "./SignWord";
import { SoundWave } from "./SoundWave";
import { say, type Speech } from "./speech";
import type { WordRecorder } from "./useWordRecorder";

// Remembered in this browser, so the AI voice line plays only once.
const AI_VOICE_HEARD = "padi-ai-voice-heard";
const isFirstTime = () => localStorage.getItem(AI_VOICE_HEARD) === null;

const PAUSE_AFTER_WORD_MS = 900; // time to enjoy the garland before the next word

type Status = "setup" | "talking" | "ready" | "checking" | "ending" | "finished";

/** What the conductor is doing at each moment. */
function poseFor(status: Status, holding: boolean, last: Attempt | null, litPart: number | null, anyRead: boolean): Pose {
  if (litPart !== null) return "tapping";
  if (status === "ending" || status === "finished") return anyRead ? "happy" : "speaking";
  if (holding || status === "checking") return "listening";
  if (last?.outcome === "read") return "happy";
  // While Padi gives slow help, she points at the word instead.
  const slowHelp = status === "talking" && last?.misses === 2 && last.not_heard === 0;
  if (last?.outcome === "try again" && !slowHelp) return "again";
  return "speaking";
}

type Props = { plan: LessonPlan; recorder: WordRecorder; onExit: () => void };

/** Every word of one lesson, then the ending. The backend decides; this shows it. */
export function Lesson({ plan, recorder, onExit }: Props) {
  const [status, setStatus] = useState<Status>("setup");
  /** The last attempt at each finished word, in order. */
  const [results, setResults] = useState<Attempt[]>([]);
  const [shown, setShown] = useState(0); // which word is on the board
  const [litPart, setLitPart] = useState<number | null>(null);
  const [last, setLast] = useState<Attempt | null>(null);
  const [problem, setProblem] = useState("");
  const [instruction, setInstruction] = useState<Speech | null>(null);
  const [sway, setSway] = useState(0);
  const word = plan.words[shown];

  const show = (error: unknown) => setProblem(PROBLEMS[problemKind(error)]);

  /** Returns false if Padi's voice could not be played. */
  async function talk(speeches: Speech[]): Promise<boolean> {
    // The last thing Padi says is always what to do next.
    setInstruction(speeches.at(-1) ?? null);
    try {
      await say(speeches, (speech) => setLitPart(speech?.part ?? null));
      return true;
    } catch (error) {
      show(error);
      return false;
    }
  }

  async function start() {
    setProblem("");
    try {
      await recorder.open();
    } catch (error) {
      return show(error);
    }
    setResults([]);
    setLast(null);
    setShown(0);
    setStatus("talking");
    if (await talk(isFirstTime() ? plan.first_opening : plan.opening)) localStorage.setItem(AI_VOICE_HEARD, "yes");
    setStatus("ready");
  }

  async function hearAgain() {
    if (status !== "ready" || recorder.phase !== "idle" || !instruction) return;
    setStatus("talking");
    await talk([instruction]);
    setStatus("ready");
  }

  function press() {
    if (status !== "ready") return;
    setProblem("");
    try {
      recorder.press();
    } catch (error) {
      show(error);
      recorder.open().then(() => setProblem("")).catch(show); // ask for the mic again
    }
  }

  async function release() {
    if (!recorder.isRecording()) return;
    setStatus("checking");
    let result: Attempt;
    try {
      const clip = await recorder.release();
      result = await tryWord(word.text, clip, last?.misses ?? 0, last?.not_heard ?? 0);
    } catch (error) {
      // A failed call is not the learner's mistake, so no count changes.
      show(error);
      setStatus("ready");
      return;
    }
    setLast(result);
    if (result.outcome === "check mic") setProblem(TEXT.checkMic);
    if (result.outcome === "try again") setSway((count) => count + 1);
    setStatus("talking");
    await talk(result.say);
    if (result.outcome === "try again") return setStatus("ready");

    const finished = [...results, result];
    setResults(finished);
    await new Promise((resolve) => setTimeout(resolve, PAUSE_AFTER_WORD_MS));
    if (finished.length < plan.words.length) await nextWord(finished.length);
    else await finish(finished);
  }

  async function nextWord(number: number) {
    setLast(null);
    setShown(number);
    await talk(plan.next_word);
    setStatus("ready");
  }

  async function finish(finished: Attempt[]) {
    setStatus("ending");
    const read = finished.map((result) => result.outcome === "read");
    const firstTry = plan.words.filter((_, number) => read[number] && finished[number].misses === 0);
    try {
      const speeches = await endLesson(firstTry.map((one) => one.text), read.includes(true));
      await say(speeches, (speech) => {
        // Each word goes up on the board as Padi reads it out.
        const number = plan.words.findIndex((one) => one.text === speech?.text);
        if (number >= 0) setShown(number);
      });
    } catch (error) {
      show(error);
    }
    setStatus("finished");
  }

  const anyRead = results.some((result) => result.outcome === "read");
  const ended = status === "ending" || status === "finished";
  const talking = status === "talking" || status === "ending";
  const holding = recorder.phase !== "idle";

  return (
    <main className="lesson">
      <header className="top-bar">
        <span className="logo">
          <StepsMark />
          படி
        </span>
        <span className="dots">
          {plan.words.map((one, number) => (
            <i key={one.text} className={number < results.length ? "done" : number === shown ? "now" : ""} />
          ))}
        </span>
      </header>
      <div className="scene">
        <Scene />
        <SignWord
          parts={word.parts}
          litPart={litPart}
          read={ended ? anyRead : last?.outcome === "read"}
          sway={sway}
        />
        <Conductor
          pose={poseFor(status, holding, last, litPart, anyRead)}
          speaking={talking}
          litPart={litPart}
        />
      </div>
      <div className="panel">
        <div className="controls">
          {status === "setup" ? (
            <button className="main-button start" onClick={() => void start()}>
              {TEXT.start}
            </button>
          ) : (
            <>
              {recorder.phase === "recording" && recorder.microphone.current && (
                <SoundWave microphone={recorder.microphone.current} />
              )}
              <button
                className={talking ? "hear-again on" : "hear-again"}
                disabled={status !== "ready" || holding}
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
                  status={holding ? recorder.phase : talking ? "talking" : status}
                  disabled={talking || status === "checking"}
                  onPress={press}
                  onRelease={() => void release()}
                >
                  {status === "checking" ? <WaitIcon /> : <MicIcon />}
                </RecordButton>
              )}
            </>
          )}
        </div>
        <p className="helper-note" role="status">{problem}</p>
        {status === "finished" && (
          <button className="link" onClick={onExit}>{TEXT.otherPhoto}</button>
        )}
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
