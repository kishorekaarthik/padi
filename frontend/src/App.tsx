import { lazy, Suspense } from "react";
import { Helper } from "./Helper";
import { LessonRun } from "./LessonRun";
import { RecordingTest } from "./RecordingTest";
import { useWordRecorder } from "./useWordRecorder";

// For local use only. The build removes this page, because DEV is false there.
const RecordClips = import.meta.env.DEV ? lazy(() => import("./RecordClips")) : null;

const PRACTICE_WORDS = ["சேலம்", "கடலூர்", "சிதம்பரம்"];

/** A lesson without a photo, for testing. */
function PracticeLesson() {
  const recorder = useWordRecorder();
  return <LessonRun words={PRACTICE_WORDS} unchecked={[]} recorder={recorder} onExit={() => window.location.reload()} />;
}

/**
 * Padi, or a test page: /#lesson for a lesson without a photo, /#lesson-debug to also
 * see what was heard, /#test to check a recording, /#record to make clips.
 */
export function App() {
  if (window.location.hash === "#test") return <RecordingTest />;
  if (window.location.hash === "#record" && RecordClips) {
    return (
      <Suspense fallback={null}>
        <RecordClips />
      </Suspense>
    );
  }
  if (window.location.hash.startsWith("#lesson")) return <PracticeLesson />;
  return <Helper />;
}
