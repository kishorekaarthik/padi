import { Problem } from "./api";

// Big enough to read a sign, small enough to send quickly from a cheap phone.
const LONGEST_SIDE = 2000;

/**
 * Makes a smaller JPG in memory. Drawing the photo again also leaves out hidden
 * details, such as where it was taken.
 */
export async function shrinkPhoto(file: File): Promise<Blob> {
  const picture = await createImageBitmap(file).catch(() => {
    throw new Problem("badPhoto");
  });
  const scale = Math.min(1, LONGEST_SIDE / Math.max(picture.width, picture.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(picture.width * scale);
  canvas.height = Math.round(picture.height * scale);
  const pen = canvas.getContext("2d");
  if (!pen) throw new Problem("badPhoto");
  pen.fillStyle = "#ffffff"; // JPG has no see-through parts
  pen.fillRect(0, 0, canvas.width, canvas.height);
  pen.drawImage(picture, 0, 0, canvas.width, canvas.height);
  picture.close(); // frees the memory now, which matters on a small phone
  const small = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.88));
  if (!small) throw new Problem("badPhoto");
  return small;
}
