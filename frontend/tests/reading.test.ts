/** Who reads which part of a sign, and how a word's sound is shown. */
import assert from "node:assert/strict";
import { test } from "node:test";
import { dayOf } from "../src/day.ts";
import { readingSteps } from "../src/reading.ts";
import { markTried, soundOf, withSound } from "../src/sound.ts";

const line = (text: string, part: number | null = 0) =>
  ({ text, part, slow: false, pause_after: 0.4, at_button: false, english: null });
const shared = (lines: ReturnType<typeof line>[], theirs: string[]) =>
  readingSteps(lines, theirs).map(({ speech, yours }) => (yours ? `[${speech.text}]` : speech.text));

test("2. Padi reads everything except the learner's words", () => {
  const sign = [line("21G தாம்பரம் வழி சேலம்"), line("கடலூர்", 1)];
  assert.deepEqual(shared(sign, []), ["21G தாம்பரம் வழி சேலம்", "கடலூர்"]);
  assert.deepEqual(shared(sign, ["தாம்பரம்", "கடலூர்"]), ["21G", "[தாம்பரம்]", "வழி சேலம்", "[கடலூர்]"]);
  assert.deepEqual(readingSteps(sign, ["தாம்பரம்"]).map(({ speech }) => speech.pause_after), [0, 0, 0.4, 0.4]);
});

test("2. a word that is there twice is only theirs once, and part of a word is not a match", () => {
  assert.deepEqual(shared([line("கடை"), line("பூக்கடை கடை", 1)], ["கடை"]), ["[கடை]", "பூக்கடை கடை"]);
});

test("8. a warning is always Padi's", () => {
  assert.deepEqual(shared([line("ஆபத்து", null), line("ஆபத்து")], []), ["ஆபத்து", "ஆபத்து"]);
  assert.deepEqual(shared([line("ஆபத்து", null)], ["ஆபத்து"]), ["ஆபத்து"]);
});

test("10. the day is the learner's own day", () => {
  assert.equal(dayOf(new Date(2026, 0, 5, 23, 59)), "2026-01-05");
  assert.equal(dayOf(new Date(2026, 0, 6, 0, 1)), "2026-01-06");
});

test("12. the sound of a word in English letters", () => {
  const sounds = {
    "சேலம்": "Selam", "கடலூர்": "Kadalur", "மதுரை": "Madurai", "திருச்சி": "Thirucchi", "தஞ்சாவூர்": "Thanjavur",
    "விழுப்புரம்": "Vizhuppuram", "சிதம்பரம்": "Sidambaram", "பேருந்து": "Perundu", "கன்னியாகுமரி": "Kanniyagumari",
    "ஊர்": "Ur", "வெற்றி": "Vetri", "கிணறு": "Kinaru", "தங்கம்": "Thangam", "பட்டுக்கோட்டை": "Pattukkottai",
  };
  for (const [word, sound] of Object.entries(sounds)) assert.equal(soundOf(word), sound);
});

test("12. the sound is only shown after the learner has tried the word", () => {
  assert.equal(withSound("கடலூர்"), null);
  markTried("கடலூர்", ["க", "ட", "லூர்"]);
  assert.equal(withSound("கடலூர்"), "கடலூர் (Kadalur)");
  assert.deepEqual(["க", "ட", "லூர்"].map(withSound), ["க (Ka)", "ட (Da)", "லூர் (Lur)"]);
  assert.equal(withSound("மதுரை"), null);
});
