/** Calls to Padi's backend. */
import type { Speech } from "./speech";

export type WordStart = { parts: string[]; say: Speech[]; load: Speech[] };

export type Attempt = {
  heard: string;
  misses: number;
  not_heard: number;
  outcome: "try again" | "read" | "hard" | "check mic";
  say: Speech[];
};

export type ProblemKind = "noTamil" | "badPhoto" | "offline" | "service" | "mic";

/** Something went wrong, in one of the few ways the screens can explain. */
export class Problem extends Error {
  constructor(readonly kind: ProblemKind, message: string = kind) {
    super(message);
  }
}

export const problemKind = (error: unknown): ProblemKind =>
  error instanceof Problem ? error.kind : "service";

async function call<T>(address: string, options?: RequestInit): Promise<T> {
  // fetch only fails like this when no answer came back at all.
  const response = await fetch(address, options).catch(() => {
    throw new Problem("offline", "No internet connection.");
  });
  const body = await response.json().catch(() => null);
  if (!response.ok || body === null) {
    const detail = body?.detail;
    const badPhoto = address === "/api/photo" && response.status >= 400 && response.status < 500;
    throw new Problem(
      badPhoto ? "badPhoto" : "service",
      typeof detail === "string" ? detail : "The Padi server is not answering.",
    );
  }
  return body;
}

const send = (file: Blob): RequestInit => ({
  method: "POST",
  headers: { "Content-Type": file.type },
  body: file,
});

/** The Tamil words on a sign, in reading order. */
export async function readSign(photo: Blob): Promise<string[]> {
  return (await call<{ words: string[] }>("/api/photo", send(photo))).words;
}

export type Reading = { misses: number; result: "works" | "try again" | "leave out" | "not heard" };

/** The helper reads a word aloud. Pass null if the clip was too short or too quiet. */
export function checkReading(word: string, clip: Blob | null, misses: number): Promise<Reading> {
  const query = new URLSearchParams({ word, misses: String(misses) });
  return call(`/api/helper-check?${query}`, clip ? send(clip) : { method: "POST" });
}

/** For the recording test page: just the text Saaras heard. */
export async function listen(clip: Blob): Promise<string> {
  return (await call<{ heard: string }>("/api/listen", send(clip))).heard;
}

export function startWord(word: string, firstTime: boolean): Promise<WordStart> {
  const query = new URLSearchParams({ word, first_time: String(firstTime) });
  return call(`/api/word?${query}`);
}

/** Pass null for the clip if it was too short or too quiet to hold a word. */
export function tryWord(
  word: string,
  clip: Blob | null,
  misses: number,
  notHeard: number,
): Promise<Attempt> {
  const query = new URLSearchParams({
    word,
    misses: String(misses),
    not_heard: String(notHeard),
  });
  return call(`/api/attempt?${query}`, clip ? send(clip) : { method: "POST" });
}
