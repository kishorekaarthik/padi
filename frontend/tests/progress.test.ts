/** Every rule about what Padi remembers. Run with: npm test */
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  findSign, hardLetters, isLearned, keepForLater, learnedWords, NOTHING_YET, readRight, readWrong, rememberSign,
  turnsOnSign, wordsToOffer, type Progress,
} from "../src/progress.ts";

const [MON, TUE, WED] = ["2026-12-28", "2026-12-29", "2026-12-30"];
const word = (text: string, also: string | null = null) => ({ text, also });
const SELAM = word("சேலம்");
const SIGN = { words: ["சேலம்", "கடலூர்", "மதுரை", "பழனி"], danger: false };
const CHECKED = [word("மதுரை"), word("சேலம்"), word("கடலூர்")];

const right = (before: Progress, text: string, ...days: string[]) =>
  days.reduce((progress, day) => readRight(progress, word(text), true, day), before);
const learned = right(NOTHING_YET, "சேலம்", MON, TUE);
const texts = (words: { text: string }[]) => words.map((one) => one.text);

test("1. a word is learned when it is read right on the first try on two different days", () => {
  assert.equal(isLearned(NOTHING_YET, "சேலம்"), false);
  assert.equal(isLearned(right(NOTHING_YET, "சேலம்", MON, MON, MON), "சேலம்"), false);
  assert.equal(isLearned(right(NOTHING_YET, "சேலம்", MON, WED), "சேலம்"), true);
  assert.deepEqual(learnedWords(right(learned, "மதுரை", MON)), ["சேலம்"]);
});

test("1. a second try doesn't count, and a miss in between doesn't take a day away", () => {
  const helped = readRight(right(NOTHING_YET, "சேலம்", MON), SELAM, false, TUE);
  assert.equal(isLearned(helped, "சேலம்"), false);
  assert.equal(isLearned(right(readWrong(helped, SELAM, "சேளம்"), "சேலம்", WED), "சேலம்"), true);
});

test("2. on a new sign, the learner reads only the learned words", () => {
  assert.deepEqual(turnsOnSign(NOTHING_YET, SIGN), []);
  assert.deepEqual(turnsOnSign(learned, SIGN), [{ text: "சேலம்", also: null, learned: true }]);
});

test("2. a heard form that counts as correct is kept with the word", () => {
  const odd = word("வீட்டிலிரு", "வீட்டிலிருக்கு");
  const known = readRight(readRight(NOTHING_YET, odd, true, MON), odd, true, TUE);
  assert.equal(turnsOnSign(known, { words: ["வீட்டிலிரு"], danger: false })[0].also, "வீட்டிலிருக்கு");
});

test("3. a learned word goes back to practice after two misses, not after one", () => {
  const once = readWrong(learned, SELAM, "சேளம்");
  assert.equal(isLearned(once, "சேலம்"), true);
  const twice = readWrong(once, SELAM, "சேளம்");
  assert.equal(isLearned(twice, "சேலம்"), false);
  // It has to be learned again from the start, and then one miss is again not enough.
  assert.equal(isLearned(right(twice, "சேலம்", WED), "சேலம்"), false);
  const again = right(twice, "சேலம்", WED, "2026-12-31");
  assert.equal(isLearned(readWrong(again, SELAM, "சேளம்"), "சேலம்"), true);
});

test("4. after a no, two of the words are offered, and other words come first the next time", () => {
  assert.deepEqual(wordsToOffer(NOTHING_YET), []);
  const no = keepForLater(NOTHING_YET, CHECKED);
  assert.deepEqual(texts(wordsToOffer(no)), ["மதுரை", "சேலம்"]);
  const noAgain = keepForLater(no, wordsToOffer(no));
  assert.deepEqual(texts(wordsToOffer(noAgain)), ["கடலூர்", "மதுரை"]);
  assert.equal(noAgain.later.length, 3);
});

test("4. a word they have tried, or have learned, is not offered", () => {
  const no = keepForLater(learned, CHECKED);
  assert.deepEqual(texts(wordsToOffer(no)), ["மதுரை", "கடலூர்"]);
  assert.deepEqual(texts(wordsToOffer(readRight(no, word("மதுரை"), false, MON))), ["கடலூர்"]);
  assert.deepEqual(texts(wordsToOffer(readWrong(no, word("மதுரை"), "மதிரை"))), ["கடலூர்"]);
});

test("5. a sign is known by its words, in any order, even if one was read differently", () => {
  const five = { words: ["தனித்திரு", "விழித்திரு", "வீட்டிலிரு", "கொரோனா", "இல்லா"], danger: false };
  const seen = rememberSign(NOTHING_YET, five, 0, []);
  assert.ok(findSign(seen, [...five.words].reverse()));
  assert.ok(findSign(seen, [...five.words.slice(0, 4), "இல்ல"]));
  assert.equal(findSign(seen, ["தனித்திரு", "விழித்திரு", "கடை"]), null);
  assert.equal(findSign(seen, []), null);
  assert.deepEqual(Object.keys(seen.signs[0]).sort(), ["checked", "read", "words"]);
});

test("5. each time a sign comes back, the learner reads one more word than last time", () => {
  const first = rememberSign(NOTHING_YET, SIGN, 0, CHECKED);
  assert.deepEqual(texts(turnsOnSign(first, SIGN)), ["மதுரை"]);
  assert.equal(turnsOnSign(first, SIGN)[0].learned, false);
  const second = rememberSign(first, SIGN, 1, []);
  assert.deepEqual(texts(turnsOnSign(second, SIGN)), ["மதுரை", "சேலம்"]);
  assert.equal(second.signs.length, 1);
  assert.equal(turnsOnSign(rememberSign(second, SIGN, 3, []), SIGN).length, 3); // no more checked words
  assert.equal(turnsOnSign(rememberSign(second, SIGN, 0, []), SIGN).length, 1); // none read last time
});

test("5. learned words count first, then the word closest to being learned", () => {
  const seen = rememberSign(right(learned, "கடலூர்", MON), SIGN, 1, CHECKED);
  assert.deepEqual(texts(turnsOnSign(seen, SIGN)), ["சேலம்", "கடலூர்"]);
});

test("6. the hard letters are the ones that were not heard, and right readings make them easier", () => {
  const missed = readWrong(NOTHING_YET, word("மதுரை"), "மதிரை");
  assert.deepEqual(hardLetters(missed), ["து"]);
  const twice = readWrong(readWrong(missed, word("மதுரை"), "மதிரை"), word("கடலூர்"), "கடலோர்");
  assert.deepEqual(hardLetters(twice), ["து", "லூ"]);
  assert.deepEqual(hardLetters(right(missed, "மதுரை", MON)), []);
  assert.deepEqual(hardLetters(readWrong(NOTHING_YET, word("கடை"), "கடை கடை")), ["க", "டை"]);
  assert.equal(hardLetters(readWrong(NOTHING_YET, word("விருத்தாசலம் சேலையூர்"), "ஆமா")).length, 6);
});

test("8. a danger sign never waits for the learner, and is not remembered", () => {
  const danger = { ...SIGN, danger: true };
  const seen = rememberSign(learned, SIGN, 1, CHECKED);
  assert.deepEqual(turnsOnSign(seen, danger), []);
  assert.equal(rememberSign(seen, danger, 0, CHECKED), seen);
});
