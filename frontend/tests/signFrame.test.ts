/** The frame on the camera screen, and the second look at a photo. */
import assert from "node:assert/strict";
import { test } from "node:test";
import type { Box, Sign } from "../src/api.ts";
import { readTwice, secondLook, signFrame, withCare, withDoubt } from "../src/signFrame.ts";

const near = (box: Box, expected: Box) =>
  box.forEach((side, number) => assert.ok(Math.abs(side - expected[number]) < 0.001, `${box} is not ${expected}`));

test("the frame has the shape of a sign and is always inside the photo", () => {
  for (const [width, height] of [[1080, 1920], [1920, 1080], [480, 640], [1000, 1000]]) {
    const [left, top, right, bottom] = signFrame(width, height);
    assert.ok(left >= 0 && top >= 0 && right <= 1 && bottom <= 1);
    assert.ok(Math.abs(((right - left) * width) / ((bottom - top) * height) - 1.4) < 0.001);
  }
  near(signFrame(1080, 1920), [0.04, 0.265, 0.96, 0.635]);
});

test("the second look is at the picture, or at its middle if it is nearly the whole photo", () => {
  near(secondLook([0.2, 0.3, 0.7, 0.6]), [0.2, 0.3, 0.7, 0.6]);
  near(secondLook([0, 0, 1, 1]), [0.15, 0.15, 0.85, 0.85]);
});

const sign = (more: Partial<Sign>): Sign =>
  ({ words: [], lines: [], say: [], danger: false, careful: false, bus: false, partial: false, can_explain: false, picture: null, ...more });
const picture = sign({ picture: [0, 0, 1, 1] });
const readable = sign({ lines: [{ text: "சேலம்", box: null }] });

async function look(...answers: (Sign | Error)[]) {
  const sent: string[] = [];
  const read = async (photo: string) => {
    const answer = answers[sent.push(photo) - 1];
    if (answer instanceof Error) throw answer;
    return answer;
  };
  const seen = await readTwice("photo", read, async (from) => `${from}, larger`);
  return { ...seen, sent };
}

test("a photo is only sent again if there was a picture and nothing to read", async () => {
  assert.deepEqual((await look(readable)).sent, ["photo"]);
  assert.deepEqual((await look(sign({}))).sent, ["photo"]);
  const { sent, photo, found } = await look(picture, readable);
  assert.deepEqual([sent, photo, found.lines], [["photo", "photo, larger"], "photo, larger", readable.lines]);
});

test("a warning never waits for a second look, and a second look can give one", async () => {
  const danger = sign({ danger: true });
  assert.deepEqual((await look(danger)).sent, ["photo"]);
  assert.equal((await look(picture, danger)).found.danger, true);
});

test("there is only one second look, and if it fails, nothing is read out", async () => {
  for (const second of [picture, sign({}), new Error("offline")]) {
    const { found, sent } = await look(picture, second);
    assert.deepEqual([found.lines, sent.length], [[], 2]);
  }
});

test("text from the second look is unsure, and its words can't get into a lesson", async () => {
  const sure = sign({ words: ["சேலம்"], lines: [{ text: "சேலம்", box: null }], can_explain: true });
  const first = await look(sure);
  assert.deepEqual([first.unsure, first.found.words, first.found.can_explain], [false, ["சேலம்"], true]);
  const second = await look(picture, sure);
  assert.deepEqual([second.unsure, second.found.words, second.found.can_explain], [true, [], false]);
  assert.equal((await look(picture, picture)).unsure, false); // nothing is read out
});

test("it counts as a bus if either look shows the company's name", async () => {
  const boards = sign({ lines: [{ text: "வடலூர்", box: null }] });
  assert.equal((await look({ ...picture, bus: true }, boards)).found.bus, true);
  assert.equal((await look(picture, { ...boards, bus: true })).found.bus, true);
  assert.equal((await look(picture, boards)).found.bus, false);
});

test("Padi says that she isn't sure before she reads, but after a warning", () => {
  const line = (text: string, part: number | null) => ({ text, part, slow: false, pause_after: 0, at_button: false, english: null });
  const [warning, first, second, notSure] = [line("ஆபத்து", null), line("ஒன்று", 0), line("ரெண்டு", 1), line("தெரியுது", null)];
  assert.deepEqual(withDoubt([first, second], [notSure]), [notSure, first, second]);
  assert.deepEqual(withDoubt([warning, first], [notSure]), [warning, notSure, first]);
  const conductor = line("கேட்டுக்கோங்க", null); // on a bus, this stays last
  assert.deepEqual(withDoubt([warning, first, conductor], [notSure]), [warning, notSure, first, conductor]);
});

test("after the lines she says that some are missing, then what to do at a bus", () => {
  const line = (text: string, part: number | null) => ({ text, part, slow: false, pause_after: 0, at_button: false, english: null });
  const [warning, first, missing, conductor] = [line("ஆபத்து", null), line("ஒன்று", 0), line("தெரியல", null), line("கேட்டுக்கோங்க", null)];
  const heard = (more: Partial<Sign>) => withCare(sign({ lines: readable.lines, say: [warning, first], ...more }), [missing], [conductor]);
  assert.deepEqual(heard({}), [warning, first]);
  assert.deepEqual(heard({ partial: true }), [warning, first, missing]);
  assert.deepEqual(heard({ partial: true, bus: true }), [warning, first, missing, conductor]);
  assert.deepEqual(heard({ lines: [], say: [warning], partial: true, bus: true }), [warning]); // nothing was read
});

test("a bus that neither look could read is still a bus", async () => {
  const { found } = await look(picture, sign({ bus: true }));
  assert.deepEqual([found.bus, found.lines], [true, []]);
});
