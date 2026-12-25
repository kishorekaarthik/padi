import { lazy, Suspense } from "react";
import { About } from "./About";
import { Learner } from "./Learner";
import { Subtitles } from "./Subtitles";

// DEV is false in the built app, so the build leaves the test pages out completely.
const TestPages = import.meta.env.DEV ? lazy(() => import("./TestPages")) : null;
const TEST_PAGES = ["#test", "#record", "#lesson", "#lesson-debug"];

export function App() {
  if (TestPages && TEST_PAGES.includes(window.location.hash)) {
    return (
      <Suspense fallback={null}>
        <TestPages />
      </Suspense>
    );
  }
  return (
    <div className="page">
      <About />
      <div className="app">
        <Learner />
        <Subtitles />
      </div>
    </div>
  );
}
