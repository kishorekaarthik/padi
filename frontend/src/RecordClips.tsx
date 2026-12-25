import { useEffect, useRef, useState } from "react";
import { mayHoldAWord, measure, play, type ClipStats } from "./clip";
import { RecordButton } from "./RecordButton";
import { openMicrophone, startRecording, type Recording } from "./recorder";

type Row = { file: string; printed: string; said: string; mistake: boolean; saved: boolean };
type Status = "setup" | "ready" | "starting" | "recording" | "checking" | "recorded";

const FIRST_SET = 15; // 10 correct names and 5 mistakes

const BUTTON_TEXT = {
  ready: "Hold the button",
  starting: "Wait…",
  recording: "Speak now",
  checking: "Wait…",
};

async function call<T>(address: string, options?: RequestInit): Promise<T> {
  const response = await fetch(address, options);
  const body = await response.json().catch(() => null);
  if (!response.ok || body === null) throw new Error(body?.detail ?? "This page only works with npm run dev.");
  return body;
}

/**
 * Local page at /#record for making the Saaras test clips. It is left out of the
 * built app. It never sends clips to Saaras, so the results can't influence how
 * the next word is read.
 */
export default function RecordClips() {
  const [rows, setRows] = useState<Row[] | null>(null);
  const [status, setStatus] = useState<Status>("setup");
  const [clip, setClip] = useState<Blob | null>(null);
  const [stats, setStats] = useState<ClipStats | null>(null);
  const [problem, setProblem] = useState("");
  const [saving, setSaving] = useState(false);
  const microphone = useRef<MediaStream | null>(null);
  const recording = useRef<Recording | null>(null);

  useEffect(() => {
    call<Row[]>("/local/clips").then(setRows, (error: Error) => setProblem(error.message));
  }, []);

  if (!rows) return <main><p role="status">{problem || "Loading…"}</p></main>;

  const position = rows.findIndex((row) => !row.saved);
  if (position === -1) return <main><h1>All {rows.length} clips are saved</h1></main>;
  const row = rows[position];

  async function allowMicrophone() {
    try {
      // The same settings as the lesson.
      microphone.current = await openMicrophone({ noiseSuppression: true, autoGainControl: true });
      setProblem("");
      setStatus("ready");
    } catch {
      setProblem("The microphone is blocked or missing. Allow it and try again.");
    }
  }

  function press() {
    if (status !== "ready" || !microphone.current) return;
    setProblem("");
    try {
      setStatus("starting");
      recording.current = startRecording(microphone.current, () =>
        setStatus((now) => (now === "starting" ? "recording" : now)),
      );
    } catch {
      setStatus("setup");
      setProblem("The microphone stopped. Please allow it again.");
    }
  }

  async function release() {
    const current = recording.current;
    if (!current) return;
    recording.current = null;
    setStatus("checking");
    const recorded = await current.stop();
    const measured = await measure(recorded).catch(() => null);
    setClip(recorded);
    setStats(measured);
    if (!mayHoldAWord(recorded, measured)) setProblem("This sounds empty. Please redo it.");
    setStatus("recorded");
  }

  function redo() {
    setClip(null);
    setProblem("");
    setStatus("ready");
  }

  async function next() {
    if (!clip) return;
    setSaving(true);
    try {
      await call(`/local/clips?${new URLSearchParams({ file: row.file })}`, {
        method: "POST",
        headers: { "Content-Type": clip.type },
        body: clip,
      });
      setRows((all) => all && all.map((r) => (r.file === row.file ? { ...r, saved: true } : r)));
      redo();
    } catch (error) {
      setProblem((error as Error).message);
    }
    setSaving(false);
  }

  return (
    <main>
      <p>
        {position + 1} of {rows.length}
        {position >= FIRST_SET && ". The first 15 are saved, so you can stop here or carry on."}
      </p>
      <p className={row.mistake ? "tag mistake" : "tag"}>
        {row.mistake
          ? `Mistake on purpose. The sign says ${row.printed}, but say this:`
          : "Correct name. Say this:"}
      </p>
      <h1 className="word">{row.said}</h1>
      {status === "setup" ? (
        <button className="main-button" onClick={() => void allowMicrophone()}>
          Allow microphone
        </button>
      ) : status === "recorded" ? (
        <div className="choices">
          <button onClick={() => clip && play(clip)}>▶ Play</button>
          <button disabled={saving} onClick={redo}>Redo</button>
          <button disabled={saving || !clip?.size} onClick={() => void next()}>Next (saves)</button>
        </div>
      ) : (
        <RecordButton status={status} onPress={press} onRelease={() => void release()}>
          {BUTTON_TEXT[status]}
        </RecordButton>
      )}
      <p role="status">{problem}</p>
      {status === "recorded" && stats && (
        <small>{stats.seconds.toFixed(2)} s, loudest {stats.peakDb.toFixed(0)} dB</small>
      )}
    </main>
  );
}
