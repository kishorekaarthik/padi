import { Lesson } from "./Lesson";
import { RecordingTest } from "./RecordingTest";

/** The lesson, or the recording test page at /#test. */
export function App() {
  return window.location.hash === "#test" ? <RecordingTest /> : <Lesson />;
}
