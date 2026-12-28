import { lazy, Suspense, useState } from "react";
import { About } from "./About";
import { Learner } from "./Learner";
import { Subtitles } from "./Subtitles";

// DEV is false in the built app, so the build leaves the test pages out completely.
const TestPages = import.meta.env.DEV ? lazy(() => import("./TestPages")) : null;
const TEST_PAGES = ["#test", "#record", "#lesson", "#lesson-debug"];

export function App() {
  const [demoAsked, setDemoAsked] = useState(0); // how many times the panel's button was pressed
  const [inLesson, setInLesson] = useState(false);
  if (TestPages && TEST_PAGES.includes(window.location.hash)) {
    return (
      <Suspense fallback={null}>
        <TestPages />
      </Suspense>
    );
  }
  return (
    <div className="page">
      <About demoReady={!inLesson} onDemo={() => setDemoAsked((times) => times + 1)} />
      <div className="app">
        <Learner demoAsked={demoAsked} onLesson={setInLesson} />
        <Subtitles />
      </div>
    </div>
  );
}
