/** The learner's turn at a word, while Padi reads a sign. */
import assert from "node:assert/strict";
import { test } from "node:test";
import { mayPress, micLook, WAIT_MS } from "../src/theirTurn.ts";

test("Padi waits 10 seconds before she reads the word herself", () => {
  assert.equal(WAIT_MS, 10_000);
});

test("the mic pulses and can be pressed from the moment the word is theirs", () => {
  for (const status of ["asking", "waiting"] as const) {
    assert.equal(mayPress(status), true);
    assert.equal(micLook(status, "idle"), "pulse");
  }
  assert.equal(micLook("waiting", "recording"), "recording");
});

test("while their reading is checked, the mic is quiet", () => {
  assert.equal(mayPress("checking"), false);
  assert.equal(micLook("checking", "idle"), "checking");
});
