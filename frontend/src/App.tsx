import { lazy, Suspense } from "react";
import { Learner } from "./Learner";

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
  return <Learner />;
}
