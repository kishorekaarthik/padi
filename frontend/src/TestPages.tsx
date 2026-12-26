import { useState } from "react";
import { Lesson } from "./Lesson";
import RecordClips from "./RecordClips";
import { RecordingTest } from "./RecordingTest";
import { loadSampleSign } from "./sampleSign";
import { prepareSignLesson, type SignLesson } from "./signLesson";
import { useWordRecorder } from "./useWordRecorder";

/** The sample sign's lesson, without hearing the sign first. Browsers need the tap to allow sound. */
function PracticeLesson() {
  const recorder = useWordRecorder();
  const [lesson, setLesson] = useState<SignLesson | null>(null);

  async function start() {
    const { sign, chosen, picture } = await loadSampleSign();
    setLesson(await prepareSignLesson(chosen, sign, picture));
  }

  if (!lesson) return <main><button className="main-button" onClick={() => void start()}>Start</button></main>;
  const reload = () => window.location.reload();
  const withoutMic = { picture: null, lines: [], go: reload };
  return <Lesson {...lesson} recorder={recorder} withoutMic={withoutMic} onExit={reload} />;
}

/**
 * Only while developing. The built app doesn't contain this file (see App.tsx).
 * /#lesson is a lesson without a photo, /#lesson-debug also shows what was heard,
 * /#test checks a recording, and /#record makes clips for the Saaras test.
 */
export default function TestPages() {
  if (window.location.hash === "#test") return <RecordingTest />;
  if (window.location.hash === "#record") return <RecordClips />;
  return <PracticeLesson />;
}
