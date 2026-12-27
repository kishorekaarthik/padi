/** Tamil or English help: what is remembered, and which sound is asked for. */
import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";

let kept: Map<string, string>;
let blocked = false;
let pages = 0;

Object.defineProperty(globalThis, "localStorage", {
  configurable: true,
  get: () => {
    if (blocked) throw new Error("SecurityError");
    return { getItem: (name: string) => kept.get(name) ?? null, setItem: (name: string, value: string) => kept.set(name, value) };
  },
});

/** Like opening Padi again: nothing is remembered except what the browser kept. */
const openPadi = (): Promise<typeof import("../src/helpLanguage.ts")> => import(`../src/helpLanguage.ts?page=${++pages}`);

beforeEach(() => {
  kept = new Map();
  blocked = false;
});

const line = { text: "இது ஆபத்து, தொடாதீங்க, கிட்ட போகாதீங்க", slow: false, english: "This is dangerous." };
const word = { text: "சேலம்", slow: true, english: null };

test("Tamil is the default, and the choice is remembered", async () => {
  const first = await openPadi();
  assert.equal(first.helpLanguage(), "ta");
  first.chooseHelp("en");
  assert.equal(first.helpLanguage(), "en");
  const second = await openPadi();
  assert.equal(second.helpLanguage(), "en");
  second.chooseHelp("ta");
  assert.equal((await openPadi()).helpLanguage(), "ta");
});

test("a damaged choice means Tamil", async () => {
  kept.set("padi-help-language", "fr");
  assert.equal((await openPadi()).helpLanguage(), "ta");
});

test("if the browser blocks storage, the choice lasts until Padi is closed", async () => {
  blocked = true;
  const padi = await openPadi();
  assert.equal(padi.helpLanguage(), "ta");
  padi.chooseHelp("en");
  assert.equal(padi.helpLanguage(), "en");
});

test("only Padi's own lines are asked for in English", async () => {
  const { soundAddress } = await openPadi();
  assert.equal(soundAddress(line, "en"), `${soundAddress(line, "ta")}&help_in=en`);
  assert.equal(soundAddress(word, "en"), soundAddress(word, "ta"));
  assert.ok(!soundAddress(word, "en").includes("help_in"));
});

test("every English sound has a Tamil one to use instead", async () => {
  const { soundAddress, tamilInstead } = await openPadi();
  assert.equal(tamilInstead(soundAddress(line, "en")), soundAddress(line, "ta"));
  assert.equal(tamilInstead(soundAddress(line, "ta")), null);
  assert.equal(tamilInstead(soundAddress(word, "en")), null);
});
