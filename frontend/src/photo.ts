import { Problem, type Box } from "./api";

// Big enough to read a sign, small enough for a cheap phone's memory and network.
const LONGEST_SIDE = 1600;
const JPG_QUALITY = 0.85;

/**
 * Draws a picture, or the part of it that starts at left and top, at most LONGEST_SIDE
 * long, and returns it as a JPG. It is only enlarged if mostLarger is above 1.
 */
export async function toSmallJpg(
  picture: HTMLImageElement | HTMLVideoElement,
  width: number,
  height: number,
  left = 0,
  top = 0,
  mostLarger = 1,
): Promise<Blob> {
  if (!width || !height) throw new Problem("badPhoto");
  const scale = Math.min(mostLarger, LONGEST_SIDE / Math.max(width, height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  try {
    const pen = canvas.getContext("2d");
    if (!pen) throw new Problem("badPhoto");
    pen.fillStyle = "#ffffff"; // JPG has no see-through parts
    pen.fillRect(0, 0, canvas.width, canvas.height);
    pen.imageSmoothingQuality = "high";
    pen.drawImage(picture, left, top, width, height, 0, 0, canvas.width, canvas.height);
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
export const shrinkPhoto = (file: File): Promise<Blob> =>
  withPicture(file, (picture) => toSmallJpg(picture, picture.naturalWidth, picture.naturalHeight));

const MARGIN = 0.02; // of the photo, so letters at the edge are not cut

/** Cuts out one part of a photo. Without a box, it returns the whole photo. */
export async function cutOut(photo: Blob, box: Box | null): Promise<Blob> {
  if (!box) return photo;
  const [left, top] = [Math.max(0, box[0] - MARGIN), Math.max(0, box[1] - MARGIN)];
  const [right, bottom] = [Math.min(1, box[2] + MARGIN), Math.min(1, box[3] + MARGIN)];
  return withPicture(photo, (picture) => {
    const { naturalWidth: width, naturalHeight: height } = picture;
    return toSmallJpg(picture, (right - left) * width, (bottom - top) * height, left * width, top * height);
  });
}

/** Cuts out one part of a photo and makes it larger, so that Document AI may see the letters. */
export const enlarge = (photo: Blob, [left, top, right, bottom]: Box): Promise<Blob> =>
  withPicture(photo, (picture) => {
    const { naturalWidth: width, naturalHeight: height } = picture;
    return toSmallJpg(picture, (right - left) * width, (bottom - top) * height, left * width, top * height, 3);
  });

/** The smallest box around all of these, or null if any of them is not known. */
export function around(boxes: (Box | null)[]): Box | null {
  const known = boxes.filter((box) => box !== null);
  if (known.length === 0 || known.length < boxes.length) return null;
  const side = (number: number) => known.map((box) => box[number]);
  return [Math.min(...side(0)), Math.min(...side(1)), Math.max(...side(2)), Math.max(...side(3))];
}

async function withPicture<T>(file: Blob, use: (picture: HTMLImageElement) => Promise<T>): Promise<T> {
  const picture = new Image();
  const address = URL.createObjectURL(file);
  try {
    await new Promise((resolve, reject) => {
      picture.onload = resolve;
      picture.onerror = () => reject(new Problem("badPhoto"));
      picture.src = address;
    });
    return await use(picture);
  } finally {
    picture.removeAttribute("src");
    URL.revokeObjectURL(address);
  }
}
