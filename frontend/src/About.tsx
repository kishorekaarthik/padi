/** English for visitors such as the judges. On a wide screen it is a panel, on a phone it is behind the "i" button. */
import { useRef } from "react";
import "./about.css";
import { CloseIcon, InfoIcon } from "./icons";

const LINKS = [{ name: "Code on GitHub", address: "https://github.com/kishorekaarthik/padi" }];

export function About() {
  return (
    <div className="about" lang="en">
      <h1>Padi <span lang="ta">படி</span></h1>
      <p className="lead">
        A voice tutor that helps people read the Tamil signs around them. Take a photo of a sign. Padi reads it
        aloud, then offers a short lesson with words from it.
      </p>
      <h2>Who it's for</h2>
      <p>
        Adults who speak Tamil but read it slowly. They use it alone, so Padi says aloud what to do next. In Tamil,
        padi means both "read" and "step".
      </p>
      <h2>Things to try</h2>
      <ol>
        <li>Tap "Try a sample sign". You don't need a photo.</li>
        <li>Tap the tick, then hold the mic button and read the word. The words are Selam, Kadalur and Madurai.</li>
        <li>Say another town twice to hear slow help.</li>
        <li>Hold the mic button and stay silent once.</li>
        <li>After the lesson, tap "Demo: see Padi on a later day". She goes quiet at the words you know.</li>
      </ol>
      <h2>Privacy</h2>
      <p>
        Photos and recordings go to Sarvam AI to be turned into text. Padi's server never saves them. What
        you have learned stays in your own browser. Please don't
        photograph ID cards, bank papers or prescriptions.
      </p>
      <p className="links">
        {LINKS.map(({ name, address }) => (
          <a key={name} href={address} target="_blank" rel="noreferrer">{name}</a>
        ))}
      </p>
    </div>
  );
}

/** Only on phones, and only on the first screen. onOpen says when Padi should stay quiet. */
export function AboutButton({ onOpen }: { onOpen: (open: boolean) => void }) {
  const box = useRef<HTMLDialogElement>(null);
  return (
    <>
      <button
        className="about-button"
        lang="en"
        aria-label="About Padi, in English"
        onClick={() => {
          onOpen(true);
          box.current?.showModal();
        }}
      >
        <InfoIcon />
      </button>
      <dialog
        className="about-box"
        ref={box}
        onClose={() => onOpen(false)}
        onClick={(event) => event.target === box.current && box.current.close()} // a tap outside the text
      >
        <button className="about-close" lang="en" aria-label="Close" onClick={() => box.current?.close()}>
          <CloseIcon />
        </button>
        <About />
      </dialog>
    </>
  );
}
