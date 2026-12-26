/** The frame on the camera screen, and the second look at a photo. */
import assert from "node:assert/strict";
import { test } from "node:test";
import type { Box, Sign } from "../src/api.ts";
import { readTwice, secondLook, signFrame } from "../src/signFrame.ts";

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
  ({ words: [], lines: [], say: [], danger: false, careful: false, can_explain: false, picture: null, ...more });
const picture = sign({ picture: [0, 0, 1, 1] });
const readable = sign({ lines: [{ text: "சேலம்", box: null }] });

async function look(...answers: (Sign | Error)[]) {
  const sent: string[] = [];
  const read = async (photo: string) => {
    const answer = answers[sent.push(photo) - 1];
    if (answer instanceof Error) throw answer;
    return answer;
  };
  const { found, photo } = await readTwice("photo", read, async (from) => `${from}, larger`);
  return { found, photo, sent };
}

test("a photo is only sent again if there was a picture and nothing to read", async () => {
  assert.deepEqual((await look(readable)).sent, ["photo"]);
  assert.deepEqual((await look(sign({}))).sent, ["photo"]);
  assert.deepEqual(await look(picture, readable), { found: readable, photo: "photo, larger", sent: ["photo", "photo, larger"] });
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
