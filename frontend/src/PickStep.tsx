import { useState } from "react";
import { PencilIcon, TickIcon } from "./icons";
import { useText } from "./language";
import { fewestToPick, isTamilWord, MOST_WORDS, type SignWordChoice } from "./words";

type Props = {
  words: SignWordChoice[];
  onChange: (words: SignWordChoice[]) => void;
  onNext: () => void;
  /** Shown when words were left out and more are needed. */
  note: string;
};

/** Every Tamil word on the sign. The helper fixes spellings and picks the lesson. */
export function PickStep({ words, onChange, onNext, note }: Props) {
  const wording = useText();
  const [editing, setEditing] = useState<{ id: number; text: string } | null>(null);
  const [problem, setProblem] = useState<"onlyTamil" | "sameWord" | null>(null);
  const count = words.filter((word) => word.picked).length;
  const fewest = fewestToPick(words);
  const most = Math.min(MOST_WORDS, words.filter((word) => word.state !== "left out").length);

  const change = (id: number, changes: Partial<SignWordChoice>) =>
    onChange(words.map((word) => (word.id === id ? { ...word, ...changes } : word)));

  function finishEditing() {
    if (!editing) return;
    const text = editing.text.normalize("NFC").trim();
    const before = words.find((word) => word.id === editing.id);
    if (!isTamilWord(text)) return setProblem("onlyTamil");
    if (words.some((word) => word.id !== editing.id && word.text === text)) return setProblem("sameWord");
    // A changed word is a new word, so it has to be read aloud again.
    if (before?.text !== text) change(editing.id, { text, state: "new", picked: before?.picked || count < MOST_WORDS });
    setProblem(null);
    setEditing(null);
  }

  return (
    <>
      <h1>{wording.pickTitle}</h1>
      {note ? <p className="note" role="status">{note}</p> : <p>{wording.pickHint}</p>}
      <ul className="tiles">
        {words.map((word) =>
          editing?.id === word.id ? (
            <li key={word.id} className="editing">
              <form
                onSubmit={(event) => {
                  event.preventDefault();
                  finishEditing();
                }}
              >
                <input
                  autoFocus
                  lang="ta"
                  aria-label={wording.fix}
                  value={editing.text}
                  onChange={(event) => setEditing({ id: word.id, text: event.target.value })}
                />
                <button className="small-button">{wording.done}</button>
              </form>
              <p className="problem" role="alert">{problem && wording[problem]}</p>
            </li>
          ) : (
            <li key={word.id} className={`${word.picked ? "picked" : ""} ${word.state === "left out" ? "left-out" : ""}`}>
              <button
                className="tile"
                lang="ta"
                aria-pressed={word.picked}
                disabled={editing !== null || word.state === "left out" || (!word.picked && count >= MOST_WORDS)}
                onClick={() => change(word.id, { picked: !word.picked })}
              >
                <span className="tick">{word.picked && <TickIcon />}</span>
                {word.text}
              </button>
              <button
                className="pencil"
                aria-label={`${wording.fix}: ${word.text}`}
                disabled={editing !== null}
                onClick={() => setEditing({ id: word.id, text: word.text })}
              >
                <PencilIcon />
              </button>
            </li>
          ),
        )}
      </ul>
      <footer className={editing ? "row hidden" : "row"}>
        <p role="status">{wording.picked(count, fewest, most)}</p>
        <button className="big-button" disabled={editing !== null || count < fewest || count === 0} onClick={onNext}>
          {wording.next}
        </button>
      </footer>
    </>
  );
}
