/** Opens the microphone and records one clip at a time. */

// Chrome and Android record WebM. Safari records MP4.
const FORMATS = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4"];

// People often let go as they finish the word, so keep listening a little longer.
const TAIL_MS = 300;

// How often the recorder hands over sound. Short, so we know quickly that it works.
const CHUNK_MS = 50;

export type MicOptions = { noiseSuppression: boolean; autoGainControl: boolean };

export type Recording = {
  /** Keeps recording for TAIL_MS, then returns the clip. */
  stop: () => Promise<Blob>;
};

export function openMicrophone(options: MicOptions): Promise<MediaStream> {
  return navigator.mediaDevices.getUserMedia({ audio: { ...options } });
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
  recorder.ondataavailable = (event) => {
    if (event.data.size === 0) return;
    chunks.push(event.data);
    if (chunks.length === 1) onStarted();
  };
  const finished = new Promise<Blob>((resolve) => {
    recorder.onstop = () => resolve(new Blob(chunks, { type: recorder.mimeType }));
  });
  recorder.start(CHUNK_MS);

  return {
    stop: () => {
      setTimeout(() => {
        if (recorder.state !== "inactive") recorder.stop();
      }, TAIL_MS);
      return finished;
    },
  };
}
