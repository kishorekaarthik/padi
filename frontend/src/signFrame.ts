/** Where the sign should be in a photo, and a second look if Document AI only saw a picture. */
import type { Box, Sign } from "./api";
import { beforeTheLines } from "./reading.ts";
import type { Speech } from "./speech";

const SHAPE = 1.4; // width to height, like most shop signs and bus boards
const WIDEST = 0.92; // of the photo
const TALLEST = 0.7;
const MIDDLE = 0.45; // a little above the centre, away from the shutter button

/** The frame on the camera screen, as a part of the photo. Only this part is sent. */
export function signFrame(width: number, height: number): Box {
  const across = Math.min(width * WIDEST, height * TALLEST * SHAPE);
  const [half, tall] = [across / width / 2, across / SHAPE / height / 2];
  return [0.5 - half, MIDDLE - tall, 0.5 + half, MIDDLE + tall];
}

const NEARLY_ALL = 0.6; // of the photo
const KEPT = 0.7; // of the width and the height

/**
 * Which part of the photo to send again. Document AI often gives nearly the whole photo as one
 * picture. Sending that again would change nothing, so then only its middle is sent.
 */
export function secondLook([left, top, right, bottom]: Box): Box {
  const [width, height] = [right - left, bottom - top];
  if (width * height < NEARLY_ALL) return [left, top, right, bottom];
  const [side, edge] = [(width * (1 - KEPT)) / 2, (height * (1 - KEPT)) / 2];
  return [left + side, top + edge, right - side, bottom - edge];
}

/** unsure means that the text only came from the second look, so it may well be wrong. */
type Seen<Photo> = { found: Sign; photo: Photo; unsure: boolean };

/** What Padi says about such a sign: any warning, then that she isn't sure, then the text. */
export const withDoubt = (say: Speech[], notSure: Speech[]): Speech[] => [
  ...beforeTheLines(say),
  ...notSure,
  ...say.slice(beforeTheLines(say).length),
];

/** After the lines: what she couldn't read, then what to do at a bus. Said again if they hear the sign again. */
export const withCare = ({ say, lines, partial, bus }: Sign, someMissing: Speech[], askConductor: Speech[]): Speech[] =>
  lines.length === 0 ? say : [...say, ...(partial ? someMissing : []), ...(bus ? askConductor : [])];

/**
 * Reads a photo. If there is only a picture in it, that part is enlarged and read once more.
 * A warning is given at once, without a second look. If the second look fails or finds
 * nothing either, the first answer counts, and Padi says that she can't read it. Words from the
 * second look are left out, so they can't get into a lesson or be remembered. If either look shows
 * that it is a bus, it counts as one: the second often misses the company's name.
 */
export async function readTwice<Photo>(
  photo: Photo,
  read: (photo: Photo) => Promise<Sign>,
  enlarge: (photo: Photo, part: Box) => Promise<Photo>,
): Promise<Seen<Photo>> {
  const first = { found: await read(photo), photo, unsure: false };
  if (first.found.danger || first.found.lines.length > 0 || !first.found.picture) return first;
  try {
    const closer = await enlarge(photo, secondLook(first.found.picture));
    const found = await read(closer);
    const bus = found.bus || first.found.bus;
    if (!found.danger && found.lines.length === 0) return { ...first, found: { ...first.found, bus } };
    return { found: { ...found, bus, words: [], can_explain: false }, photo: closer, unsure: found.lines.length > 0 };
  } catch {
    return first;
  }
}
