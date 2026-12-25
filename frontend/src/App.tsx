import { lazy, Suspense, useState } from "react";
import { Helper } from "./Helper";
import { Learner } from "./Learner";

// DEV is false in the built app, so the build leaves the test pages out completely.
const TestPages = import.meta.env.DEV ? lazy(() => import("./TestPages")) : null;
const TEST_PAGES = ["#test", "#record", "#lesson", "#lesson-debug"];

/** The learner starts alone. The helper's tools are behind a small button. */
function Home() {
  const [helping, setHelping] = useState(false);
  return helping ? <Helper /> : <Learner onHelper={() => setHelping(true)} />;
}

export function App() {
  if (TestPages && TEST_PAGES.includes(window.location.hash)) {
    return (
      <Suspense fallback={null}>
        <TestPages />
      </Suspense>
    );
  }
  return <Home />;
}
