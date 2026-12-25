import { useState } from "react";
import { problemKind, readSign } from "./api";
import "./helper.css";
import { PROBLEMS, TEXT } from "./helperText";
import { StepsMark } from "./icons";
import { LessonRun } from "./LessonRun";
import { PhotoStep } from "./PhotoStep";
import { PickStep } from "./PickStep";
import { ReadStep } from "./ReadStep";
import { useWordRecorder } from "./useWordRecorder";
import { fewestToPick, toChoices, type SignWordChoice } from "./words";

type Step = "photo" | "pick" | "read" | "ready";

/** The helper sets up a lesson: photo, words, then reading each word aloud, then the lesson itself. */
export function Helper() {
  // One microphone for the whole visit, so it is only asked for once.
  const recorder = useWordRecorder();
  const [step, setStep] = useState<Step>("photo");
  const [photo, setPhoto] = useState<Blob | null>(null);
  const [reading, setReading] = useState(false);
  const [problem, setProblem] = useState("");
  const [words, setWords] = useState<SignWordChoice[]>([]);

  async function readPhoto() {
    if (!photo) return;
    setProblem("");
    setReading(true);
    try {
      const found = await readSign(photo);
      setPhoto(null); // it has been read, so free the memory
      if (found.length === 0) return setProblem(PROBLEMS.noTamil);
      setWords(toChoices(found));
      setStep("pick");
    } catch (error) {
      const kind = problemKind(error);
      // After a bad connection, the same photo can be sent again.
      if (kind === "badPhoto") setPhoto(null);
      setProblem(PROBLEMS[kind]);
    } finally {
      setReading(false);
    }
  }

  const toRead = words.filter((word) => word.picked && word.state === "new");
  const ready = words.filter((word) => word.picked && word.state === "works");
  const usable = words.some((word) => word.state !== "left out");

  function otherPhoto() {
    setProblem("");
    setStep("photo");
  }

  function finishReading() {
    if (ready.length > 0 && ready.length >= fewestToPick(words)) return setStep("ready");
    if (usable) return setStep("pick");
    setProblem(TEXT.noneLeft);
    setStep("photo");
  }

  if (step === "ready") {
    return <LessonRun words={ready.map((word) => word.text)} recorder={recorder} onExit={otherPhoto} />;
  }

  return (
    <main className="helper">
      <header>
        <span className="logo">
          <StepsMark />
          படி
        </span>
        {step === "pick" && (
          <button className="link" onClick={otherPhoto}>{TEXT.otherPhoto}</button>
        )}
      </header>
      {step === "photo" && (
        <PhotoStep
          reading={reading}
          problem={problem}
          photo={photo}
          onPhoto={setPhoto}
          onProblem={setProblem}
          onRead={() => void readPhoto()}
        />
      )}
      {step === "pick" && (
        <PickStep
          words={words}
          onChange={setWords}
          onNext={() => setStep(toRead.length > 0 ? "read" : "ready")}
          note={words.some((word) => word.state === "left out") ? TEXT.pickMore : ""}
        />
      )}
      {step === "read" && (
        <ReadStep
          words={toRead}
          recorder={recorder}
          onResult={(id, state) =>
            setWords((now) =>
              now.map((word) =>
                word.id === id ? { ...word, state, picked: state === "works" } : word,
              ),
            )
          }
          onDone={finishReading}
        />
      )}
    </main>
  );
}
