import { useLayoutEffect, useRef } from "react";
import { Garland } from "./scenery";

type Props = {
  parts: string[];
  /** The part being spoken. While there is one, the board splits into tiles. */
  litPart: number | null;
  read: boolean;
  /** Changes with each "try again", which makes the board sway. */
  sway: number;
};

const WORD_WIDTH = 0.75; // of the board
const LINE_HEIGHT = 1.35;

/** The word on a bus board, or on one tile for each part during slow help. */
export function SignWord({ parts, litPart, read, sway }: Props) {
  const stand = useRef<HTMLDivElement>(null);
  const face = useRef<HTMLDivElement>(null);
  const word = useRef<HTMLHeadingElement>(null);
  const split = litPart !== null;

  useLayoutEffect(() => {
    function fit() {
      const [board, heading] = [face.current, word.current];
      if (!board || !heading) return;
      // Tile gaps and padding are in em, so everything grows with the letters.
      const trial = 100;
      heading.style.fontSize = `${trial}px`;
      const space = board.clientWidth * (split ? 1 : WORD_WIDTH);
      const byWidth = (trial * space) / heading.offsetWidth;
      const byHeight = (board.clientHeight * 0.95) / LINE_HEIGHT;
      heading.style.fontSize = `${Math.floor(Math.min(byWidth, byHeight))}px`;
    }
    fit();
    // The width changes when our own font replaces the phone's.
    void document.fonts.load('700 100px "Baloo Thambi 2"', parts.join("")).then(fit);
    window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  }, [parts, split]);

  useLayoutEffect(() => {
    if (sway === 0 || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    stand.current?.animate(
      [0, -1.6, 1.3, -0.8, 0.4, 0].map((angle) => ({ transform: `rotate(${angle}deg)` })),
      { duration: 1500, easing: "ease-in-out" },
    );
  }, [sway]);

  return (
    <div className={split ? "stand split" : "stand"} ref={stand}>
      <div className="post" />
      <div className="post right" />
      {split && <div className="rail" />}
      <div className="board-face" ref={face}>
        <h1 className="sign-word" ref={word}>
          {parts.map((part, number) => (
            <span key={number} className={litPart === number ? "lit" : ""}>
              {part}
            </span>
          ))}
        </h1>
      </div>
      {read && <Garland />}
    </div>
  );
}
