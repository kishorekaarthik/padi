import { useEffect, useRef, useState, type ReactNode } from "react";
import { endLesson, limitKind, MicProblem, Problem, problemKind, tryWord, type Attempt, type LessonPlan, type LessonWord, type LimitKind, type MicReason } from "./api";
import { Conductor, type Pose } from "./Conductor";
import {
  AgainIcon,
  CameraIcon,
  MicIcon,
  NoInternetIcon,
  NoMicIcon,
  SpeakerIcon,
  StepsMark,
  TapIcon,
  WaitIcon,
} from "./icons";
import { isFirstTime, markHeard } from "./firstTime";
import { LimitNote } from "./LimitNote";
import { MicNote } from "./MicNote";
import "./lesson.css";
import "./learner.css";
import { RecordButton } from "./RecordButton";
import { Scene } from "./scenery";
import { SignWord } from "./SignWord";
import { SoundWave } from "./SoundWave";
import { markTried } from "./sound";
import { hush, say, type Speech } from "./speech";
import { ThingsToTry } from "./ThingsToTry";
import { useScreenOn } from "./screenOn";
import { useReminder } from "./useReminder";
import type { WordRecorder } from "./useWordRecorder";
import { pointAt } from "./wayOut";

const PAUSE_AFTER_WORD_MS = 900; // time to enjoy the garland before the next word
const THINKING_AFTER_MS = 2000; // a quick answer needs no "thinking" picture

type Status = "setup" | "talking" | "ready" | "checking" | "ending" | "finished";

/** What the conductor is doing at each moment. */
function poseFor(status: Status, holding: boolean, last: Attempt | null, saying: Speech | null, anyRead: boolean): Pose {
  if (status === "setup" || (saying?.at_button && !holding)) return "button";
  if (saying && saying.part !== null) return "tapping";
  if (status === "ending" || status === "finished") return anyRead ? "happy" : "speaking";
  if (holding || status === "checking") return "listening";
  if (last?.outcome === "read") return "happy";
  if (last?.outcome === "try again") return "again";
  return "speaking";
}

type Props = {
  plan: LessonPlan;
  /** Where each word was on the sign, cut out of the learner's own photo. Practice words have none. */
  pictures: Record<string, string>;
  /** For some words, a heard form that counts as correct too. */
  also: Record<string, string | null>;
  /** What the two goodbye buttons do, said while they are on the screen. */
  lastWords?: Speech[];
  /** For the sample sign: a small English note about what to try. */
  showTips?: boolean;
  /** For the sample lesson: the demo of a later day. It is then the main button at the end. */
  afterwards?: ReactNode;
  recorder: WordRecorder;
  /** Another way to go on if the mic can't be used, and what Padi says about it. */
  withoutMic: { picture: ReactNode; lines: Speech[]; go: () => void };
  /** After each try that Padi could hear. wrong is true if it was a miss. */
  onTry?: (word: LessonWord, result: Attempt, wrong: boolean) => void;
  onExit: () => void;
};

/**
 * Every word of one lesson, then the ending. The backend decides; this shows it.
 * The only writing on this screen is the word being taught, because the learner may
 * not be able to read anything else. Padi says the rest, and Kala akka shows it.
 */
export function Lesson({ plan, pictures, also, lastWords, showTips, afterwards, recorder, withoutMic, onTry, onExit }: Props) {
  const [status, setStatus] = useState<Status>("setup");
  /** The last attempt at each finished word, in order. */
  const [results, setResults] = useState<Attempt[]>([]);
  const [shown, setShown] = useState(0); // which word is on the board
  const [saying, setSaying] = useState<Speech | null>(null);
  const [last, setLast] = useState<Attempt | null>(null);
  const [trouble, setTrouble] = useState<"mic" | "offline" | null>(null); // shown as a picture
  const [limit, setLimit] = useState<LimitKind | null>(null); // the Sarvam credits for now are used up
  const [micReason, setMicReason] = useState<MicReason | null>(null); // why it could not be opened
  const [instruction, setInstruction] = useState<Speech | null>(null);
  const [sway, setSway] = useState(0);
  const [thinking, setThinking] = useState(false); // the answer is taking a while
  const word = plan.words[shown];
  const holding = recorder.phase !== "idle";

  const micBlocked = status === "setup" && trouble === "mic";
  const reminder = micBlocked ? withoutMic.lines : plan.reminder;
  const reminding = useReminder(micBlocked || (status === "ready" && !holding), saying === null, reminder, setSaying);

  useScreenOn(status, holding, saying);

  // The learner has already said yes, so the lesson starts by itself.
  const started = useRef(false);
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    void start();
  }, []);

  useEffect(() => {
    if (status !== "checking") return;
    const timer = setTimeout(() => setThinking(true), THINKING_AFTER_MS);
    return () => {
      clearTimeout(timer);
      setThinking(false);
    };
  }, [status]);

  /** Padi says what went wrong. These sounds were loaded before the lesson. */
  async function tell(error: unknown) {
    const kind = problemKind(error);
    const stopped = limitKind(error);
    setLimit(stopped);
    setMicReason(error instanceof MicProblem ? error.reason : null);
    setTrouble(kind === "mic" || kind === "offline" ? kind : null);
    setStatus(kind === "mic" ? "setup" : "talking"); // the way out shows while she explains it
    let lines = kind === "offline" ? plan.errors.offline : plan.errors.other;
    if (kind === "mic") lines = [...plan.errors.mic, ...withoutMic.lines];
    if (stopped) lines = stopped === "limitToday" ? plan.errors.limit_today : plan.errors.limit_hour;
    await say(lines, setSaying).catch(() => undefined);
  }

  /** Returns false if Padi's voice could not be played. */
  async function talk(speeches: Speech[]): Promise<boolean> {
    // The last thing Padi says is always what to do next.
    setInstruction(speeches.at(-1) ?? null);
    try {
      await say(speeches, setSaying);
      return true;
    } catch (error) {
      await tell(error);
      return false;
    }
  }

  async function start() {
    hush(); // she may be explaining the goodbye buttons
    setSaying(null);
    setTrouble(null);
    setLimit(null);
    setMicReason(null);
    try {
      await recorder.open();
    } catch (error) {
      await tell(error);
      // With a blocked mic, the way out is there already, and may have been used by now.
      if (problemKind(error) !== "mic") setStatus("setup"); // the next tap tries again
      return;
    }
    setResults([]);
    setLast(null);
    setShown(0);
    setStatus("talking");
    if (await talk(isFirstTime("aiVoice") ? plan.first_opening : plan.opening)) markHeard("aiVoice");
    setStatus("ready");
  }

  async function hearAgain() {
    if (status !== "ready" || holding || reminding || !instruction) return;
    setStatus("talking");
    await talk([instruction]);
    setStatus("ready");
  }

  async function press() {
    if (status !== "ready") return;
    if (reminding) {
      hush();
      setSaying(null);
    }
    setTrouble(null);
    setMicReason(null);
    try {
      recorder.press(() => void release());
    } catch {
      // The phone took the mic away. If it can be opened again, the next press works.
      setStatus("talking");
      const closed = await recorder.open().then(() => null, (reason: unknown) => reason);
      if (closed) return tell(closed);
      await tell(new Problem("service"));
      setStatus("ready");
    }
  }

  async function release() {
    if (!recorder.isRecording()) return;
    setStatus("checking");
    let result: Attempt;
    try {
      const clip = await recorder.release();
      result = await tryWord(word.text, clip, last?.misses ?? 0, last?.not_heard ?? 0, also[word.text]);
    } catch (error) {
      // A failed call is not the learner's mistake, so no count changes.
      const { misses, not_heard } = last ?? { misses: 0, not_heard: 0 };
      if (problemKind(error) === "slow") {
        result = { heard: "", misses, not_heard, outcome: "try again", say: plan.errors.slow };
      } else {
        await tell(error);
        // After a limit, no more tries can be checked, so the lesson ends here.
        return setStatus(limitKind(error) ? "finished" : "ready");
      }
    }
    if (result.heard) {
      markTried(word.text, word.parts);
      onTry?.(word, result, result.misses > (last?.misses ?? 0));
    }
    setLast(result);
    if (result.outcome === "check mic") setTrouble("mic");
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
    setTrouble(null);
    setShown(number);
    await talk(plan.next_word);
    setStatus("ready");
  }

  async function finish(finished: Attempt[]) {
    setStatus("ending");
    const read = finished.map((result) => result.outcome === "read");
    const firstTry = plan.words.filter((_, number) => read[number] && finished[number].misses === 0);
    // Without internet, Padi leaves out the summary but still says goodbye.
    const speeches = await endLesson(firstTry.map((one) => one.text), read.includes(true)).catch(() =>
      read.includes(true) ? plan.goodbye.some_read : plan.goodbye.none_read,
    );
    await say(speeches, (speech) => {
      setSaying(speech);
      // Each word goes up on the board as Padi reads it out.
      const number = plan.words.findIndex((one) => one.text === speech?.text);
      if (number >= 0) setShown(number);
    }).catch(() => undefined); // the two picture buttons still show what to do
    setStatus("finished");
    if (lastWords) await say(lastWords, setSaying).catch(() => undefined);
  }

  const anyRead = results.some((result) => result.outcome === "read");
  const ended = status === "ending" || status === "finished";
  const talking = status === "talking" || status === "ending";
  const litPart = saying?.part ?? null;
  const demo = !limit && afterwards;
  const theirTurn = status === "ready" && !holding; // the same as on a sign: it pulses while they can press it
  const pose = poseFor(status, holding, last, saying, anyRead);

  return (
    <main className="lesson">
      <header className="top-bar">
        <span className="logo">
          <StepsMark />
        </span>
        <span className="dots">
          {plan.words.map((one, number) => (
            <i key={one.text} className={number < results.length ? "done" : number === shown ? "now" : ""} />
          ))}
        </span>
      </header>
      <div className={pictures[word.text] ? "scene with-photo" : "scene"}>
        <Scene />
        {pictures[word.text] && <img className="sign-photo" src={pictures[word.text]} alt="" />}
        <SignWord
          parts={word.parts}
          litPart={litPart}
          read={ended ? anyRead : last?.outcome === "read"}
          sway={sway}
        />
        <Conductor
          pose={pose}
          speaking={talking || (micBlocked && saying !== null) || (reminding && !holding) || (status === "finished" && saying !== null)}
          litPart={litPart}
          thinking={thinking}
          button={micBlocked ? pointAt(saying, plan.errors.mic) : undefined}
        />
      </div>
      <div className="panel">
        {limit && <LimitNote kind={limit} />}
        {micReason && <MicNote reason={micReason} />}
        {showTips && !ended && !limit && !micReason && <ThingsToTry />}
        {status === "setup" && (
          <div className="choices">
            <button className={micBlocked ? "main-button" : "main-button pulse"} onClick={() => void start()}>
              <TapIcon />
            </button>
            {/* Without this, someone whose mic is blocked can't tell what is wrong. */}
            {trouble && <span className="trouble">{trouble === "mic" ? <NoMicIcon /> : <NoInternetIcon />}</span>}
            {micBlocked && <button className="hear-again way-out" onClick={withoutMic.go}>{withoutMic.picture}</button>}
          </div>
        )}
        {status === "finished" && (
          <div className="goodbye">
            <button className={demo ? "main-button" : "main-button pulse"} aria-label="Again" onClick={() => void start()}>
              <AgainIcon />
            </button>
            {demo}
            <button
              className="main-button other-sign"
              aria-label="Finish and take another photo"
              onClick={onExit}
            >
              <CameraIcon />
            </button>
          </div>
        )}
        {status !== "setup" && status !== "finished" && (
          <div className="controls">
            {recorder.phase === "recording" && recorder.microphone.current && (
              <SoundWave microphone={recorder.microphone.current} />
            )}
            <button
              className={talking || reminding ? "hear-again on" : "hear-again"}
              disabled={status !== "ready" || holding || reminding}
              onClick={() => void hearAgain()}
            >
              <SpeakerIcon />
            </button>
            <RecordButton
              status={`${holding ? recorder.phase : talking ? "talking" : status} ${theirTurn || pose === "button" ? "pulse" : ""}`}
              disabled={talking || status === "checking"}
              onPress={() => void press()}
              onRelease={() => void release()}
            >
              {status === "checking" ? <WaitIcon /> : <MicIcon />}
            </RecordButton>
            {trouble && (
              <span className="trouble">{trouble === "mic" ? <NoMicIcon /> : <NoInternetIcon />}</span>
            )}
          </div>
        )}
        {/* For testing, at /#lesson-debug. The built app doesn't have this. */}
        {import.meta.env.DEV && last && window.location.hash === "#lesson-debug" && (
          <small className="debug">
            Heard: {last.heard || "nothing"}. Misses: {last.misses}. Not heard in a row:{" "}
            {last.not_heard}. Result: {last.outcome}.
          </small>
        )}
      </div>
    </main>
  );
}
