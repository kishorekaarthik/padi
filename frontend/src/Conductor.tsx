import { useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  AgainArrow,
  Arm,
  Body,
  CuppedHand,
  Head,
  Marks,
  OfferingHand,
  PointingHand,
  RestingHand,
  ThoughtBubble,
  WhistleHand,
  type Mouth,
  type Point,
} from "./conductorArt";
import { loudnessNow } from "./speech";

export type Pose = "speaking" | "listening" | "tapping" | "happy" | "again" | "button";

const LEFT: Point = [107, 200];
const RIGHT: Point = [213, 200];
const POINTING_ELBOW: Point = [56, 222];

const stillness = window.matchMedia("(prefers-reduced-motion: reduce)");

/** How far to turn her forearm so the finger points at the real board, tile or button. */
function angleTo(drawing: SVGSVGElement, atButton: boolean, button: string): number {
  const target = atButton
    ? document.querySelector(button)
    : document.querySelector(".lit") ??
    document.querySelector(".warning") ??
    document.querySelector(".board-face");
  const toScreen = drawing.getScreenCTM();
  if (!target || !toScreen) return 0;
  const elbow = new DOMPoint(...POINTING_ELBOW).matrixTransform(toScreen);
  const box = target.getBoundingClientRect();
  const across = box.x + box.width / 2 - elbow.x;
  const up = elbow.y - (box.y + box.height / 2);
  const angle = (Math.atan2(across, up) * 180) / Math.PI;
  // The button is below her. She always swings her arm out to the side, never across her body.
  if (atButton) return Math.max(-185, Math.min(-100, angle > 0 ? angle - 360 : angle));
  return Math.max(-60, Math.min(14, angle)); // any further right and her hand would hide her face
}

/** Opens and closes with the loudness of Padi's voice. */
function useMouth(speaking: boolean, resting: Mouth): Mouth {
  const [mouth, setMouth] = useState<Mouth>("closed");
  useEffect(() => {
    if (!speaking || stillness.matches) return;
    const timer = setInterval(() => {
      const loudness = loudnessNow();
      setMouth(loudness > 0.5 ? "open" : loudness > 0.12 ? "half" : "closed");
    }, 70);
    return () => clearInterval(timer);
  }, [speaking]);
  if (!speaking) return resting;
  return stillness.matches ? "half" : mouth;
}

type Props = {
  pose: Pose;
  speaking?: boolean;
  litPart?: number | null;
  /** Shows a thought bubble, while the learner waits for a slow answer. */
  thinking?: boolean;
  /** Which button she points at, in the "button" pose. */
  button?: string;
};

/** The bus conductor who guides the learner. She only shows what is happening. */
export function Conductor({ pose, speaking = false, litPart = null, thinking = false, button = ".main-button" }: Props) {
  const drawing = useRef<SVGSVGElement>(null);
  const [aim, setAim] = useState(0);
  const resting: Mouth = pose === "happy" ? "smile" : pose === "again" ? "kind" : "closed";
  const mouth = useMouth(speaking, resting);
  const atButton = pose === "button";
  const pointing = pose === "speaking" || pose === "tapping" || atButton;

  useLayoutEffect(() => {
    if (!pointing) return;
    const update = () => drawing.current && setAim(angleTo(drawing.current, atButton, button));
    update();
    window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, [pointing, atButton, button, litPart]);

  const handOnBag = <Arm shoulder={RIGHT} elbow={[252, 250]} wrist={[236, 292]} hand={<RestingHand turn={0} />} />;
  const handOnHip = <Arm shoulder={LEFT} elbow={[66, 246]} wrist={[96, 280]} hand={<RestingHand turn={180} />} />;

  return (
    <svg
      className="conductor"
      ref={drawing}
      viewBox="-20 18 326 330"
      preserveAspectRatio="xMaxYMax meet"
      data-pose={pose}
      data-mouth={mouth}
      aria-hidden="true"
    >
      <Body whistleInHand={pose === "happy"} />
      {pointing && (
        <>
          <Arm
            key={litPart} // starts the small tap again for each part
            shoulder={LEFT}
            elbow={POINTING_ELBOW}
            wrist={[56, 162]}
            aim={aim}
            className={pose === "tapping" ? "tap" : undefined}
            hand={
              <>
                <PointingHand />
                {pose === "tapping" && <Marks lines={["M-27 -62l-9 -8", "M-7 -70v-11", "M13 -62l9 -8"]} />}
              </>
            }
          />
          {handOnBag}
          <Head mouth={mouth} look={[-2.5, atButton ? 3 : -2]} tilt={-4} brow={2} />
        </>
      )}
      {pose === "listening" && (
        <>
          {handOnHip}
          <Head mouth={mouth} look={[1.5, 0]} tilt={7} brow={3} />
          <Arm shoulder={RIGHT} elbow={[270, 208]} wrist={[243, 150]} hand={<CuppedHand />} handTurn={-16} />
          <Marks lines={["M266 92q10 14 4 30", "M281 84q14 22 5 46"]} />
        </>
      )}
      {pose === "happy" && (
        <>
          {handOnHip}
          <Head mouth={mouth} tilt={-4} brow={4} laughing />
          <Arm shoulder={RIGHT} elbow={[270, 214]} wrist={[256, 156]} hand={<WhistleHand />} className="cheer" />
          <Marks lines={["M282 112l11 -6", "M284 126h13", "M276 99l7 -10"]} />
        </>
      )}
      {pose === "again" && (
        <>
          <Arm shoulder={LEFT} elbow={[66, 238]} wrist={[40, 198]} hand={<OfferingHand />} handTurn={-68} />
          {handOnBag}
          <Head mouth={mouth} tilt={6} brow={3} />
          <AgainArrow />
        </>
      )}
      {thinking && <ThoughtBubble />}
    </svg>
  );
}
