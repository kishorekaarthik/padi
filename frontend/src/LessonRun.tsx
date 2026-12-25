import { useEffect, useState } from "react";
import { planLesson, problemKind, type LessonPlan } from "./api";
import { Conductor } from "./Conductor";
import "./helper.css";
import { PROBLEMS, TEXT } from "./helperText";
import { HandOverPicture, StepsMark } from "./icons";
import { Lesson } from "./Lesson";
import { prepareSounds } from "./speech";
import type { WordRecorder } from "./useWordRecorder";

type Props = { words: string[]; recorder: WordRecorder; onExit: () => void };

/** Gets every sound ready, asks the helper to hand over the phone, then runs the lesson. */
export function LessonRun({ words, recorder, onExit }: Props) {
  const [plan, setPlan] = useState<LessonPlan | null>(null);
  const [progress, setProgress] = useState({ ready: 0, all: 0 });
  const [problem, setProblem] = useState("");
  const [handedOver, setHandedOver] = useState(false);

  async function prepare() {
    setProblem("");
    try {
      const lesson = await planLesson(words);
      await prepareSounds(lesson.load, (ready, all) => setProgress({ ready, all }));
      setPlan(lesson);
    } catch (error) {
      setProblem(PROBLEMS[problemKind(error)]);
    }
  }

  useEffect(() => {
    void prepare();
  }, []);

  if (plan && handedOver) return <Lesson plan={plan} recorder={recorder} onExit={onExit} />;

  return (
    <main className="helper">
      <header>
        <span className="logo">
          <StepsMark />
          படி
        </span>
        <button className="link" onClick={onExit}>{TEXT.otherPhoto}</button>
      </header>
      <h1>{plan ? TEXT.handTitle : TEXT.preparing}</h1>
      {plan && <p>{TEXT.handHint}</p>}
      <ul className="chosen" lang="ta">
        {words.map((word) => (
          <li key={word}>{word}</li>
        ))}
      </ul>
      {!plan && <progress value={progress.ready} max={progress.all || 1} />}
      <p className="problem" role="alert">{problem}</p>
      <div className="guide">
        {plan && <HandOverPicture />}
        <Conductor pose={plan ? "happy" : "speaking"} />
      </div>
      <footer>
        {problem ? (
          <button className="big-button" onClick={() => void prepare()}>{TEXT.again}</button>
        ) : (
          <button className="big-button" disabled={!plan} onClick={() => setHandedOver(true)}>
            {TEXT.handed}
          </button>
        )}
      </footer>
    </main>
  );
}
