import assert from "node:assert/strict";
import { test } from "node:test";
import { biggestThatFits } from "../src/fitText.ts";

test("text is as big as the space allows, and never smaller than the smallest size", () => {
  assert.equal(biggestThatFits(30, 13, () => true), 30);
  assert.equal(biggestThatFits(30, 13, (size) => size <= 21), 21);
  assert.equal(biggestThatFits(30, 13, () => false), 13);
});
