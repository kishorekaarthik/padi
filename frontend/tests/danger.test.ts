/** What the screen does at a danger sign. */
import assert from "node:assert/strict";
import { test } from "node:test";
import { cameraPulses, warningsIn } from "../src/danger.ts";

const said = (text: string, part: number | null) =>
  ({ text, part, slow: false, pause_after: 0, at_button: false, english: null });

test("the camera button never pulses beside a danger sign", () => {
  assert.equal(cameraPulses(false, false), true);
  assert.equal(cameraPulses(true, false), false);
  assert.equal(cameraPulses(false, true), false);
});

test("the reminder at a danger sign is the warning, not the lines of the sign", () => {
  const say = [said("இது ஆபத்து, தொடாதீங்க, கிட்ட போகாதீங்க", null), said("அபாயம்", 0)];
  assert.deepEqual(warningsIn(say).map(({ text }) => text), ["இது ஆபத்து, தொடாதீங்க, கிட்ட போகாதீங்க"]);
  assert.deepEqual(warningsIn([said("சேலம்", 0)]), []);
  // On a dangerous bus, the line about the conductor comes last and is not a warning.
  assert.deepEqual(warningsIn([...say, said("கேட்டுக்கோங்க", null)]), [say[0]]);
});
