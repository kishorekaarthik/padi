import { Problem } from "./api";

// Big enough to read a sign, small enough for a cheap phone's memory and network.
const LONGEST_SIDE = 1600;
const JPG_QUALITY = 0.85;

/** Draws a picture at most LONGEST_SIDE long and returns it as a JPG. It is never enlarged. */
export async function toSmallJpg(
  picture: HTMLImageElement | HTMLVideoElement,
  width: number,
  height: number,
): Promise<Blob> {
  if (!width || !height) throw new Problem("badPhoto");
  const scale = Math.min(1, LONGEST_SIDE / Math.max(width, height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  try {
    const pen = canvas.getContext("2d");
    if (!pen) throw new Problem("badPhoto");
    pen.fillStyle = "#ffffff"; // JPG has no see-through parts
    pen.fillRect(0, 0, canvas.width, canvas.height);
    pen.imageSmoothingQuality = "high";
    pen.drawImage(picture, 0, 0, canvas.width, canvas.height);
    const small = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/jpeg", JPG_QUALITY),
    );
    if (!small) throw new Problem("badPhoto");
    return small;
  } finally {
    canvas.width = canvas.height = 0; // frees the memory now, not some time later
  }
}

/**
 * Makes a photo from the gallery small. An <img> already turns the photo the right
 * way up, using the note phones save inside it. Drawing it again also leaves out
 * hidden details, such as where it was taken.
 */
export async function shrinkPhoto(file: File): Promise<Blob> {
  const picture = new Image();
  const address = URL.createObjectURL(file);
  try {
    await new Promise((resolve, reject) => {
      picture.onload = resolve;
      picture.onerror = () => reject(new Problem("badPhoto"));
      picture.src = address;
    });
    return await toSmallJpg(picture, picture.naturalWidth, picture.naturalHeight);
  } finally {
    picture.removeAttribute("src");
    URL.revokeObjectURL(address);
  }
}
