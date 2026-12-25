import { useState } from "react";
import { problemKind, readPhoto as readSign } from "./api";
import "./helper.css";
import { HelperHeader } from "./HelperHeader";
import type { ProblemKey } from "./helperText";
import { useText } from "./language";
import { LessonRun } from "./LessonRun";
import { PhotoStep } from "./PhotoStep";
import { PickStep } from "./PickStep";
import { ReadStep } from "./ReadStep";
import { useWordRecorder } from "./useWordRecorder";
import { fewestToPick, toChoices, type SignWordChoice } from "./words";

type Step = "photo" | "pick" | "read" | "ready";

/** The helper sets up a lesson: photo, words, then reading each word aloud, then the lesson itself. */
export function Helper() {
  const text = useText();
  // One microphone for the whole visit, so it is only asked for once.
  const recorder = useWordRecorder();
  const [step, setStep] = useState<Step>("photo");
  const [photo, setPhoto] = useState<Blob | null>(null);
  const [reading, setReading] = useState(false);
  const [problem, setProblem] = useState<ProblemKey | null>(null);
  const [words, setWords] = useState<SignWordChoice[]>([]);

  async function readPhoto() {
    if (!photo) return;
    setProblem(null);
    setReading(true);
    try {
      const found = await readSign(photo);
      setPhoto(null); // it has been read, so free the memory
      if (found.danger) return setProblem("danger"); // no lesson from a danger sign
      if (found.words.length === 0) return setProblem("noTamil");
      setWords(toChoices(found.words));
      setStep("pick");
    } catch (error) {
      const kind = problemKind(error);
      // After a bad connection, the same photo can be sent again.
      if (kind === "badPhoto") setPhoto(null);
      setProblem(kind);
    } finally {
      setReading(false);
    }
  }

  const toRead = words.filter((word) => word.picked && word.state === "new");
  const ready = words.filter((word) => word.picked && (word.state === "works" || word.state === "skipped"));
  const usable = words.some((word) => word.state !== "left out");

  function otherPhoto(why: ProblemKey | null = null) {
    setProblem(why);
    setStep("photo");
  }

  function finishReading() {
    if (ready.length > 0 && ready.length >= fewestToPick(words)) return setStep("ready");
    if (usable) return setStep("pick");
    setProblem("noneLeft");
    setStep("photo");
  }

  if (step === "ready") {
    return (
      <LessonRun
        words={ready.map((word) => word.text)}
        unchecked={ready.filter((word) => word.state === "skipped").map((word) => word.text)}
        recorder={recorder}
        onExit={(micTrouble) => otherPhoto(micTrouble ? "checkMic" : null)}
      />
    );
  }

  return (
    <main className="helper">
      <HelperHeader onOtherPhoto={step === "pick" ? () => otherPhoto() : undefined} />
      {step === "photo" && (
        <PhotoStep
          reading={reading}
          problem={problem && text.problems[problem]}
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
          note={words.some((word) => word.state === "left out") ? text.pickMore : ""}
        />
      )}
      {step === "read" && (
        <ReadStep
          words={toRead}
          recorder={recorder}
          onResult={(id, state) =>
            setWords((now) =>
              now.map((word) =>
                word.id === id ? { ...word, state, picked: state !== "left out" } : word,
              ),
            )
          }
          onDone={finishReading}
        />
      )}
    </main>
  );
}
