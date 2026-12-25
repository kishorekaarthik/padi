/** Opens the microphone and records one clip at a time. */
import { MicProblem, type MicReason } from "./api";

// Chrome and Android record WebM. Safari records MP4.
const FORMATS = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4"];

// People often let go as they finish the word, so keep listening a little longer.
const TAIL_MS = 300;

// Record at least this long, however quickly the button is released. A fluent
// reader can say a short word such as கடை in under half a second, and must not
// be turned away for having a short clip.
const SHORTEST_RECORDING_MS = 1200;

// How often the recorder hands over sound. Short, so we know quickly that it works.
const CHUNK_MS = 50;

export type MicOptions = { noiseSuppression: boolean; autoGainControl: boolean };

export type Recording = {
  /** Keeps recording for TAIL_MS, or longer for a quick press, then returns the clip. */
  stop: () => Promise<Blob>;
};

export async function openMicrophone(options: MicOptions): Promise<MediaStream> {
  // Some browsers inside other apps have no microphone access at all.
  if (!navigator.mediaDevices?.getUserMedia) throw new MicProblem("noAccess");
  try {
    return await navigator.mediaDevices.getUserMedia({ audio: { ...options } });
  } catch (error) {
    throw new MicProblem(await whyNot(error));
  }
}

async function whyNot(error: unknown): Promise<MicReason> {
  const { name, message } = error instanceof DOMException ? error : { name: "", message: "" };
  if (name === "NotFoundError") return "missing";
  if (name !== "NotAllowedError") return "busy";
  if (/system/i.test(message)) return "phone"; // Chrome: "Permission denied by system"
  const asked = await navigator.permissions?.query({ name: "microphone" as PermissionName }).catch(() => null);
  return asked?.state === "prompt" ? "unanswered" : "blocked";
}

export function closeMicrophone(microphone: MediaStream | null): void {
  microphone?.getTracks().forEach((track) => track.stop());
}

/**
 * Starts recording. onStarted runs when the first sound data has really arrived,
 * not just when we asked the browser to start.
 */
export function startRecording(microphone: MediaStream, onStarted: () => void): Recording {
  const mimeType = FORMATS.find((format) => MediaRecorder.isTypeSupported(format));
  const recorder = new MediaRecorder(microphone, mimeType ? { mimeType } : {});
  const chunks: Blob[] = [];
  let startedAt: number | null = null;
  recorder.ondataavailable = (event) => {
    if (event.data.size === 0) return;
    chunks.push(event.data);
    if (startedAt === null) {
      startedAt = performance.now();
      onStarted();
    }
  };
  const finished = new Promise<Blob>((resolve) => {
    recorder.onstop = () => resolve(new Blob(chunks, { type: recorder.mimeType }));
  });
  recorder.start(CHUNK_MS);

  return {
    stop: () => {
      const recorded = startedAt === null ? 0 : performance.now() - startedAt;
      setTimeout(() => {
        if (recorder.state !== "inactive") recorder.stop();
      }, Math.max(TAIL_MS, SHORTEST_RECORDING_MS - recorded));
      return finished;
    },
  };
}
