/** How loud the background of a recording is. checker.py uses it to spot other people's words. */
import assert from "node:assert/strict";
import { test } from "node:test";
import { backgroundOf } from "../src/clip.ts";

const RATE = 48000;

/** One second of a word with half a second before and after it. */
const recording = (background: number) =>
  Float32Array.from({ length: 2 * RATE }, (_, at) => {
    const inWord = at >= RATE / 2 && at < 1.5 * RATE;
    return Math.sin(at / 20) * (inWord ? 0.5 : background);
  });

test("a pause as loud as the word means a loud place", () => {
  assert.ok(Math.abs(backgroundOf(recording(0.5), RATE)) < 1);
  assert.ok(Math.abs(backgroundOf(recording(0.05), RATE) + 20) < 1); // a tenth of the level is -20 dB
});

test("a silent pause means a quiet place", () => {
  assert.ok(backgroundOf(recording(0), RATE) < -60);
});

test("the server always gets a number it accepts", () => {
  for (const samples of [new Float32Array(0), new Float32Array(10), new Float32Array(RATE)]) {
    assert.ok(Math.abs(backgroundOf(samples, RATE)) === 0);
  }
});
