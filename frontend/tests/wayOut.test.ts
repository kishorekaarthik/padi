/** A blocked mic or camera: what is wrong first, then another way to go on. */
import assert from "node:assert/strict";
import { test } from "node:test";
import { cameraPulses } from "../src/danger.ts";
import { pointAt } from "../src/wayOut.ts";

const line = (text: string) => ({ text, part: null, slow: false, pause_after: 0, at_button: false, english: null });

test("she points at the crossed-out picture first, then at the way out, also while she is quiet", () => {
  const [wrong, wayOut] = [line("கேமரா திறக்கல"), line("இந்த பட்டன அழுத்துங்க")];
  const lines = [wrong, wayOut];
  assert.equal(pointAt(wrong, lines), ".trouble");
  assert.equal(pointAt(wayOut, lines), ".way-out");
  assert.equal(pointAt(null, lines), ".way-out");
  assert.equal(pointAt(null, []), ".way-out");
});

test("a camera button that can't work does not pulse", () => {
  assert.equal(cameraPulses(false, true), false);
});
