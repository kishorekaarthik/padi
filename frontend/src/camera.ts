/**
 * The camera, inside Padi's own page. Opening the phone's camera app instead made
 * Android close Chrome on a cheap phone, and the photo was lost.
 */
import { Problem } from "./api";
import { toSmallJpg } from "./photo";
import { signFrame } from "./signFrame";

/** Asks for the back camera. Full HD is enough for a sign and light on memory. */
export async function openCamera(): Promise<MediaStream> {
  // Browsers only offer the camera on https or localhost.
  if (!navigator.mediaDevices?.getUserMedia) throw new Problem("camera");
  try {
    return await navigator.mediaDevices.getUserMedia({
      video: { facingMode: { ideal: "environment" }, width: { ideal: 1920 }, height: { ideal: 1080 } },
    });
  } catch (error) {
    const refused = error instanceof DOMException && error.name === "NotAllowedError";
    throw new Problem(refused ? "cameraBlocked" : "camera");
  }
}

export function closeCamera(camera: MediaStream | null): void {
  camera?.getTracks().forEach((track) => track.stop());
}

/** One picture from the live preview, already small. Only the part inside the frame is kept. */
export function takePicture(preview: HTMLVideoElement): Promise<Blob> {
  const { videoWidth: width, videoHeight: height } = preview;
  if (!width || !height) return Promise.reject(new Problem("badPhoto"));
  const [left, top, right, bottom] = signFrame(width, height);
  return toSmallJpg(preview, (right - left) * width, (bottom - top) * height, left * width, top * height);
}
