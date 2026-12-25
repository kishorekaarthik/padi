import { lazy, Suspense } from "react";
import { Helper } from "./Helper";
import { Lesson } from "./Lesson";
import { RecordingTest } from "./RecordingTest";

// For local use only. The build removes this page, because DEV is false there.
const RecordClips = import.meta.env.DEV ? lazy(() => import("./RecordClips")) : null;

/** The lesson, or a test page: /#test to check a recording, /#record to make clips. */
export function App() {
  if (window.location.hash === "#test") return <RecordingTest />;
  if (window.location.hash === "#record" && RecordClips) {
    return (
      <Suspense fallback={null}>
        <RecordClips />
      </Suspense>
    );
  }
  if (window.location.hash.startsWith("#lesson")) return <Lesson />;
  return <Helper />;
}
