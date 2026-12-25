import { useEffect, useState } from "react";
import { planLesson, problemKind, type LessonPlan, type ProblemKind } from "./api";
import { Conductor } from "./Conductor";
import "./helper.css";
import { HelperHeader } from "./HelperHeader";
import { HandOverPicture } from "./icons";
import { useText } from "./language";
import { Lesson } from "./Lesson";
import { prepareSounds } from "./speech";
import type { WordRecorder } from "./useWordRecorder";

type Props = {
  words: string[];
  /** Words the helper didn't read aloud first. */
  unchecked: string[];
  recorder: WordRecorder;
  onExit: (micTrouble: boolean) => void;
};

/** Gets every sound ready, asks the helper to hand over the phone, then runs the lesson. */
export function LessonRun({ words, unchecked, recorder, onExit }: Props) {
  const text = useText();
  const [plan, setPlan] = useState<LessonPlan | null>(null);
  const [progress, setProgress] = useState({ ready: 0, all: 0 });
  const [problem, setProblem] = useState<ProblemKind | null>(null);
  const [handedOver, setHandedOver] = useState(false);

  async function prepare() {
    setProblem(null);
    try {
      const lesson = await planLesson(words);
      await prepareSounds(lesson.load, (ready, all) => setProgress({ ready, all }));
      setPlan(lesson);
    } catch (error) {
      setProblem(problemKind(error));
    }
  }

  useEffect(() => {
    void prepare();
  }, []);

  if (plan && handedOver) {
    return <Lesson plan={plan} unchecked={unchecked} recorder={recorder} onExit={onExit} />;
  }

  return (
    <main className="helper">
      <HelperHeader onOtherPhoto={() => onExit(false)} />
      <h1>{plan ? text.handTitle : text.preparing}</h1>
      {plan && <p>{text.handHint}</p>}
      <ul className="chosen" lang="ta">
        {words.map((word) => (
          <li key={word}>{word}</li>
        ))}
      </ul>
      {!plan && <progress value={progress.ready} max={progress.all || 1} />}
      <p className="problem" role="alert">{problem && text.problems[problem]}</p>
      <div className="guide">
        {plan && <HandOverPicture />}
        <Conductor pose={plan ? "happy" : "speaking"} />
      </div>
      <footer>
        {problem ? (
          <button className="big-button" onClick={() => void prepare()}>{text.again}</button>
        ) : (
          <button className="big-button" disabled={!plan} onClick={() => setHandedOver(true)}>
            {text.handed}
          </button>
        )}
      </footer>
    </main>
  );
}
