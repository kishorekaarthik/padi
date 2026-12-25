/** What happens when the browser's storage is empty, blocked, full or damaged. */
import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";
import { learnedWords, NOTHING_YET, readRight, turnsOnSign, wordsToOffer } from "../src/progress.ts";
import { changeProgress, loadProgress, readSaved, save } from "../src/saved.ts";

let kept: Map<string, string>;

function useStorage(storage: () => unknown): void {
  Object.defineProperty(globalThis, "localStorage", { configurable: true, get: storage });
}

beforeEach(() => {
  kept = new Map();
  const works = { getItem: (name: string) => kept.get(name) ?? null, setItem: (name: string, value: string) => kept.set(name, value) };
  useStorage(() => works);
});

const learn = () => {
  for (const day of ["2026-12-28", "2026-12-29"]) {
    changeProgress((before) => readRight(before, { text: "சேலம்", also: null }, true, day));
  }
};

function worksAsBefore(): void {
  const progress = loadProgress();
  assert.deepEqual(progress, NOTHING_YET);
  assert.deepEqual(turnsOnSign(progress, { words: ["சேலம்"], danger: false }), []);
  assert.deepEqual(wordsToOffer(progress), []);
}

test("progress is still there after closing Padi", () => {
  worksAsBefore(); // empty at first
  learn();
  assert.deepEqual(learnedWords(loadProgress()), ["சேலம்"]);
});

test("9. a browser that blocks storage changes nothing", () => {
  useStorage(() => {
    throw new Error("SecurityError");
  });
  learn();
  worksAsBefore();
  assert.equal(readSaved("anything"), null);
  assert.equal(save("anything", "yes"), false);
});

test("9. a browser that is full changes nothing", () => {
  const full = { getItem: () => null, setItem: () => { throw new Error("QuotaExceededError"); } };
  useStorage(() => full);
  learn();
  worksAsBefore();
});

test("9. damaged notes are ignored", () => {
  for (const bad of ["", "{", "null", "7", "[]", '{"words":3,"signs":[null,{"words":"x"}],"later":[{"text":1}],"hard":{"து":"many"}}']) {
    kept.set("padi-progress", bad);
    worksAsBefore();
  }
  kept.set("padi-progress", '{"words":{"சேலம்":{"days":["2026-12-28","2026-12-29"]},"கடை":null}}');
  assert.deepEqual(learnedWords(loadProgress()), ["சேலம்"]);
});
