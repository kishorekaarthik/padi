/** Padi's main idea in two steps, for visitors: she goes quiet at a word once it is learned. No sound. */
import { MicIcon, SpeakerIcon } from "./icons";
import { Marigolds } from "./Marigolds";
import "./needHerLess.css";

/** demoReady is false during a lesson, which would go on talking over the demo. */
type Props = { demoReady: boolean; onDemo: () => void };

export function NeedHerLess({ demoReady, onDemo }: Props) {
  return (
    <section className="need-less">
      <ol className="two-steps">
        <li>
          <span className="step-word lit" aria-hidden="true"><b lang="ta">சேலம்</b><SpeakerIcon /></span>
          <span><strong>First day</strong> Padi reads it to you.</span>
        </li>
        <li>
          <span className="step-word" aria-hidden="true"><Marigolds count={1} /><b lang="ta">சேலம்</b><MicIcon /></span>
          <span><strong>Once you've learned it</strong> Padi stays quiet. You read it.</span>
        </li>
      </ol>
      <p className="promise">Most apps want you to need them more. Padi wants you to need her less.</p>
      <div className="try-it">
        <button disabled={!demoReady} onClick={onDemo}>See it in the demo</button>
        <small>{demoReady ? "The demo uses pretend progress. Nothing is saved." : "Finish the lesson first. The demo uses pretend progress."}</small>
      </div>
    </section>
  );
}
