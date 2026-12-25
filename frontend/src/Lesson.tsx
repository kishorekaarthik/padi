import { useEffect, useRef, useState } from "react";
import { endLesson, limitKind, problemKind, tryWord, type Attempt, type LessonPlan, type LimitKind } from "./api";
import { Conductor, type Pose } from "./Conductor";
import {
  AgainIcon,
  CameraIcon,
  HandOverPicture,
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
import "./lesson.css";
import "./learner.css";
import { RecordButton } from "./RecordButton";
import { Scene } from "./scenery";
import { SignWord } from "./SignWord";
import { SoundWave } from "./SoundWave";
import { hush, say, type Speech } from "./speech";
import { ThingsToTry } from "./ThingsToTry";
import { useScreenOn } from "./screenOn";
import { useReminder } from "./useReminder";
import type { WordRecorder } from "./useWordRecorder";

const PAUSE_AFTER_WORD_MS = 900; // time to enjoy the garland before the next word

type Status = "setup" | "talking" | "ready" | "checking" | "ending" | "finished";

/** What the conductor is doing at each moment. */
function poseFor(status: Status, holding: boolean, last: Attempt | null, saying: Speech | null, anyRead: boolean): Pose {
  if (status === "setup" || (saying?.at_button && !holding)) return "button";
  if (saying && saying.part !== null) return "tapping";
  if (status === "ending" || status === "finished") return anyRead ? "happy" : "speaking";
  if (holding || status === "checking") return "listening";
  if (last?.outcome === "read") return "happy";
  // While Padi gives slow help, she points at the word instead.
  const slowHelp = status === "talking" && last?.misses === 2 && last.not_heard === 0;
  if (last?.outcome === "try again" && !slowHelp) return "again";
  return "speaking";
}

type Props = {
  plan: LessonPlan;
  /** Words the helper didn't read aloud first. */
  unchecked: string[];
  /**
   * For a lesson from the learner's own photo: where each word was on the sign. The
   * learner is alone and has already said yes, so the lesson starts by itself.
   */
  pictures?: Record<string, string>;
  /** For some words, a heard form that counts as correct too. */
  also?: Record<string, string | null>;
  /** What the two goodbye buttons do, said while they are on the screen. */
  lastWords?: Speech[];
  /** For the sample sign: a small English note about what to try. */
  showTips?: boolean;
  recorder: WordRecorder;
  onExit: (micTrouble: boolean) => void;
};

/**
 * Every word of one lesson, then the ending. The backend decides; this shows it.
 * The only writing on this screen is the word being taught, because the learner may
 * not be able to read anything else. Padi says the rest, and Kala akka shows it.
 */
export function Lesson({ plan, unchecked, pictures, also, lastWords, showTips, recorder, onExit }: Props) {
  const [status, setStatus] = useState<Status>("setup");
  /** The last attempt at each finished word, in order. */
  const [results, setResults] = useState<Attempt[]>([]);
  const [shown, setShown] = useState(0); // which word is on the board
  const [saying, setSaying] = useState<Speech | null>(null);
  const [last, setLast] = useState<Attempt | null>(null);
  const [trouble, setTrouble] = useState<"mic" | "offline" | null>(null); // shown as a picture
  const [limit, setLimit] = useState<LimitKind | null>(null); // the Sarvam credits for now are used up
  const [instruction, setInstruction] = useState<Speech | null>(null);
  const [sway, setSway] = useState(0);
  const word = plan.words[shown];
  const holding = recorder.phase !== "idle";

  const reminding = useReminder(status === "ready" && !holding, saying === null, plan.reminder, setSaying);

  useScreenOn(status, holding, saying);

  const started = useRef(false);
  useEffect(() => {
    if (!pictures || started.current) return;
    started.current = true;
    void start();
  }, []);

  /** Padi says what went wrong. These sounds were loaded before the lesson. */
  async function tell(error: unknown) {
    const kind = problemKind(error);
    const stopped = limitKind(error);
    setLimit(stopped);
    setTrouble(kind === "mic" || kind === "offline" ? kind : null);
    setStatus("talking");
    let lines = kind === "offline" ? plan.errors.offline : plan.errors.other;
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
    try {
      await recorder.open();
    } catch (error) {
      await tell(error);
      return setStatus("setup"); // the next tap tries again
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
    try {
      recorder.press(() => void release());
    } catch (error) {
      // Ask for the mic again while Padi says what happened.
      const opened = recorder.open().then(() => true, () => false);
      await tell(error);
      if (await opened) setTrouble(null);
      setStatus("ready");
    }
  }

  async function release() {
    if (!recorder.isRecording()) return;
    setStatus("checking");
    let result: Attempt;
    try {
      const clip = await recorder.release();
      const checked = !unchecked.includes(word.text);
      result = await tryWord(word.text, clip, last?.misses ?? 0, last?.not_heard ?? 0, checked, also?.[word.text]);
    } catch (error) {
      // A failed call is not the learner's mistake, so no count changes.
      await tell(error);
      // After a limit, no more tries can be checked, so the lesson ends here.
      return setStatus(limitKind(error) ? "finished" : "ready");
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
      <div className={pictures ? "scene with-photo" : "scene"}>
        <Scene />
        {pictures && <img className="sign-photo" src={pictures[word.text]} alt="" />}
        <SignWord
          parts={word.parts}
          litPart={litPart}
          read={ended ? anyRead : last?.outcome === "read"}
          sway={sway}
        />
        <Conductor
          pose={pose}
          speaking={talking || (reminding && !holding) || (status === "finished" && saying !== null)}
          litPart={litPart}
        />
      </div>
      <div className="panel">
        {limit && <LimitNote kind={limit} />}
        {showTips && !ended && !limit && <ThingsToTry />}
        {status === "setup" && (
          <button className="main-button pulse" onClick={() => void start()}>
            <TapIcon />
          </button>
        )}
        {status === "finished" && (
          <div className="goodbye">
            <button className="main-button" onClick={() => void start()}>
              <AgainIcon />
            </button>
            <button
              className="main-button give-back"
              aria-label={pictures ? "Finish and take another photo" : "Finish and give the phone back"}
              onClick={() => onExit(results.some((result) => result.outcome === "check mic"))}
            >
              {pictures ? <CameraIcon /> : <HandOverPicture />}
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
              status={`${holding ? recorder.phase : talking ? "talking" : status} ${pose === "button" ? "pulse" : ""}`}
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
