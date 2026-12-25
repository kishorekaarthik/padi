/** Padi's own icons. Emoji are not used, because they look different on each phone. */
import type { ReactNode } from "react";

function Icon({ label, children }: { label: string; children: ReactNode }) {
  return (
    <svg className="icon" viewBox="0 0 100 100" role="img" aria-label={label}>
      {children}
    </svg>
  );
}

export const MicIcon = () => (
  <Icon label="Hold and read">
    <rect className="solid" x="37" y="10" width="26" height="46" rx="13" />
    <path className="line" d="M23 46v2a27 27 0 0 0 54 0v-2M50 76v13M36 90h28" />
  </Icon>
);

export const SpeakerIcon = () => (
  <Icon label="Hear it again">
    <path className="solid" d="M16 41h14l19-15v48L30 59H16Z" />
    <path className="line wave" d="M63 38a17 17 0 0 1 0 24" />
    <path className="line wave second" d="M75 27a33 33 0 0 1 0 46" />
  </Icon>
);

export const AgainIcon = () => (
  <Icon label="Start again">
    <path className="line" d="M78 50a28 28 0 1 1-9-21" />
    <path className="solid" d="M72 12v20H52Z" />
  </Icon>
);

export const WaitIcon = () => (
  <Icon label="Please wait">
    <circle className="dot" cx="24" cy="50" r="8" />
    <circle className="dot" cx="50" cy="50" r="8" />
    <circle className="dot" cx="76" cy="50" r="8" />
  </Icon>
);

/** Three steps, because படி means both "read" and "step". */
export const StepsMark = () => (
  <svg className="steps-mark" viewBox="0 0 30 24" aria-hidden="true">
    <path d="M2 22v-6h9V9h9V2h8v20Z" />
  </svg>
);
