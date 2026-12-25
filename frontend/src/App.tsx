import { useRef, useState } from "react";
import { listen } from "./api";
import { startRecording, type Recording } from "./recorder";

type Status = "setup" | "ready" | "recording" | "checking";

/** Day 1 test page: hold the button, speak, and see what Saaras heard. */
export function App() {
  const [status, setStatus] = useState<Status>("setup");
  const [message, setMessage] = useState("");
  const microphone = useRef<MediaStream | null>(null);
  const recording = useRef<Recording | null>(null);

  // Ask for the microphone separately, so the browser's question can't
  // interrupt someone who is already holding the button.
  async function allowMicrophone() {
    try {
      microphone.current = await navigator.mediaDevices.getUserMedia({ audio: true });
      setStatus("ready");
      setMessage("");
    } catch {
      setMessage("The microphone is blocked or missing. Allow it and try again.");
    }
  }

  function press() {
    if (status !== "ready" || !microphone.current) return;
    try {
      recording.current = startRecording(microphone.current);
      setStatus("recording");
      setMessage("");
    } catch {
      setStatus("setup");
      setMessage("The microphone stopped. Please allow it again.");
    }
  }

  async function release() {
    const current = recording.current;
    if (!current) return;
    recording.current = null;
    setStatus("checking");
    try {
      const heard = await listen(await current.stop());
      setMessage(heard ? `Heard: ${heard}` : "Heard nothing. Please try again.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Something went wrong.");
    }
    setStatus("ready");
  }

  return (
    <main>
      <h1>படி</h1>
      {status === "setup" ? (
        <button onClick={allowMicrophone}>Allow microphone</button>
      ) : (
        <button
          className={status === "recording" ? "recording" : ""}
          disabled={status === "checking"}
          onPointerDown={(event) => {
            // Keep getting events even if the finger slides off the button.
            event.currentTarget.setPointerCapture(event.pointerId);
            press();
          }}
          onPointerUp={release}
          onPointerCancel={release}
          onContextMenu={(event) => event.preventDefault()}
        >
          {{ ready: "Hold and speak", recording: "Listening…", checking: "Checking…" }[status]}
        </button>
      )}
      <p role="status">{message}</p>
    </main>
  );
}
