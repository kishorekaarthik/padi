import { useLayoutEffect, useEffect, useRef } from "react";
import { biggestThatFits } from "./fitText.ts";
import type { SignTurn } from "./useSignTurn";

const BIGGEST = 30; // pixels
const BIGGEST_AT_DANGER = 24; // leaves room for a large warning picture
const SMALLEST = 18; // a longer sign scrolls instead
const SMALLEST_FOR_A_LONG_WORD = 9; // a word that is too wide gets smaller still
const SMALLEST_AT_DANGER = 9; // every danger word must be on the screen
const TWO_COLUMNS_BELOW = 16;

type Props = { lines: string[]; lit: number | null; turn: SignTurn | null; danger?: boolean };

/**
 * The Tamil on the sign, line by line. The line Padi is reading is lit, or the learner's word.
 * The letters are as big as the space allows. A word is never broken in two.
 */
export function SignLines({ lines, lit, turn, danger = false }: Props) {
  const list = useRef<HTMLOListElement>(null);
  const now = turn?.line ?? lit;
  const text = lines.join("\n");

  useLayoutEffect(() => {
    function fit() {
      const box = list.current;
      if (!box) return;
      const wideEnough = (size: number) => {
        box.style.fontSize = `${size}px`;
        return [...box.children].every((line) => line.scrollWidth <= line.clientWidth);
      };
      const fits = (size: number) => wideEnough(size) && box.scrollHeight <= box.clientHeight;
      const sizeWith = (columns: number) => {
        box.classList.toggle("dense", columns > 1);
        box.style.gridTemplateColumns = `repeat(${columns}, minmax(0, 1fr))`;
        if (danger) return biggestThatFits(BIGGEST_AT_DANGER, SMALLEST_AT_DANGER, fits);
        const byWidth = biggestThatFits(BIGGEST, SMALLEST_FOR_A_LONG_WORD, wideEnough);
        return biggestThatFits(byWidth, Math.min(byWidth, SMALLEST), fits);
      };
      let size = sizeWith(1);
      if (danger && size < TWO_COLUMNS_BELOW) {
        const inTwo = sizeWith(2);
        if (inTwo <= size) size = sizeWith(1);
        else size = inTwo;
      }
      box.style.fontSize = `${size}px`;
    }
    fit();
    // The width changes when our own font replaces the phone's.
    void document.fonts.load('700 30px "Baloo Thambi 2"', text).then(fit);
    window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  }, [text, danger, turn?.line, turn?.word]);

  useEffect(() => {
    if (now !== null) list.current?.children[now]?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [now]);

  return (
    <ol className="sign-lines" lang="ta" ref={list}>
      {lines.map((line, number) => (
        <li key={number} className={!turn && lit === number ? "lit" : ""}>
          {turn?.line === number ? <TheirWord line={line} word={turn.word} /> : line}
        </li>
      ))}
    </ol>
  );
}

/** The line with the learner's word lit. The rest of the line stays as it is. */
function TheirWord({ line, word }: { line: string; word: string }) {
  const words = line.split(" ");
  const place = words.indexOf(word);
  return (
    <>
      {words.slice(0, place).map((one) => `${one} `)}
      <span className="lit">{word}</span>
      {words.slice(place + 1).map((one) => ` ${one}`)}
    </>
  );
}
