import RecordClips from "./RecordClips";
import { LessonRun } from "./LessonRun";
import { RecordingTest } from "./RecordingTest";
import { useWordRecorder } from "./useWordRecorder";

const PRACTICE_WORDS = ["சேலம்", "கடலூர்", "சிதம்பரம்"];

/** A lesson without a photo, for testing. */
function PracticeLesson() {
  const recorder = useWordRecorder();
  return <LessonRun words={PRACTICE_WORDS} unchecked={[]} recorder={recorder} onExit={() => window.location.reload()} />;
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
