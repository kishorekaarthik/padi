import { useEffect, useState } from "react";
import { checkReading, problemKind } from "./api";
import { Conductor, type Pose } from "./Conductor";
import { PROBLEMS, TEXT } from "./helperText";
import { MicIcon, WaitIcon } from "./icons";
import { RecordButton } from "./RecordButton";
import { SoundWave } from "./SoundWave";
import type { WordRecorder } from "./useWordRecorder";
import type { SignWordChoice } from "./words";

type Props = {
  /** The picked words that have not been read aloud yet. */
  words: SignWordChoice[];
  recorder: WordRecorder;
  onResult: (id: number, state: "works" | "left out") => void;
  onDone: () => void;
};

/** The helper reads each word aloud, to find words that Saaras can't hear well. */
export function ReadStep({ words, recorder, onResult, onDone }: Props) {
  // Kept from the start, because the list outside changes with every result.
  const [queue] = useState(words);
  const [position, setPosition] = useState(0);
  const [misses, setMisses] = useState(0);
  const [checking, setChecking] = useState(false);
  const [message, setMessage] = useState("");
  const [askAgain, setAskAgain] = useState(false);
  const [finished, setFinished] = useState<"works" | "left out" | null>(null);
  const word = queue[position];

  const show = (error: unknown) => setMessage(PROBLEMS[problemKind(error)]);

  useEffect(() => {
    recorder.open().catch(show);
  }, []);

  function press() {
    if (checking || finished) return;
    setMessage("");
    setAskAgain(false);
    try {
      recorder.press();
    } catch (error) {
      show(error);
      recorder.open().then(() => setMessage("")).catch(show); // ask for the mic again
    }
  }

  async function release() {
    if (!recorder.isRecording()) return;
    setChecking(true);
    try {
      const answer = await checkReading(word.text, await recorder.release(), misses);
      setMisses(answer.misses);
      if (answer.result === "works" || answer.result === "leave out") {
        const state = answer.result === "works" ? "works" : "left out";
        setFinished(state);
        onResult(word.id, state);
      }
      setMessage(TEXT.readResult[answer.result]);
      setAskAgain(answer.result !== "works");
    } catch (error) {
      show(error); // a failed call is not a try
    } finally {
      setChecking(false);
    }
  }

  function next() {
    if (position + 1 >= queue.length) return onDone();
    setPosition(position + 1);
    setMisses(0);
    setMessage("");
    setFinished(null);
    setAskAgain(false);
  }

  const status = checking ? "checking" : recorder.phase === "idle" ? "ready" : recorder.phase;
  let pose: Pose = "speaking";
  if (status !== "ready") pose = "listening";
  else if (finished === "works") pose = "happy";
  else if (askAgain) pose = "again";

  return (
    <>
      <h1>{TEXT.readTitle}</h1>
      <p className="count">{position + 1} / {queue.length}</p>
      <p className={`small-board ${finished ?? ""}`} lang="ta">{word.text}</p>
      <div className="guide">
        <div>
          <p className="message" role="status">{message}</p>
          {!message && status === "ready" && <p>{TEXT.readHint}</p>}
        </div>
        <Conductor pose={pose} />
      </div>
      <footer>
        {finished ? (
          <button className="big-button" onClick={next}>{TEXT.next}</button>
        ) : (
          <div className="controls">
            {recorder.phase === "recording" && recorder.microphone.current && (
              <SoundWave microphone={recorder.microphone.current} />
            )}
            <RecordButton status={status} disabled={checking} onPress={press} onRelease={() => void release()}>
              {checking ? <WaitIcon /> : <MicIcon />}
            </RecordButton>
          </div>
        )}
      </footer>
    </>
  );
}
