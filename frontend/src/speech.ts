/** Plays what Padi says, one piece after another. */
import { useSyncExternalStore } from "react";
import { Problem, problemFrom, reportStall } from "./api";
import { soundAddress, tamilInstead } from "./helpLanguage";

export type Speech = {
  text: string;
  slow: boolean;
  /** Which part of the word, or line of the sign, to light up, if any. */
  part: number | null;
  pause_after: number;
  /** Kala akka points at the mic button. */
  at_button: boolean;
  /** What one of Padi's own lines means. Null for words from a sign. */
  english: string | null;
};

// What Padi is saying now, for the subtitles.
let nowSaying: Speech | null = null;
const listeners = new Set<() => void>();

function setNowSaying(speech: Speech | null): void {
  nowSaying = speech;
  listeners.forEach((tell) => tell());
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export const useSaying = () => useSyncExternalStore(subscribe, () => nowSaying);

const player = new Audio();

// Sounds already in this page's memory: where each came from, and where it is now.
const sounds = new Map<string, string>();
const loading = new Map<string, Promise<void>>(); // so no sound is asked for twice
const AT_ONCE = 3; // enough to be quick without hitting Sarvam's limits
const FROZEN_MS = 3000; // go on if a sound stops moving for this long

const wait = (seconds: number) =>
  new Promise((resolve) => setTimeout(resolve, seconds * 1000));

// Phones only play sound after a tap. A very short silence on the first tap unlocks
// the same player that Padi speaks with, so her first line is never blocked.
const SILENCE = "data:audio/wav;base64,UklGRnYAAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YVI" + "A".repeat(113);
let unlocked = false;

export const isSoundUnlocked = () => unlocked;

export function unlockSoundOnFirstTap(): void {
  function unlock() {
    if (unlocked) return stopListening();
    if (!player.paused) return; // Padi is already speaking
    player.src = SILENCE;
    player.play().then(() => (unlocked = true), () => undefined); // if blocked, the next tap tries again
  }
  const taps = ["pointerup", "keydown"];
  const stopListening = () => taps.forEach((tap) => document.removeEventListener(tap, unlock, true));
  taps.forEach((tap) => document.addEventListener(tap, unlock, true));
}

const LOUDNESS_STEP = 0.05; // seconds
let loudness: number[] = [];

/** Measures a separate copy of the clip, so it can never hold up or silence the voice. */
async function readLoudness(url: string): Promise<void> {
  loudness = [];
  const sound = await (await fetch(url)).arrayBuffer();
  const clip = await new OfflineAudioContext(1, 1, 16000).decodeAudioData(sound);
  const samples = clip.getChannelData(0);
  const size = Math.round(clip.sampleRate * LOUDNESS_STEP);
  const levels: number[] = [];
  for (let start = 0; start < samples.length; start += size) {
    const piece = samples.subarray(start, start + size);
    levels.push(Math.sqrt(piece.reduce((sum, s) => sum + s * s, 0) / piece.length));
  }
  const loudest = Math.max(...levels, 0.001);
  if (player.src.endsWith(url)) loudness = levels.map((level) => level / loudest);
}

/** How loud Padi's voice is right now, from 0 to 1. */
export function loudnessNow(): number {
  if (player.paused) return 0;
  return loudness[Math.floor(player.currentTime / LOUDNESS_STEP)] ?? 0;
}

let skipRest: (() => void) | null = null;
let cutOffs = 0;

/** Cuts off everything Padi is saying, so the learner never has to talk over her. */
export function hush(): void {
  cutOffs += 1;
  setNowSaying(null);
  player.pause();
  skipRest?.();
}

/** If the English sound is missing, broken or stuck, the Tamil one is played. Padi is never silent. */
async function playOne(speech: Speech): Promise<void> {
  const address = soundAddress(speech);
  const tamil = tamilInstead(address);
  const before = cutOffs;
  try {
    await playSound(speech, address);
  } catch (error) {
    if (!tamil || cutOffs !== before) throw error;
    await playSound(speech, tamil);
  }
}

async function playSound(speech: Speech, address: string): Promise<void> {
  let watch = 0;
  const finished = new Promise<void>((resolve, reject) => {
    skipRest = resolve;
    const fail = () => reject(new Problem("voice"));
    player.onended = () => {
      if (player.ended) resolve(); // not a late message from the sound before
    };
    // The phone can stop the sound, for example for a call. Browsers also send
    // "pause" just before "ended", and that one must not skip the next sound.
    player.onpause = () => {
      // "paused" is checked in case this is a late message from the sound before.
      if (player.paused && !player.ended) resolve();
    };
    player.onerror = fail;
    const url = sounds.get(address) ?? address;
    player.src = url;
    readLoudness(url).catch(() => undefined); // only her mouth needs it
    player.play().then(() => (unlocked = true), fail);

    // A sound that freezes must not leave the learner waiting forever.
    let lastTime = -1;
    let lastMoved = Date.now();
    watch = window.setInterval(() => {
      if (player.currentTime !== lastTime) {
        lastTime = player.currentTime;
        lastMoved = Date.now();
      } else if (Date.now() - lastMoved > FROZEN_MS) {
        console.warn("Sound froze:", speech.text, { slow: speech.slow, at: lastTime, ready: player.readyState });
        reportStall(speech.text, speech.slow, lastTime);
        if (lastTime === 0 && tamilInstead(address)) fail(); // it never started, so say it in Tamil
        else resolve();
      }
    }, 500);
  });
  try {
    await finished;
  } finally {
    skipRest = null;
    window.clearInterval(watch);
  }
}

/** Returns false if hush() cut it off. */
export async function say(
  speeches: Speech[],
  onSpeech: (speech: Speech | null) => void,
): Promise<boolean> {
  const before = cutOffs;
  try {
    for (const speech of speeches) {
      if (cutOffs !== before) return false;
      setNowSaying(speech);
      onSpeech(speech);
      await playOne(speech);
      if (speech.pause_after > 0) await wait(speech.pause_after);
    }
    return cutOffs === before;
  } finally {
    // After a cut, something else may already be speaking.
    if (cutOffs === before) {
      setNowSaying(null);
      onSpeech(null);
    }
  }
}

async function fetchSound(url: string): Promise<string> {
  const response = await fetch(url).catch(() => {
    throw new Problem("offline");
  });
  if (!response.ok) throw problemFrom(response.status, (await response.json().catch(() => null))?.detail);
  return URL.createObjectURL(await response.blob());
}

function load(url: string): Promise<void> {
  if (sounds.has(url)) return Promise.resolve();
  const started = loading.get(url);
  if (started) return started;
  const work = (async () => {
    const tamil = tamilInstead(url);
    try {
      sounds.set(url, await fetchSound(url));
    } catch (error) {
      if (!tamil) throw error;
      await load(tamil); // playOne() finds it if the English sound doesn't play
    }
  })().finally(() => loading.delete(url));
  loading.set(url, work);
  return work;
}

/**
 * Gets every sound before the lesson starts and keeps it in memory, so Padi never
 * stops to load. Sounds this page already has are not asked for again.
 */
export async function prepareSounds(
  speeches: Speech[],
  onProgress: (ready: number, all: number) => void,
): Promise<void> {
  const all = [...new Set(speeches.map((speech) => soundAddress(speech)))];
  const isReady = (url: string) => sounds.has(url) || sounds.has(tamilInstead(url) ?? url);
  const missing = all.filter((url) => !sounds.has(url));
  onProgress(all.length - missing.length, all.length);
  async function work() {
    for (let url = missing.shift(); url; url = missing.shift()) {
      await load(url);
      onProgress(all.filter(isReady).length, all.length);
    }
  }
  await Promise.all(Array.from({ length: AT_ONCE }, work));
}
