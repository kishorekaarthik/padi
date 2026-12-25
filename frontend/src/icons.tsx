/** Padi's own icons. Emoji are not used, because they look different on each phone. */
import type { ReactNode } from "react";

function Icon({ label, children }: { label: string; children: ReactNode }) {
  return (
    <svg className="icon" viewBox="0 0 100 100" role="img" aria-label={label || undefined} aria-hidden={!label}>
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

/** A mic with a line through it. */
export const NoMicIcon = () => (
  <Icon label="The mic is not working">
    <rect className="solid" x="37" y="10" width="26" height="46" rx="13" />
    <path className="line" d="M23 46v2a27 27 0 0 0 54 0v-2M50 76v13M36 90h28M14 12l74 76" />
  </Icon>
);

/** Signal waves with a line through them. */
export const NoInternetIcon = () => (
  <Icon label="No internet">
    <path className="line" d="M12 40a54 54 0 0 1 76 0M27 57a32 32 0 0 1 46 0M14 12l74 76" />
    <circle className="solid" cx="50" cy="78" r="6" />
  </Icon>
);

/** A finger tapping, with small rings where it touches. */
export const TapIcon = () => (
  <Icon label="Tap to start">
    <path className="line ripple" d="M29 32a18 18 0 1 1 34 0" />
    <path
      className="solid finger"
      d="M40 30a6 6 0 0 1 12 0v24l22 6q8 3 6 11l-4 17H46L28 66q-3-5 1-8 4-2 7 1l4 4Z"
    />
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

export const CameraIcon = () => (
  <Icon label="">
    <path className="line" d="M12 32h18l8-13h24l8 13h18v50H12Z" />
    <circle className="line" cx="50" cy="55" r="15" />
  </Icon>
);

export const PictureIcon = () => (
  <Icon label="">
    <path className="line" d="M12 18h76v64H12ZM14 74l22-26 16 18 12-12 22 22" />
    <circle className="solid" cx="66" cy="36" r="4" />
  </Icon>
);

/** A camera with a line through it. */
export const NoPhotoIcon = () => (
  <Icon label="">
    <path className="line" d="M12 32h18l8-13h24l8 13h18v50H12ZM14 12l74 80" />
  </Icon>
);

/** The way to the helper's tools. */
export const GearIcon = () => (
  <Icon label="For a helper">
    <circle className="line" cx="50" cy="50" r="17" />
    <path className="line" d="M50 14v13M50 73v13M14 50h13M73 50h13M25 25l9 9M66 66l9 9M75 25l-9 9M34 66l-9 9" />
  </Icon>
);

export const BackIcon = () => (
  <Icon label="">
    <path className="line" d="M58 22L30 50l28 28" />
  </Icon>
);

/** An open palm: not now. */
export const NoIcon = () => (
  <Icon label="">
    <path
      className="solid"
      d="M30 52V26a5 5 0 0 1 10 0v20V16a5 5 0 0 1 10 0v28V18a5 5 0 0 1 10 0v28V26a5 5 0 0 1 10 0v36q0 26-22 26-14 0-21-12L15 60q-3-6 2-9 5-2 9 3l4 6Z"
    />
  </Icon>
);

export const PencilIcon = () => (
  <Icon label="">
    <path className="line" d="M18 82l5-22 43-43 17 17-43 43ZM57 26l17 17" />
  </Icon>
);

export const TickIcon = () => (
  <Icon label="">
    <path className="line" d="M16 52l24 24 44-50" />
  </Icon>
);

/** Three steps, because படி means both "read" and "step". */
export const StepsMark = () => (
  <svg className="steps-mark" viewBox="0 0 30 24" aria-hidden="true">
    <path d="M2 22v-6h9V9h9V2h8v20Z" />
  </svg>
);

/** A phone passed from one hand to another. */
export const HandOverPicture = () => (
  <svg className="hand-over" viewBox="0 0 120 90" aria-hidden="true">
    <rect x="44" y="8" width="32" height="56" rx="6" fill="#0f5c4a" />
    <rect x="48" y="14" width="24" height="40" rx="2" fill="#eaf4f1" />
    <path d="M4 66h26q10 0 18-8l6-6q5-4 8 0t-1 8L46 76q-6 6-14 6H4Z" fill="#b47a52" />
    <path d="M116 40H96q-8 0-14-6l-6-5q-5-4-8 1t2 9l14 14q5 5 12 5h20Z" fill="#8a5a3a" />
    <path d="M4 62h14v24H4ZM102 36h14v26h-14Z" fill="#e8622c" />
  </svg>
);
