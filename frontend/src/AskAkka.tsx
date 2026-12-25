import { Head } from "./conductorArt";

const QUESTION = "M222 58Q222 30 250 30Q278 30 278 58Q278 78 250 90V106M250 134V135";

/** Kala akka's face and a question mark: "what does this sign mean?" */
export const AskAkka = () => (
  <svg className="ask-akka" viewBox="98 18 190 146" role="img" aria-label="What does this sign mean?">
    <Head mouth="kind" look={[2, -1]} tilt={-4} brow={3} />
    {/* A white edge first, so the question mark stands out from her hair */}
    <path className="question edge" d={QUESTION} />
    <path className="question" d={QUESTION} />
  </svg>
);
