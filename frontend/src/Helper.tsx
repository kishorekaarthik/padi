import { useState } from "react";
import { problemKind, readSign } from "./api";
import "./helper.css";
import { PROBLEMS, TEXT } from "./helperText";
import { StepsMark } from "./icons";
import { PhotoStep } from "./PhotoStep";
import { shrinkPhoto } from "./photo";
import { PickStep } from "./PickStep";
import { ReadStep } from "./ReadStep";
import { useWordRecorder } from "./useWordRecorder";
import { fewestToPick, toChoices, type SignWordChoice } from "./words";

type Step = "photo" | "pick" | "read" | "ready";

/** The helper sets up a lesson: photo, words, then reading each word aloud. */
export function Helper() {
  // One microphone for the whole visit, so it is only asked for once.
  const recorder = useWordRecorder();
  const [step, setStep] = useState<Step>("photo");
  const [reading, setReading] = useState(false);
  const [problem, setProblem] = useState("");
  const [words, setWords] = useState<SignWordChoice[]>([]);

  async function usePhoto(file: File) {
    setProblem("");
    setReading(true);
    try {
      const found = await readSign(await shrinkPhoto(file));
      if (found.length === 0) return setProblem(PROBLEMS.noTamil);
      setWords(toChoices(found));
      setStep("pick");
    } catch (error) {
      setProblem(PROBLEMS[problemKind(error)]);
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

  return (
    <main className="helper">
      <header>
        <span className="logo">
          <StepsMark />
          படி
        </span>
        {(step === "pick" || step === "ready") && (
          <button className="link" onClick={otherPhoto}>{TEXT.otherPhoto}</button>
        )}
      </header>
      {step === "photo" && (
        <PhotoStep reading={reading} problem={problem} onPhoto={(file) => void usePhoto(file)} />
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
      {step === "ready" && (
        <>
          <h1>{TEXT.readyTitle}</h1>
          <ul className="ready">
            {ready.map((word) => (
              <li key={word.id} className="small-board" lang="ta">{word.text}</li>
            ))}
          </ul>
        </>
      )}
    </main>
  );
}
