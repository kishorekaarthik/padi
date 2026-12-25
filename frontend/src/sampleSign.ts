/** Our own drawings of bus stand signs, used in place of a photo for the sample lesson and the demo. */
import { getLaterSign, getSampleSign, Problem, type ChosenWord, type Sign } from "./api";

/** picture takes the place of the learner's photo. chosen are the lesson's words. */
export type SampleSign = { sign: Sign; chosen: ChosenWord[]; picture: Blob };

const [WIDTH, HEIGHT] = [900, 600];
const [LEFT, TOP, ROW] = [70, 50, 150]; // the board, and the height of one line on it
const LETTERS = '700 104px "Baloo Thambi 2"';
const [YELLOW, INK] = ["#f6c945", "#1f2a28"];

export const loadSampleSign = () => load(getSampleSign);

/** For the demo of a later day. Two of its words are from the first sign. */
export const loadLaterSign = () => load(getLaterSign);

async function load(get: typeof getSampleSign): Promise<SampleSign> {
  const { chosen, ...sign } = await get();
  return { sign, chosen, picture: await draw(sign.lines.map((line) => line.text)) };
}

async function draw(lines: string[]): Promise<Blob> {
  await document.fonts.load(LETTERS, lines.join(""));
  const canvas = document.createElement("canvas");
  [canvas.width, canvas.height] = [WIDTH, HEIGHT];
  const pen = canvas.getContext("2d");
  if (!pen) throw new Problem("service");

  function fill(color: string, left: number, top: number, width: number, height: number, corner = 0) {
    pen!.fillStyle = color;
    pen!.beginPath();
    pen!.roundRect(left, top, width, height, corner);
    pen!.fill();
  }

  fill("#cfe6ee", 0, 0, WIDTH, HEIGHT); // sky
  fill("#a9cbb9", 0, 500, WIDTH, 100); // grass
  fill("#7f8d8a", 170, 480, 34, 120); // posts
  fill("#7f8d8a", WIDTH - 204, 480, 34, 120);
  const [wide, high] = [WIDTH - 2 * LEFT, ROW * lines.length];
  fill(INK, LEFT - 14, TOP - 14, wide + 28, high + 28, 34);
  fill(YELLOW, LEFT, TOP, wide, high, 24);
  lines.forEach((line, number) => {
    const middle = TOP + ROW * (number + 0.5);
    if (number > 0) fill(INK, LEFT + 30, TOP + ROW * number - 2, wide - 60, 4);
    // A small bus in front of each place
    fill(INK, LEFT + 50, middle - 34, 118, 58, 12);
    for (const window of [0, 1, 2]) fill(YELLOW, LEFT + 60 + window * 35, middle - 24, 27, 22, 4);
    for (const wheel of [74, 144]) {
      pen.fillStyle = INK;
      pen.beginPath();
      pen.arc(LEFT + wheel, middle + 26, 14, 0, 7);
      pen.fill();
    }
    pen.fillStyle = INK;
    pen.font = LETTERS;
    pen.textBaseline = "alphabetic";
    pen.fillText(line, LEFT + 220, middle + 34);
  });
  return new Promise((resolve, reject) =>
    canvas.toBlob((picture) => (picture ? resolve(picture) : reject(new Problem("service"))), "image/png"),
  );
}
