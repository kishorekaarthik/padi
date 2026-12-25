/** Records one clip from an open microphone. */

// Chrome and Android record WebM. Safari records MP4.
const FORMATS = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4"];

// People often let go as they finish the word, so keep listening a little longer.
const TAIL_MS = 250;

export type Recording = { stop: () => Promise<Blob> };

export function startRecording(microphone: MediaStream): Recording {
  const mimeType = FORMATS.find((format) => MediaRecorder.isTypeSupported(format));
  const recorder = new MediaRecorder(microphone, mimeType ? { mimeType } : {});
  const chunks: Blob[] = [];
  recorder.ondataavailable = (event) => {
    if (event.data.size > 0) chunks.push(event.data);
  };
  const finished = new Promise<Blob>((resolve) => {
    recorder.onstop = () => resolve(new Blob(chunks, { type: recorder.mimeType }));
  });
  recorder.start();

  return {
    stop: () => {
      setTimeout(() => {
        if (recorder.state !== "inactive") recorder.stop();
      }, TAIL_MS);
      return finished;
    },
  };
}
