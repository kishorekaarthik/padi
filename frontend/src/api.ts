/** Calls to Padi's backend. */
import type { WordClip } from "./clip";
import type { CheckedWord } from "./progress";
import type { Speech } from "./speech";

export type LessonWord = { text: string; parts: string[] };

export type LessonPlan = {
  words: LessonWord[];
  /** Said before the first word. first_opening adds that the voice is AI. */
  first_opening: Speech[];
  opening: Speech[];
  /** Said before each word after the first. */
  next_word: Speech[];
  /** Said when the learner has been quiet for a while. */
  reminder: Speech[];
  /** Used if the ending can't be fetched. */
  goodbye: { some_read: Speech[]; none_read: Speech[] };
  errors: { offline: Speech[]; other: Speech[]; mic: Speech[]; slow: Speech[]; limit_today: Speech[]; limit_hour: Speech[] };
  /** Every sound the lesson could need. */
  load: Speech[];
};

export type Attempt = {
  heard: string;
  misses: number;
  not_heard: number;
  outcome: "try again" | "read" | "unsure" | "check mic";
  say: Speech[];
};

/** Padi stopped to protect the Sarvam credits, for today or for this visitor for an hour. */
export type LimitKind = "limitToday" | "limitHour";

export type ProblemKind =
  | LimitKind | "badPhoto" | "camera" | "cameraBlocked" | "offline" | "service" | "slow" | "mic" | "voice";

/** Why the microphone could not be opened, as far as the browser tells us. */
export type MicReason = "blocked" | "phone" | "unanswered" | "noAccess" | "busy" | "missing";

/** Something went wrong, in one of the few ways the screens can explain. */
export class Problem extends Error {
  constructor(readonly kind: ProblemKind, message: string = kind) {
    super(message);
  }
}

export class MicProblem extends Problem {
  constructor(readonly reason: MicReason) {
    super("mic");
  }
}

export const problemKind = (error: unknown): ProblemKind =>
  error instanceof Problem ? error.kind : "service";

/** The kind of limit, or null if it was another problem. */
export function limitKind(error: unknown): LimitKind | null {
  const kind = problemKind(error);
  return kind === "limitToday" || kind === "limitHour" ? kind : null;
}

/** What an answer that isn't OK means. detail is what the server said about it. */
export function problemFrom(status: number, detail: unknown, otherwise: ProblemKind = "service"): Problem {
  if (status === 429) return new Problem(detail === "hour" ? "limitHour" : "limitToday");
  return new Problem(otherwise, typeof detail === "string" ? detail : "The Padi server is not answering.");
}

async function call<T>(address: string, options?: RequestInit): Promise<T> {
  // fetch only fails like this when no answer came back at all.
  const response = await fetch(address, options).catch(() => {
    throw new Problem("offline", "No internet connection.");
  });
  const body = await response.json().catch(() => null);
  if (!response.ok || body === null) {
    const badPhoto = address === "/api/photo" && response.status >= 400 && response.status < 500;
    throw problemFrom(response.status, body?.detail, badPhoto ? "badPhoto" : "service");
  }
  return body;
}

const send = (file: Blob): RequestInit => ({
  method: "POST",
  headers: { "Content-Type": file.type },
  body: file,
});

/** Tells the server's log which sound froze. Nothing waits for the answer. */
export function reportStall(text: string, slow: boolean, at: number): void {
  const query = new URLSearchParams({ text, slow: String(slow), at: at.toFixed(2) });
  fetch(`/api/stall?${query}`, { method: "POST" }).catch(() => undefined);
}

/** Left, top, right and bottom, each from 0 to 1 of the photo. */
export type Box = [number, number, number, number];

export type Sign = {
  /** Each Tamil word once, in reading order. */
  words: string[];
  /** The whole sign. box is the part of the photo a line is in, if it is known. */
  lines: { text: string; box: Box | null }[];
  /** How Padi reads the sign aloud. */
  say: Speech[];
  /** say starts with a warning, and there is no lesson. lines can be empty. */
  danger: boolean;
  /** The sign has a word about medicine, money or the law, so it must not be explained. */
  careful: boolean;
  /** The part Document AI took for a picture, if there was nothing to read. It may be a sign. */
  picture: Box | null;
  /** The front of a bus. After reading it, Padi says to ask the conductor. */
  bus: boolean;
  /** There is more on the sign than what Padi can read. */
  partial: boolean;
  /** Whether to show the "what does this sign mean?" button. A setting on the server. */
  can_explain: boolean;
};

export const readPhoto = (photo: Blob): Promise<Sign> => call("/api/photo", send(photo));

/** Our own drawn sign, for trying Padi without a photo, and the words for its lesson. */
export const getSampleSign = (): Promise<Sign & { chosen: ChosenWord[] }> => call("/api/sample-sign");

/** The second drawn sign, for the demo of a later day. It has no lesson. */
export const getLaterSign = (): Promise<Sign & { chosen: ChosenWord[] }> => call("/api/later-sign");

/** What Padi says if the learner asks what the sign means. */
export async function getMeaning({ lines, careful }: Sign): Promise<Speech[]> {
  const body = JSON.stringify({ lines: lines.map((line) => line.text), careful });
  const headers = { "Content-Type": "application/json" };
  return (await call<{ say: Speech[] }>("/api/sign-meaning", { method: "POST", headers, body })).say;
}

const MOST_TO_CHECK = 8; // the same limit as word_checks.py

/** also is what Saaras hears for this word, if that is not quite the printed form. */
export type ChosenWord = CheckedWord;

/** Words that passed the checks, for a lesson. Empty if there are too few. */
export async function chooseWords(words: string[]): Promise<ChosenWord[]> {
  if (words.length === 0) return [];
  const query = new URLSearchParams();
  words.slice(0, MOST_TO_CHECK).forEach((word) => query.append("words", word));
  return (await call<{ words: ChosenWord[] }>(`/api/choose-words?${query}`)).words;
}

/** Words from Padi's own list with these letters, picked by Sarvam 105B. */
export async function getPracticeWords(letters: string[]): Promise<string[]> {
  const query = new URLSearchParams();
  letters.forEach((letter) => query.append("letters", letter));
  return (await call<{ words: string[] }>(`/api/practice-words?${query}`)).words;
}

type GuideLine =
  | "ai_voice" | "no_cards" | "take_photo" | "in_the_frame" | "camera_blocked" | "hear_only" | "looking" | "no_words" | "not_sure" | "some_missing" | "ask_conductor" | "unread_bus" | "sign_says" | "ask_meaning" | "danger" | "offer"
  | "you_know" | "show_word" | "correct" | "seen_before" | "welcome_back" | "read_well" | "no_lesson" | "goodbye_buttons" | "offline" | "other" | "limit_today" | "limit_hour";

/** What Padi says on the photo screens. */
export type PhotoGuide = Record<GuideLine, Speech[]>;

export const getPhotoGuide = (): Promise<PhotoGuide> => call("/api/photo-guide");

/** For the recording test page: just the text Saaras heard. */
export async function listen(clip: Blob): Promise<string> {
  return (await call<{ heard: string }>("/api/listen", send(clip))).heard;
}

export function planLesson(words: string[]): Promise<LessonPlan> {
  const query = new URLSearchParams();
  words.forEach((word) => query.append("words", word));
  return call(`/api/lesson?${query}`);
}

/** What Padi says at the end. firstTry holds the words read without a miss. */
export async function endLesson(firstTry: string[], anyRead: boolean): Promise<Speech[]> {
  const query = new URLSearchParams({ any_read: String(anyRead) });
  firstTry.forEach((word) => query.append("first_try", word));
  return (await call<{ say: Speech[] }>(`/api/ending?${query}`)).say;
}

// The server gives up on Saaras after 7.5 seconds. This also covers a slow connection.
const LONGEST_WAIT_MS = 8000;

/**
 * Pass null for the clip if it was too short or too quiet to hold a word.
 * also is a heard form that counts as correct for this word too.
 */
export async function tryWord(
  word: string,
  clip: WordClip | null,
  misses: number,
  notHeard: number,
  also: string | null = null,
): Promise<Attempt> {
  const query = new URLSearchParams({
    word,
    misses: String(misses),
    not_heard: String(notHeard),
  });
  if (also) query.set("also", also);
  if (clip && clip.backgroundDb !== null) query.set("background", clip.backgroundDb.toFixed(1));
  const stop = new AbortController();
  let timer = 0;
  const tooSlow = new Promise<never>((_, reject) => {
    timer = window.setTimeout(() => {
      reject(new Problem("slow"));
      stop.abort();
    }, LONGEST_WAIT_MS);
  });
  const options = clip ? send(clip.sound) : { method: "POST" };
  const answer = call<Attempt>(`/api/attempt?${query}`, { ...options, signal: stop.signal });
  return Promise.race([answer, tooSlow]).finally(() => clearTimeout(timer));
}
