import { useRef, useState } from "react";
import { listen } from "./api";
import { RecordButton } from "./RecordButton";
import { mayHoldAWord, measure, play, type ClipStats } from "./clip";
import {
  closeMicrophone,
  openMicrophone,
  startRecording,
  type MicOptions,
  type Recording,
} from "./recorder";

type Status = "setup" | "ready" | "starting" | "recording" | "checking";

type Attempt = {
  id: number;
  clip: Blob;
  stats: ClipStats | null;
  result: string;
  options: MicOptions;
};

const BUTTON_TEXT = {
  ready: "Hold the button",
  starting: "Wait…",
  recording: "Speak now",
  checking: "Checking…",
};

const onOff = (value: boolean) => (value ? "on" : "off");

/** Test page at /#test: record a word, hear the clip, and see what Saaras heard. */
export function RecordingTest() {
  const [status, setStatus] = useState<Status>("setup");
  const [message, setMessage] = useState("");
  const [options, setOptions] = useState<MicOptions>({
    noiseSuppression: true,
    autoGainControl: true,
  });
  const [micDetails, setMicDetails] = useState("");
  const [attempts, setAttempts] = useState<Attempt[]>([]);
  const microphone = useRef<MediaStream | null>(null);
  const recording = useRef<Recording | null>(null);

  // The microphone is opened here and stays open, so it is already warm when
  // the button is pressed. Changing a setting means opening it again.
  async function prepareMicrophone(wanted: MicOptions) {
    setStatus("setup");
    closeMicrophone(microphone.current);
    microphone.current = null;
    try {
      const stream = await openMicrophone(wanted);
      microphone.current = stream;
      // Show what the browser really did, because it may ignore a request.
      const [track] = stream.getAudioTracks();
      const actual = track.getSettings();
      setMicDetails(
        `${track.label}. Noise suppression ${onOff(!!actual.noiseSuppression)}, ` +
          `auto gain ${onOff(!!actual.autoGainControl)}.`,
      );
      setOptions(wanted);
      setStatus("ready");
      setMessage("");
    } catch {
      setMessage("The microphone is blocked or missing. Allow it and try again.");
    }
  }

  function press() {
    const stream = microphone.current;
    if (status !== "ready" || !stream) return;
    setMessage("");
    try {
      if (!stream.active) throw new Error("The microphone was disconnected.");
      setStatus("starting");
      recording.current = startRecording(stream, () => {
        // Skip this if the button was already released.
        setStatus((now) => (now === "starting" ? "recording" : now));
      });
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
    const clip = await current.stop();
    const stats = await measure(clip).catch(() => null);
    const result = !mayHoldAWord(clip, stats)
      ? "Couldn't hear (too short or too quiet, not sent). Please try again."
      : await listen(clip).then(
          (heard) => (heard ? `Heard: ${heard}` : "Couldn't hear. Please try again."),
          (error: Error) => error.message,
        );
    setAttempts((earlier) => [
      { id: earlier.length + 1, clip, stats, result, options },
      ...earlier,
    ]);
    setStatus("ready");
  }

  function toggle(name: keyof MicOptions, label: string) {
    return (
      <label>
        <input
          type="checkbox"
          checked={options[name]}
          disabled={status !== "ready"}
          onChange={(event) =>
            void prepareMicrophone({ ...options, [name]: event.target.checked })
          }
        />
        {label}
      </label>
    );
  }

  return (
    <main>
      <h1>படி</h1>
      {status === "setup" ? (
        <button className="main-button" onClick={() => void prepareMicrophone(options)}>
          Allow microphone
        </button>
      ) : (
        <RecordButton status={status} onPress={press} onRelease={() => void release()}>
          {BUTTON_TEXT[status]}
        </RecordButton>
      )}
      <p role="status">{message}</p>

      <section className="settings">
        {toggle("noiseSuppression", "Noise suppression")}
        {toggle("autoGainControl", "Auto gain")}
        <small>{micDetails}</small>
      </section>
      <ol className="attempts">
        {attempts.map((attempt) => (
          <li key={attempt.id}>
            <button onClick={() => play(attempt.clip)}>▶ Play</button>
            <div>
              <strong>
                {attempt.id}. {attempt.result}
              </strong>
              <small>
                {attempt.stats
                  ? `${attempt.stats.seconds.toFixed(2)} s, loudest ${attempt.stats.peakDb.toFixed(0)} dB, ` +
                    `average ${attempt.stats.averageDb.toFixed(0)} dB, background ${attempt.stats.backgroundDb.toFixed(0)} dB`
                  : "Could not measure this clip"}
                {`. Noise suppression ${onOff(attempt.options.noiseSuppression)}, `}
                {`auto gain ${onOff(attempt.options.autoGainControl)}.`}
              </small>
            </div>
          </li>
        ))}
      </ol>
    </main>
  );
}
