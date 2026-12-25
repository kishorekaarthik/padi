/** The demo of a later day, for visitors such as the judges. In English, and never saved. */
import { PhotoPreview } from "./PhotoPreview";
import type { SampleSign } from "./sampleSign";

export const DemoButton = ({ sign, onTry }: { sign: SampleSign; onTry: () => void }) => (
  <button className="try-sample try-demo" lang="en" onClick={onTry}>
    <PhotoPreview photo={sign.picture} />
    Demo: see Padi on a later day
  </button>
);

export const DemoNote = () => (
  <aside className="demo-note" lang="en">
    <strong>Demo: a later day</strong>
    <span>
      As if you had learned the first sign's words. Padi lets you read those. Nothing here is saved.
    </span>
  </aside>
);
